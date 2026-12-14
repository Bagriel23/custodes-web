from __future__ import annotations

import copy
import json
import os
import random
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import quote

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
# Variáveis de ambiente opcionais (úteis para testes): mudam onde ficam dados e configs.
DATA = Path(os.environ.get("CUSTODES_DATA_DIR") or ROOT / "data")
CONF_DIR = Path(os.environ.get("CUSTODES_CONFIG_DIR") or ROOT)
CACHE = DATA / "cache"
DB = DATA / "roller.sqlite3"
CONFIG_FILE = CONF_DIR / "config.json"
CUSTOM_FILE = CONF_DIR / "custom_content.json"
OVERRIDES_FILE = CONF_DIR / "overrides.json"

_BASE = "https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/main/data/"
CORE_URLS = {
    "items": _BASE + "items.json",
    "items-base": _BASE + "items-base.json",  # equipamento mundano (gear, ferramentas, kits...)
    "feats": _BASE + "feats.json",
    "optionalfeatures": _BASE + "optionalfeatures.json",
}
# chave do arquivo -> nome do array dentro do JSON
CORE_BUCKETS = {"items": "item", "items-base": "baseitem", "feats": "feat", "optionalfeatures": "optionalfeature"}
BREW_RAW = "https://raw.githubusercontent.com/TheGiddyLimit/homebrew/master/"

RARITIES = ["common", "uncommon", "rare", "very rare", "legendary"]

# Quando True, ignora whitelist/blocklist (usado só pelo comando `cli.py sources --all`).
_FORCE_ALL = False

app = FastAPI(title="Custodes Roller", version="3.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_credentials=False, allow_methods=["*"], allow_headers=["*"],
)


# ----------------------------------------------------------------------------
# utilidades
# ----------------------------------------------------------------------------
def read_json(path: Path, default: Any) -> Any:
    try:
        return json.loads(path.read_text("utf-8"))
    except FileNotFoundError:
        return copy.deepcopy(default)


def write_json(path: Path, obj: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", "utf-8")


def cfg() -> dict:
    return read_json(CONFIG_FILE, {})


def db_conn():
    DATA.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    con.execute("""
        create table if not exists rolls (
            id integer primary key autoincrement,
            created_at text not null,
            kind text not null,
            request_json text not null,
            result_json text not null
        )
    """)
    return con


def norm_rarity(v: Any) -> str:
    s = str(v or "none").strip().lower().replace("_", " ")
    aliases = {"comum": "common", "incomum": "uncommon", "raro": "rare", "muito raro": "very rare",
               "lendário": "legendary", "lendario": "legendary"}
    return aliases.get(s, s)


def source_allowed(src: str, c: dict) -> bool:
    if _FORCE_ALL:
        return True
    src = (src or "CUSTOM").upper()
    allow = {x.upper() for x in c.get("allowed_sources", [])}
    block = {x.upper() for x in c.get("blocked_sources", [])}
    if src in block:
        return False
    return not allow or src in allow or src == "CUSTOM"


def make_keep(active_sources: list[str] | None, c: dict):
    """Devolve uma função src -> bool. `active_sources` (vindo da interface) tem prioridade sobre a whitelist."""
    override = {x.upper() for x in (active_sources or [])}

    def keep(src: str) -> bool:
        if _FORCE_ALL:
            return True
        if override:
            return str(src).upper() in override
        return source_allowed(src, c)

    return keep


def entry_key(x: dict) -> str:
    return f"{x.get('name', '').strip()}|{x.get('source', '').strip()}".lower()


def apply_override(x: dict, section: str) -> dict:
    ovs = read_json(OVERRIDES_FILE, {"items": {}, "feats": {}}).get(section, {})
    patch = ovs.get(entry_key(x)) or ovs.get(x.get("name", ""))
    if patch:
        out = copy.deepcopy(x)
        out.update(patch)
        return out
    return x


def clean_attune(x: dict) -> str:
    req = x.get("reqAttune")
    if not req:
        return "Não"
    if req is True:
        return "Sim"
    s = re.sub(r"\{@[^ ]+ ([^}|]+)(?:\|[^}]*)?}", r"\1", str(req))
    return "Sim — " + s.strip()


def load_cache(name: str) -> dict:
    return read_json(CACHE / f"{name}.json", {})


def _flatten_brew_payload(payload: dict) -> dict[str, list[dict]]:
    # Coleções do repositório de homebrew podem ter os arrays direto ou aninhados.
    out = {"item": [], "baseitem": [], "feat": [], "optionalfeature": []}

    def walk(v: Any):
        if isinstance(v, dict):
            for k, val in v.items():
                lk = k.lower()
                if lk in out and isinstance(val, list):
                    out[lk].extend([z for z in val if isinstance(z, dict)])
                else:
                    walk(val)
        elif isinstance(v, list):
            for z in v:
                walk(z)

    walk(payload)
    return out


async def fetch_json(client: httpx.AsyncClient, url: str) -> dict:
    r = await client.get(url, timeout=60)
    r.raise_for_status()
    return r.json()


def brew_url(rel: str) -> str:
    """Aceita caminho relativo ao repo TheGiddyLimit/homebrew ou uma URL completa de qualquer repo."""
    if rel.lower().startswith(("http://", "https://")):
        return rel
    return BREW_RAW + quote(rel, safe="/;")


def is_preferred(x: dict, c: dict) -> bool:
    pref = {s.upper() for s in c.get("preferred_sources", ["XPHB", "XDMG", "XMM"])}
    return str(x.get("source", "")).upper() in pref


def dedupe(entries: list[dict], c: dict) -> list[dict]:
    ded = {entry_key(x): x for x in entries}
    entries = list(ded.values())
    if c.get("avoid_duplicate_name_across_editions", True):
        by_name: dict[str, dict] = {}
        for x in entries:
            nk = x.get("name", "").strip().lower()
            old = by_name.get(nk)
            if not old or (is_preferred(x, c) and not is_preferred(old, c)):
                by_name[nk] = x
        entries = list(by_name.values())
    return entries


@app.on_event("startup")
def startup():
    CACHE.mkdir(parents=True, exist_ok=True)
    with db_conn() as con:
        con.commit()


# ----------------------------------------------------------------------------
# modelos de request
# ----------------------------------------------------------------------------
class RollItemsRequest(BaseModel):
    counts: dict[str, int] = Field(default_factory=lambda: {"common": 10, "uncommon": 8, "rare": 6})
    sources: list[str] | None = None
    exclude_last_rolls: int = 0
    seed: int | None = None
    unique_names: bool = True


class RollFeatsRequest(BaseModel):
    count: int = 6
    category: str | None = None  # origin | general | fighting-style | epic-boon
    sources: list[str] | None = None
    exclude_last_rolls: int = 0
    seed: int | None = None


class BatteryRequest(BaseModel):
    batteries: int = 3
    # chaves: origin_feats, general_feats, mundane_items, common_magic, rare_magic
    counts: dict[str, int] | None = None
    sources: list[str] | None = None
    exclude_last_rolls: int = 0
    seed: int | None = None
    unique_across_batteries: bool = True


# ----------------------------------------------------------------------------
# atualização do banco local
# ----------------------------------------------------------------------------
@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/config")
def get_config():
    return cfg()


@app.put("/api/config")
def put_config(payload: dict):
    write_json(CONFIG_FILE, payload)
    return payload


@app.post("/api/update")
async def update_data():
    c = cfg()
    stats: dict[str, Any] = {"core": {}, "partnered": []}
    async with httpx.AsyncClient(headers={"User-Agent": "CustodesRoller/3.0"}) as client:
        for key, url in CORE_URLS.items():
            try:
                obj = await fetch_json(client, url)
            except Exception as e:  # um arquivo faltando não deve derrubar o resto
                stats["core"][key] = {"error": str(e)}
                continue
            write_json(CACHE / f"core_{key}.json", obj)
            stats["core"][key] = len(obj.get(CORE_BUCKETS[key], []))

        combined = {"item": [], "baseitem": [], "feat": [], "optionalfeature": []}
        if c.get("include_partnered", True):
            for rel in c.get("partnered_files", []):
                try:
                    payload = await fetch_json(client, brew_url(rel))
                    flat = _flatten_brew_payload(payload)
                    for k in combined:
                        combined[k].extend(flat[k])
                    stats["partnered"].append({"file": rel, **{k: len(v) for k, v in flat.items()}})
                except Exception as e:
                    stats["partnered"].append({"file": rel, "error": str(e)})
        write_json(CACHE / "partnered.json", combined)
    return stats


# ----------------------------------------------------------------------------
# itens
# ----------------------------------------------------------------------------
def _raw_items(active_sources: list[str] | None):
    """Gera todos os itens crus (core + base + partnered + custom) já filtrados por fonte e com overrides."""
    c = cfg()
    keep = make_keep(active_sources, c)
    core = load_cache("core_items")
    base = load_cache("core_items-base")
    pools = [core.get("item", []), core.get("itemGroup", []), base.get("baseitem", [])]
    if c.get("include_partnered", True):
        p = load_cache("partnered")
        pools += [p.get("item", []), p.get("baseitem", [])]
    for pool in pools:
        for raw in pool or []:
            x = apply_override(copy.deepcopy(raw), "items")
            if keep(str(x.get("source", ""))):
                yield x
    if c.get("include_custom", True):
        for raw in read_json(CUSTOM_FILE, {}).get("items", []) or []:
            x = apply_override(copy.deepcopy(raw), "items")
            x.setdefault("source", "CUSTOM")
            if keep(str(x["source"])):
                yield x


def all_items(active_sources: list[str] | None = None) -> list[dict]:
    """Itens MÁGICOS com raridade (common ... legendary)."""
    c = cfg()
    items = []
    for x in _raw_items(active_sources):
        r = norm_rarity(x.get("rarity"))
        if r in RARITIES:
            x["rarity_norm"] = r
            items.append(x)
    return dedupe(items, c)


def item_type_code(x: dict) -> str:
    return str(x.get("type", "")).split("|")[0].strip().upper()


def mundane_items(active_sources: list[str] | None = None) -> list[dict]:
    """Itens SEM raridade (equipamento comum). Por padrão só tipos de gear/ferramentas/kits/focos/instrumentos,
    sem armas e armaduras. Configure em `mundane_types_include`."""
    c = cfg()
    include = {t.upper() for t in c.get("mundane_types_include", ["G", "AT", "T", "GS", "INS", "SCF", "FD"])}
    out = []
    for x in _raw_items(active_sources):
        if norm_rarity(x.get("rarity")) != "none":
            continue
        if x.get("bonusWeapon") or x.get("bonusAc") or x.get("wondrous"):
            continue  # defesa extra: nada de item mágico disfarçado
        t = item_type_code(x)
        custom_untyped = str(x.get("source", "")).upper() == "CUSTOM" and not t
        if t in include or custom_untyped:
            x["rarity_norm"] = "none"
            out.append(x)
    return dedupe(out, c)


# ----------------------------------------------------------------------------
# feats
# ----------------------------------------------------------------------------
def feat_category(x: dict) -> str:
    raw = str(x.get("category", x.get("featCategory", ""))).strip().lower()
    mp = {"o": "origin", "origin": "origin", "g": "general", "general": "general",
          "fs": "fighting-style", "fighting style": "fighting-style", "fighting-style": "fighting-style",
          "eb": "epic-boon", "epic boon": "epic-boon", "epic-boon": "epic-boon"}
    return mp.get(raw, raw or "uncategorized")


def finish_feat(x: dict, c: dict) -> dict:
    cat = feat_category(x)
    if cat == "fighting-style" and c.get("treat_fighting_styles_as_origin_feats", True):
        cat = "origin"
        x["_converted_from"] = "fighting-style"
    elif cat == "uncategorized" and c.get("treat_uncategorized_feats_as_general", True):
        cat = "general"  # feats de 2014 não têm categoria
    x["category_norm"] = cat
    return x


def all_feats(active_sources: list[str] | None = None) -> list[dict]:
    c = cfg()
    keep = make_keep(active_sources, c)
    out: list[dict] = []

    pools = [load_cache("core_feats").get("feat", [])]
    if c.get("include_partnered", True):
        pools.append(load_cache("partnered").get("feat", []))
    for pool in pools:
        for raw in pool or []:
            x = apply_override(copy.deepcopy(raw), "feats")
            if keep(str(x.get("source", ""))):
                out.append(finish_feat(x, c))

    # Fighting styles no formato antigo (optionalfeatures, featureType FS:*)
    if c.get("treat_fighting_styles_as_origin_feats", True):
        opt_pools = [load_cache("core_optionalfeatures").get("optionalfeature", [])]
        if c.get("include_partnered", True):
            opt_pools.append(load_cache("partnered").get("optionalfeature", []))
        for pool in opt_pools:
            for raw in pool or []:
                fts = {str(t).upper() for t in raw.get("featureType", []) or []}
                if not any(t.startswith("FS") for t in fts):
                    continue
                x = apply_override(copy.deepcopy(raw), "feats")
                if keep(str(x.get("source", ""))):
                    x["category_norm"] = "origin"
                    x["_converted_from"] = "fighting-style"
                    out.append(x)

    if c.get("include_custom", True):
        cust = read_json(CUSTOM_FILE, {})
        for raw in cust.get("feats", []) or []:
            x = apply_override(copy.deepcopy(raw), "feats")
            x.setdefault("source", "CUSTOM")
            if keep(str(x["source"])):
                out.append(finish_feat(x, c))
        for raw in cust.get("fighting_styles", []) or []:
            x = copy.deepcopy(raw)
            x.setdefault("source", "CUSTOM")
            x["category"] = "FS"
            if keep(str(x["source"])):
                out.append(finish_feat(x, c))

    return dedupe(out, c)


# ----------------------------------------------------------------------------
# histórico / sorteio
# ----------------------------------------------------------------------------
def excluded_names(last_n: int, kind: str) -> set[str]:
    if last_n <= 0:
        return set()
    with db_conn() as con:
        rows = con.execute("select result_json from rolls where kind=? order by id desc limit ?", (kind, last_n)).fetchall()
    names = set()
    for row in rows:
        for x in json.loads(row[0]):
            names.add(str(x.get("name", "")).lower())
    return names


def price_for(rarity: str, rng: random.Random, c: dict) -> int:
    lo, hi = c.get("price_ranges_gp", {}).get(rarity, [0, 0])
    if hi <= lo:
        return int(lo)
    raw = rng.randint(int(lo), int(hi))
    return int(round(raw / 10) * 10)


def public_item(x: dict, rng: random.Random, c: dict) -> dict:
    r = x["rarity_norm"]
    return {"name": x.get("name"), "source": x.get("source"), "rarity": r, "attunement": clean_attune(x),
            "price_gp": x.get("price_gp", price_for(r, rng, c)),
            "stock": x.get("stock", c.get("stock_by_rarity", {}).get(r, "Limitado"))}


def public_mundane(x: dict) -> dict:
    value_cp = x.get("value")  # 5etools guarda o valor em peças de cobre
    price = x.get("price_gp", (value_cp / 100 if isinstance(value_cp, (int, float)) else None))
    return {"name": x.get("name"), "source": x.get("source"), "rarity": "none", "type": item_type_code(x) or None,
            "attunement": "Não", "price_gp": price, "stock": x.get("stock", "Ilimitado")}


def public_feat(x: dict) -> dict:
    return {"name": x.get("name"), "source": x.get("source"), "category": x.get("category_norm"),
            "converted_from": x.get("_converted_from")}


def save_roll(kind: str, request: dict, result: list[dict]) -> int:
    with db_conn() as con:
        cursor = con.execute("insert into rolls(created_at,kind,request_json,result_json) values(?,?,?,?)",
                    (datetime.now(timezone.utc).isoformat(), kind, json.dumps(request, ensure_ascii=False),
                     json.dumps(result, ensure_ascii=False)))
        con.commit()
        return cursor.lastrowid


@app.post("/api/roll/items")
def roll_items(req: RollItemsRequest):
    c = cfg()
    rng = random.Random(req.seed)
    pool = all_items(req.sources)
    banned = excluded_names(req.exclude_last_rolls, "items")
    if banned:
        pool = [x for x in pool if str(x.get("name", "")).lower() not in banned]
    result = []
    used_names: set[str] = set()
    for rarity, count in req.counts.items():
        r = norm_rarity(rarity)
        cand = [x for x in pool if x.get("rarity_norm") == r and (not req.unique_names or x.get("name", "").lower() not in used_names)]
        if len(cand) < count:
            raise HTTPException(400, f"Pool insuficiente para {r}: pediu {count}, há {len(cand)} após filtros.")
        for x in rng.sample(cand, count):
            used_names.add(str(x.get("name", "")).lower())
            result.append(public_item(x, rng, c))
    roll_id = save_roll("items", req.model_dump(), result)
    return {"roll_id": roll_id, "seed": req.seed, "pool_size": len(pool), "results": result}


@app.post("/api/roll/feats")
def roll_feats(req: RollFeatsRequest):
    rng = random.Random(req.seed)
    pool = all_feats(req.sources)
    banned = excluded_names(req.exclude_last_rolls, "feats")
    if req.category:
        pool = [x for x in pool if x.get("category_norm") == req.category]
    if banned:
        pool = [x for x in pool if str(x.get("name", "")).lower() not in banned]
    if len(pool) < req.count:
        raise HTTPException(400, f"Pool insuficiente: pediu {req.count}, há {len(pool)}.")
    result = [public_feat(x) for x in rng.sample(pool, req.count)]
    roll_id = save_roll("feats", req.model_dump(), result)
    return {"roll_id": roll_id, "seed": req.seed, "pool_size": len(pool), "results": result}


BATTERY_SLOTS = ["origin_feats", "general_feats", "mundane_items", "common_magic", "rare_magic"]
BATTERY_DEFAULTS = {"origin_feats": 1, "general_feats": 2, "mundane_items": 3, "common_magic": 3, "rare_magic": 1}


def roll_battery_core(req: BatteryRequest) -> dict:
    """Uma 'bateria' = talentos de origem + gerais (sem Epic Boon) + itens comuns (mundanos)
    + itens mágicos comuns + itens raros. Epic Boons nunca entram: só as categorias origin e general."""
    c = cfg()
    rng = random.Random(req.seed)
    counts = {**BATTERY_DEFAULTS, **c.get("battery_defaults", {}), **(req.counts or {})}
    unknown = set(counts) - set(BATTERY_SLOTS)
    if unknown:
        raise HTTPException(400, f"Chaves de counts desconhecidas: {sorted(unknown)}. Use: {BATTERY_SLOTS}")

    feats = all_feats(req.sources)
    magic = all_items(req.sources)
    pools = {
        "origin_feats": [x for x in feats if x.get("category_norm") == "origin"],
        "general_feats": [x for x in feats if x.get("category_norm") == "general"],
        "mundane_items": mundane_items(req.sources),
        "common_magic": [x for x in magic if x["rarity_norm"] == "common"],
        "rare_magic": [x for x in magic if x["rarity_norm"] == "rare"],
    }
    banned_f = excluded_names(req.exclude_last_rolls, "battery")
    if banned_f:
        pools = {k: [x for x in v if str(x.get("name", "")).lower() not in banned_f] for k, v in pools.items()}

    used: dict[str, set[str]] = {k: set() for k in BATTERY_SLOTS}
    grouped, flat = [], []
    for b in range(1, req.batteries + 1):
        entry: dict[str, Any] = {"battery": b}
        for slot in BATTERY_SLOTS:
            n = int(counts[slot])
            cand = [x for x in pools[slot] if not (req.unique_across_batteries and str(x.get("name", "")).lower() in used[slot])]
            if len(cand) < n:
                raise HTTPException(400, f"Pool insuficiente para '{slot}': pediu {n}, há {len(cand)} após filtros. "
                                         f"(Rode a atualização do banco e confira a whitelist de fontes.)")
            chosen = rng.sample(cand, n)
            rows = []
            for x in chosen:
                used[slot].add(str(x.get("name", "")).lower())
                if slot.endswith("feats"):
                    row = public_feat(x)
                elif slot == "mundane_items":
                    row = public_mundane(x)
                else:
                    row = public_item(x, rng, c)
                rows.append(row)
                flat.append({**row, "battery": b, "slot": slot})
            entry[slot] = rows
        grouped.append(entry)
    roll_id = save_roll("battery", req.model_dump(), flat)
    return {"roll_id": roll_id, "seed": req.seed, "pool_sizes": {k: len(v) for k, v in pools.items()}, "batteries": grouped}


@app.post("/api/roll/battery")
def roll_battery(req: BatteryRequest):
    return roll_battery_core(req)


def source_counts(available: bool = False) -> list[dict]:
    if available:
        # O seletor precisa enxergar fontes fora do padrão salvo e reimpressões.
        # As contagens aqui são registros carregados, antes dos filtros do sorteio.
        c = cfg()
        pools = [load_cache(f"core_{key}") for key in CORE_URLS]
        if c.get("include_partnered", True):
            pools.append(load_cache("partnered"))
        items, feats = [], []
        for pool in pools:
            for key in ("item", "itemGroup", "baseitem"):
                items.extend(pool.get(key, []))
            feats.extend(pool.get("feat", []))
            if c.get("treat_fighting_styles_as_origin_feats", True):
                feats.extend(x for x in pool.get("optionalfeature", [])
                             if any(str(t).upper().startswith("FS") for t in x.get("featureType", []) or []))
        if c.get("include_custom", True):
            custom = read_json(CUSTOM_FILE, {})
            items.extend({"source": "CUSTOM", **x} for x in custom.get("items", []))
            feats.extend({"source": "CUSTOM", **x} for key in ("feats", "fighting_styles")
                         for x in custom.get(key, []))
        by_source = {"avoid_duplicate_name_across_editions": False}
        items, feats = dedupe(items, by_source), dedupe(feats, by_source)
    else:
        items, feats = all_items(None) + mundane_items(None), all_feats(None)
    counts: dict[str, dict] = {}
    for x in items:
        s = str(x.get("source", "?"))
        counts.setdefault(s, {"items": 0, "feats": 0})["items"] += 1
    for x in feats:
        s = str(x.get("source", "?"))
        counts.setdefault(s, {"items": 0, "feats": 0})["feats"] += 1
    return [{"source": k, "count": v["items"] + v["feats"], **v} for k, v in sorted(counts.items(), key=lambda kv: kv[0].lower())]


@app.get("/api/sources")
def sources(available: bool = False):
    return source_counts(available=available)


@app.get("/api/history")
def history(limit: int = 20):
    with db_conn() as con:
        rows = con.execute("select * from rolls order by id desc limit ?", (max(1, min(limit, 100)),)).fetchall()
    return [{"id": r["id"], "created_at": r["created_at"], "kind": r["kind"], "request": json.loads(r["request_json"]),
             "result": json.loads(r["result_json"])} for r in rows]


@app.exception_handler(Exception)
async def all_errors(_, exc: Exception):
    return JSONResponse(status_code=500, content={"detail": str(exc)})
