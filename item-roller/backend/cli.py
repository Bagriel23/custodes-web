"""Linha de comando do Custodes Roller (usa a mesma lógica do backend).

Uso (dentro de backend/, com o venv ativo):
    python cli.py update                    # baixa/atualiza o cache local
    python cli.py sources                   # fontes visíveis com a whitelist atual
    python cli.py sources --all             # TODAS as fontes baixadas (para descobrir códigos novos)
    python cli.py battery                   # 3 baterias (1 origem, 2 gerais, 3 comuns, 3 mágicos comuns, 1 raro)
    python cli.py battery -n 5 --seed 42    # 5 baterias com seed fixa
    python cli.py battery --json            # saída em JSON
"""
from __future__ import annotations

import argparse
import asyncio
import json
import sys

import app as core

LABELS = {
    "origin_feats": "Talento de origem",
    "general_feats": "Talentos gerais",
    "mundane_items": "Itens comuns",
    "common_magic": "Mágicos comuns",
    "rare_magic": "Item raro",
}


def fmt(row: dict) -> str:
    return f"{row['name']} ({row['source']})"


def main() -> int:
    ap = argparse.ArgumentParser(description="Custodes Roller CLI")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("update", help="baixa/atualiza o cache local")
    sp = sub.add_parser("sources", help="lista fontes e contagens")
    sp.add_argument("--all", action="store_true", help="ignora whitelist/blocklist")
    bp = sub.add_parser("battery", help="sorteia baterias")
    bp.add_argument("-n", "--batteries", type=int, default=3)
    bp.add_argument("--seed", type=int, default=None)
    bp.add_argument("--exclude-last", type=int, default=0, help="evita nomes das últimas N baterias")
    bp.add_argument("--allow-repeats", action="store_true", help="permite repetir nomes entre baterias")
    bp.add_argument("--json", action="store_true")
    args = ap.parse_args()

    if args.cmd == "update":
        stats = asyncio.run(core.update_data())
        print(json.dumps(stats, ensure_ascii=False, indent=2))
        return 0

    if args.cmd == "sources":
        core._FORCE_ALL = args.all
        for r in core.source_counts():
            print(f"{r['source']:<14} itens={r['items']:<4} feats={r['feats']:<4}")
        return 0

    if args.cmd == "battery":
        req = core.BatteryRequest(batteries=args.batteries, seed=args.seed,
                                  exclude_last_rolls=args.exclude_last,
                                  unique_across_batteries=not args.allow_repeats)
        try:
            out = core.roll_battery_core(req)
        except core.HTTPException as e:
            print(f"Erro: {e.detail}", file=sys.stderr)
            return 1
        if args.json:
            print(json.dumps(out, ensure_ascii=False, indent=2))
            return 0
        print("Tamanho dos potes:", out["pool_sizes"])
        for b in out["batteries"]:
            print(f"\n=== Bateria {b['battery']} ===")
            for slot, label in LABELS.items():
                print(f"{label}: " + "; ".join(fmt(r) for r in b[slot]))
        return 0
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
