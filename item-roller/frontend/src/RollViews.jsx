import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Copy,
  Gem,
  History,
  Layers3,
  LoaderCircle,
  Package,
  RefreshCw,
  ScrollText,
  Sparkles,
} from "lucide-react";
import Die from "./Die.jsx";
import sourceInfo from "./source-catalog.json";
import {
  CATEGORY_LABELS,
  MODES,
  RARITY_LABELS,
  groupBatteries,
  number,
} from "./roller.js";

export const SLOT_ICONS = {
  origin_feats: Sparkles,
  general_feats: ScrollText,
  mundane_items: Package,
  common_magic: Gem,
  rare_magic: Gem,
  other: Layers3,
};
const slotLabels = {
  origin_feats: ["Talento de origem", "Talentos de origem"],
  general_feats: ["Talento geral", "Talentos gerais"],
  mundane_items: ["Equipamento", "Equipamento"],
  common_magic: ["Mágico comum", "Mágicos comuns"],
  rare_magic: ["Mágico raro", "Mágicos raros"],
  other: ["Outro achado", "Outros achados"],
};
const dates = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const dateLabel = (value) =>
  dates.format(new Date(value)).replace(" de ", " ").replace(".", "");
export const finds = (count) =>
  `${count} ${count === 1 ? "achado" : "achados"}`;
const batteryCount = (n) => `${n} ${n === 1 ? "bateria" : "baterias"}`;
const category = (item) =>
  item.category
    ? { origin: "Talento de origem", general: "Talento geral" }[
        item.category
      ] ||
      CATEGORY_LABELS[item.category] ||
      item.category
    : { common: "Mágico comum", rare: "Mágico raro" }[item.rarity] ||
      RARITY_LABELS[item.rarity] ||
      item.rarity ||
      "Item";

function FindList({ rows }) {
  return (
    <div className="find-list">
      <div className="find-columns find-head" aria-hidden="true">
        <span>Achado</span>
        <span>Categoria</span>
        <span>Fonte</span>
        <span>Preço</span>
      </div>
      {rows.map((item, index) => {
        const Icon = item.category
          ? Sparkles
          : item.rarity === "none"
            ? Package
            : Gem;
        const price =
          item.price_gp == null ? "—" : `${number(item.price_gp)} po`;
        const label = category(item);
        return (
          <details
            className="find-row"
            key={`${index}/${item.name}/${item.source}`}
          >
            <summary className="find-columns">
              <span className="find-name">
                <Icon
                  size={15}
                  className={`tone-${item.category ? "feat" : item.rarity?.replaceAll(" ", "-")}`}
                />
                <strong>{item.name}</strong>
              </span>
              <span className="find-category">{label}</span>
              <span className="find-source">{item.source}</span>
              <span className="find-price">{price}</span>
              <span className="find-mobile-meta">
                {label} · {item.source}
                {item.price_gp != null && ` · ${price}`}
              </span>
              <ChevronRight className="disclosure" size={13} />
            </summary>
            <div className="find-detail">
              <span>{sourceInfo[item.source]?.name || item.source}</span>
              {item.category ? (
                item.converted_from === "fighting-style" && (
                  <span>Estilo de luta como talento de origem</span>
                )
              ) : (
                <>
                  <span>
                    {item.attunement && item.attunement !== "Não"
                      ? `Sintonização: ${item.attunement}`
                      : "Sem sintonização"}
                  </span>
                  {item.stock && <span>Estoque: {item.stock}</span>}
                  {item.price_gp == null && <span>Preço não informado</span>}
                </>
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}

export function Results({ result, rolling, onCopy }) {
  const [chosen, setChosen] = useState(null);
  const groups = useMemo(
    () => (result?.mode === "battery" ? groupBatteries(result.rows) : []),
    [result],
  );
  const current = groups.find((g) => g.id === chosen) || groups[0];
  return (
    <section
      className="results-panel"
      aria-labelledby="results-title"
      aria-busy={rolling}
    >
      <div className="section-heading">
        <h1 id="results-title">
          {result ? "Seus achados" : "Mesa de sorteio"}
        </h1>
        {result && (
          <button className="button" onClick={onCopy} disabled={rolling}>
            <Copy size={15} /> Copiar
          </button>
        )}
      </div>
      {result ? (
        <>
          <p className="view-meta">
            {result.id ? `Rolagem #${result.id}` : MODES[result.mode]} ·{" "}
            {finds(result.rows.length)}
            {result.seed != null && ` · Semente ${result.seed}`}
          </p>
          {rolling && (
            <p role="status" className="status">
              <LoaderCircle className="spin" size={16} /> Rolando os dados…
            </p>
          )}
          {current && (
            <div className="battery-switch">
              <span>Bateria</span>
              <div
                className="battery-buttons"
                role="group"
                aria-label="Escolher bateria"
              >
                {groups.map((g) => (
                  <button
                    key={g.id}
                    aria-label={`Bateria ${g.id}`}
                    aria-pressed={g === current}
                    onClick={() => setChosen(g.id)}
                  >
                    {g.id}
                  </button>
                ))}
              </div>
              <small>{finds(current.rows.length)}</small>
            </div>
          )}
          <FindList
            key={current?.id || "single"}
            rows={current?.rows || result.rows}
          />
        </>
      ) : (
        <div className="empty-state">
          <div className="die-seal">
            <Die />
          </div>
          <h2>
            {rolling ? "Os dados estão na mesa…" : "A sorte está na mesa."}
          </h2>
          <p>
            {rolling
              ? "Preparando seus achados."
              : "Role os dados para revelar os achados."}
          </p>
        </div>
      )}
    </section>
  );
}

function SlotTitle({ slot, count }) {
  const Icon = SLOT_ICONS[slot];
  return (
    <span className={`slot-title slot-${slot}`}>
      <Icon size={15} />
      {slotLabels[slot][count === 1 ? 0 : 1]}
    </span>
  );
}

function ItemNames({ rows }) {
  return (
    <ul className="item-names">
      {rows.map((item, index) => (
        <li key={index}>
          <span>{item.name}</span>
          <small title={sourceInfo[item.source]?.name}>{item.source}</small>
        </li>
      ))}
    </ul>
  );
}

function BatteryComparison({ groups }) {
  const [expanded, setExpanded] = useState(groups[0]?.id);
  const slots = Object.keys(slotLabels).filter((slot) =>
    groups.some((g) => g.slots[slot]),
  );
  return (
    <>
      <div
        className="comparison-scroll"
        role="region"
        aria-label="Comparação das baterias"
        tabIndex={0}
      >
        <table
          className="comparison"
          style={{ minWidth: 146 + groups.length * 196 }}
        >
          <caption className="sr-only">
            Achados de cada bateria agrupados por tipo
          </caption>
          <thead>
            <tr>
              <th scope="col">Tipo de achado</th>
              {groups.map((g) => (
                <th key={g.id} scope="col">
                  <div>
                    <strong>Bateria {g.id}</strong>
                    <small>{finds(g.rows.length)}</small>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slots.map((slot) => (
              <tr key={slot} className={`comparison-${slot}`}>
                <th scope="row">
                  <SlotTitle
                    slot={slot}
                    count={Math.max(
                      ...groups.map((g) => g.slots[slot]?.length || 0),
                    )}
                  />
                </th>
                {groups.map((g) => (
                  <td key={g.id}>
                    {g.slots[slot] ? <ItemNames rows={g.slots[slot]} /> : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="battery-accordion">
        {groups.map((g) => {
          const open = g.id === expanded;
          const rare = g.slots.rare_magic?.[0];
          return (
            <section className="battery-sheet" key={g.id}>
              <h2>
                <button
                  aria-expanded={open}
                  aria-controls={`battery-body-${g.id}`}
                  onClick={() => setExpanded(open ? null : g.id)}
                >
                  <span className="battery-label">Bateria {g.id}</span>
                  <small>{finds(g.rows.length)}</small>
                  <ChevronDown size={14} />
                  {!open && rare && (
                    <span className="rare-preview">
                      <Gem size={13} />
                      {rare.name}
                    </span>
                  )}
                </button>
              </h2>
              <div
                id={`battery-body-${g.id}`}
                hidden={!open}
                className="sheet-body"
              >
                {open &&
                  slots
                    .filter((slot) => g.slots[slot])
                    .map((slot) => (
                      <div className="sheet-section" key={slot}>
                        <h3>
                          <SlotTitle slot={slot} count={g.slots[slot].length} />
                        </h3>
                        <ItemNames rows={g.slots[slot]} />
                      </div>
                    ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

function RecordDetail({ record, onOpen }) {
  const groups = useMemo(
    () => (record.kind === "battery" ? groupBatteries(record.result) : []),
    [record],
  );
  return (
    <section className="record-detail">
      <a href="#historico" className="back-link">
        <ArrowLeft size={14} />
        Todas as rolagens
      </a>
      <div className="section-heading">
        <h1>Rolagem #{record.id}</h1>
        <button className="button" onClick={() => onOpen(record)}>
          <ArrowUpRight size={15} />
          Ver na bandeja
        </button>
      </div>
      <p className="view-meta">
        <time dateTime={record.created_at}>{dateLabel(record.created_at)}</time>{" "}
        · {groups.length ? batteryCount(groups.length) : MODES[record.kind]} ·{" "}
        {finds(record.result.length)}
      </p>
      {groups.length ? (
        <BatteryComparison groups={groups} />
      ) : (
        <FindList rows={record.result} />
      )}
    </section>
  );
}

export function HistoryView({ records, loading, recordId, onRefresh, onOpen }) {
  if (recordId) {
    const record = records.find((r) => r.id === recordId);
    if (record)
      return <RecordDetail key={record.id} record={record} onOpen={onOpen} />;
    return (
      <section>
        <a href="#historico" className="back-link">
          <ArrowLeft size={14} />
          Todas as rolagens
        </a>
        <h1>Rolagem #{recordId}</h1>
        <p className="status" role="status">
          {loading
            ? "Carregando rolagem…"
            : "Esta rolagem não está entre as últimas 30."}
        </p>
      </section>
    );
  }
  return (
    <section className="history-index">
      <div className="section-heading">
        <h1>Histórico</h1>
        <button className="button" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={15} className={loading ? "spin" : ""} />
          Atualizar
        </button>
      </div>
      <p className="view-meta" role="status">
        {loading
          ? "Carregando rolagens…"
          : `${records.length} ${records.length === 1 ? "rolagem salva" : "rolagens salvas"}`}
      </p>
      {!loading && !records.length && (
        <div className="empty-state">
          <History size={28} />
          <h2>Seu histórico começa aqui.</h2>
          <a className="button primary" href="#mesa">
            Preparar uma rolagem
          </a>
        </div>
      )}
      <ul className="history-list">
        {records.map((record) => {
          const battery = record.kind === "battery";
          const count = battery
            ? new Set(record.result.map((r) => r.battery ?? 1)).size
            : 0;
          const Icon = battery
            ? Layers3
            : record.kind === "feats"
              ? Sparkles
              : Gem;
          return (
            <li key={record.id}>
              <a className="history-entry" href={`#historico/${record.id}`}>
                <Icon size={15} />
                <strong>Rolagem #{record.id}</strong>
                <span className="record-summary">
                  {battery ? batteryCount(count) : MODES[record.kind]} ·{" "}
                  {finds(record.result.length)}
                </span>
                <time dateTime={record.created_at}>
                  {dateLabel(record.created_at)}
                </time>
                <ChevronRight size={14} />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
