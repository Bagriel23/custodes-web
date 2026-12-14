import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Check,
  ChevronDown,
  Dices,
  History,
  Layers3,
  LoaderCircle,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ChevronRight,
  SlidersHorizontal,
  Sparkles,
  Settings2,
  X,
  AlertCircle,
  CheckCircle2,
  Gem,
  RotateCcw,
} from "lucide-react";
import sourceInfo from "./source-catalog.json";
import {
  BATTERY_SLOTS,
  CATEGORY_LABELS,
  RARITY_LABELS,
  buildRollRequest,
  filterSources,
  formatResults,
  number,
  MODES,
} from "./roller.js";
import Die from "./Die.jsx";
import { HistoryView, Results, SLOT_ICONS } from "./RollViews.jsx";
import "./styles.css";

const API = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const inPortal = import.meta.env.BASE_URL === "/roletas/";
const DEFAULT_BATTERY = {
  origin_feats: 1,
  general_feats: 2,
  mundane_items: 3,
  common_magic: 3,
  rare_magic: 1,
};
const modeIcons = { battery: Layers3, items: Gem, feats: Sparkles };
async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Não foi possível concluir a solicitação. Confira os valores e tente novamente.",
    );
  return data;
}

function Counter({ label, value, onChange, min = 0, icon: Icon }) {
  const id = useId();
  const step = (direction) =>
    onChange(Math.max(min, Number(value || 0) + direction));
  return (
    <div className="counter-row">
      <label htmlFor={id}>
        {Icon && <Icon size={17} />}
        <span>{label}</span>
      </label>
      <div className="counter">
        <button
          type="button"
          aria-label={`Diminuir ${label.toLowerCase()}`}
          onClick={() => step(-1)}
          disabled={Number(value) <= min}
        >
          <Minus size={13} />
        </button>
        <input
          id={id}
          type="number"
          min={min}
          step="1"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          aria-label={`Aumentar ${label.toLowerCase()}`}
          onClick={() => step(1)}
        >
          <Plus size={13} />
        </button>
      </div>
    </div>
  );
}

function Notice({ notice, dismiss }) {
  if (!notice) return null;
  const Icon = notice.type === "error" ? AlertCircle : CheckCircle2;
  return (
    <div
      className={`notice ${notice.type}`}
      role={notice.type === "error" ? "alert" : "status"}
    >
      <Icon size={18} />
      <span>{notice.message}</span>
      <button
        className="icon-button"
        aria-label="Fechar aviso"
        onClick={dismiss}
      >
        <X size={16} />
      </button>
    </div>
  );
}

function SourcePicker({
  sources,
  selected,
  saved,
  onApply,
  onClose,
  onUpdate,
}) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState(selected);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const filtered = useMemo(
    () => filterSources(sources, query, kind),
    [sources, query, kind],
  );
  const selectedSet = useMemo(() => new Set(draft), [draft]);
  useEffect(() => {
    const returnFocus = document.activeElement;
    const element = dialog.current;
    element.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = previous;
      if (returnFocus instanceof HTMLElement) returnFocus.focus();
    };
  }, []);
  function toggle(source) {
    setDraft((current) =>
      current.includes(source)
        ? current.filter((value) => value !== source)
        : [...current, source],
    );
  }
  async function apply(persist) {
    setSaving(true);
    setError("");
    try {
      await onApply(draft, persist);
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="source-dialog"
      aria-labelledby="sources-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div className="dialog-content">
        <header className="dialog-header">
          <h2 id="sources-title">Fontes do sorteio</h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Fechar filtro de fontes"
            disabled={saving}
          >
            <X size={21} />
          </button>
        </header>
        <div className="source-tools">
          <label className="search-field">
            <Search size={18} />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar livro, editora ou código"
              aria-label="Buscar fonte"
            />
            {query && (
              <button
                className="icon-button"
                onClick={() => setQuery("")}
                aria-label="Limpar busca"
              >
                <X size={15} />
              </button>
            )}
          </label>
          <div className="source-toolbar">
            <div className="segmented" role="group" aria-label="Tipo de fonte">
              {[
                ["all", "Todas"],
                ["official", "Oficiais"],
                ["partnered", "Parceiros"],
                ["other", "Outras"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={kind === value}
                  onClick={() => setKind(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="source-found">
              {filtered.length} {filtered.length === 1 ? "fonte" : "fontes"}
              <button
                className="icon-button mobile-update"
                aria-label="Atualizar compêndio"
                disabled={saving}
                onClick={onUpdate}
              >
                <RefreshCw size={14} />
              </button>
            </span>
          </div>
          <div className="source-selection-actions">
            <button
              className="text-button"
              onClick={() =>
                setDraft((current) => [
                  ...new Set([
                    ...current,
                    ...filtered.map((source) => source.source),
                  ]),
                ])
              }
              disabled={!filtered.length}
            >
              Selecionar visíveis
            </button>
            <button
              className="text-button"
              onClick={() => setDraft([])}
              disabled={!draft.length}
            >
              Limpar seleção
            </button>
            <button
              className="text-button restore-default"
              onClick={() => setDraft(saved)}
            >
              <RotateCcw size={13} />
              Padrão salvo
            </button>
          </div>
        </div>
        <div className="source-list">
          <div className="source-list-head" aria-hidden="true">
            <span>Livro</span>
            <span>Código</span>
            <span>Registros</span>
          </div>
          {filtered.map((source) => (
            <label
              className={`source-option ${selectedSet.has(source.source) ? "selected" : ""}`}
              key={source.source}
            >
              <input
                type="checkbox"
                checked={selectedSet.has(source.source)}
                onChange={() => toggle(source.source)}
              />
              <strong className="source-name" title={source.publisher}>
                {source.name}
              </strong>
              <span className="source-code">{source.source}</span>
              <span
                className="source-records"
                title="Registros carregados, antes dos filtros do sorteio"
              >
                {number(source.count)}
                <small>registros</small>
              </span>
            </label>
          ))}
          {!filtered.length && (
            <div className="source-no-results">
              <Search size={30} />
              <h3>Nenhuma fonte encontrada</h3>
              <p>Tente o nome do livro ou uma sigla, como XPHB ou TCE.</p>
            </div>
          )}
        </div>
        <footer className="dialog-footer">
          <div className="selection-total">
            <span>
              <strong>{draft.length}</strong>{" "}
              {draft.length === 1 ? "selecionada" : "selecionadas"}
            </span>
          </div>
          <div className="dialog-footer-actions">
            <button
              className="button secondary"
              disabled={!draft.length || saving}
              onClick={() => apply(true)}
            >
              {saving ? (
                <LoaderCircle className="spin" size={16} />
              ) : (
                <Check size={16} />
              )}
              Salvar padrão
            </button>
            <button
              className="button primary"
              disabled={!draft.length || saving}
              onClick={() => apply(false)}
            >
              Aplicar filtros
            </button>
          </div>
          {!draft.length && (
            <p className="dialog-hint">
              Selecione pelo menos uma fonte para continuar.
            </p>
          )}
          {error && (
            <p className="dialog-error" role="alert">
              {error}
            </p>
          )}
        </footer>
      </div>
    </dialog>
  );
}

function App() {
  const [hash, setHash] = useState(() => window.location.hash);
  const historyRoute = /^#historico(?:\/(\d+))?$/.exec(hash);
  const view = historyRoute ? "history" : "roll";
  const recordId = Number(historyRoute?.[1]) || null;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mode, setMode] = useState("battery");
  const [config, setConfig] = useState(null);
  const [sources, setSources] = useState([]);
  const [selected, setSelected] = useState([]);
  const [sourcePicker, setSourcePicker] = useState(false);
  const [busy, setBusy] = useState("");
  const [connected, setConnected] = useState(false);
  const [notice, setNotice] = useState(null);
  const [result, setResult] = useState(null);
  const [records, setRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [settings, setSettings] = useState({
    batteries: 3,
    batteryCounts: DEFAULT_BATTERY,
    itemCounts: {
      common: 3,
      uncommon: 2,
      rare: 1,
      "very rare": 0,
      legendary: 0,
    },
    featCount: 3,
    featCategory: "origin",
    exclude: 0,
    seed: "",
  });
  const errorNotice = (error) =>
    setNotice({
      type: "error",
      message:
        error.message === "Failed to fetch"
          ? "Não foi possível conectar ao servidor. Confira se o backend está em execução e tente reconectar."
          : error.message,
    });
  const setSetting = (key, value) =>
    setSettings((current) => ({ ...current, [key]: value }));
  const saved = config?.allowed_sources?.length
    ? sources
        .filter((source) =>
          config.allowed_sources.some(
            (code) => code.toLowerCase() === source.source.toLowerCase(),
          ),
        )
        .map((source) => source.source)
    : sources.map((source) => source.source);
  const countPerBattery = Object.values(settings.batteryCounts).reduce(
    (sum, value) => sum + Number(value || 0),
    0,
  );
  const itemCount = Object.values(settings.itemCounts).reduce(
    (sum, value) => sum + Number(value || 0),
    0,
  );
  const total =
    mode === "battery"
      ? countPerBattery * Number(settings.batteries || 0)
      : mode === "items"
        ? itemCount
        : Number(settings.featCount || 0);

  async function load(preserveSelection = false) {
    setBusy("load");
    try {
      const [nextConfig, counts] = await Promise.all([
        api("/api/config"),
        api("/api/sources?available=true"),
      ]);
      const blocked = new Set(
        (nextConfig.blocked_sources || []).map((code) => code.toLowerCase()),
      );
      const available = counts
        .filter((source) => !blocked.has(source.source.toLowerCase()))
        .map((source) => ({
          ...source,
          ...(sourceInfo[source.source] || {
            name:
              source.source === "CUSTOM"
                ? "Conteúdo da sua mesa"
                : source.source,
            publisher: "Conteúdo adicional",
            kind: "other",
          }),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
      setConfig(nextConfig);
      setSources(available);
      if (!preserveSelection || !sources.length) {
        const allowed = new Set(
          (nextConfig.allowed_sources || []).map((code) => code.toLowerCase()),
        );
        setSelected(
          available
            .filter(
              (source) =>
                !allowed.size || allowed.has(source.source.toLowerCase()),
            )
            .map((source) => source.source),
        );
        setSettings((current) => ({
          ...current,
          batteryCounts: { ...DEFAULT_BATTERY, ...nextConfig.battery_defaults },
        }));
      } else {
        const availableIds = new Set(available.map((source) => source.source));
        setSelected((current) =>
          current.filter((source) => availableIds.has(source)),
        );
      }
      setConnected(true);
      return true;
    } catch (error) {
      setConnected(false);
      errorNotice(error);
      return false;
    } finally {
      setBusy("");
    }
  }
  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    function changeView() {
      setHash(window.location.hash);
      setNotice(null);
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", changeView);
    return () => window.removeEventListener("hashchange", changeView);
  }, []);
  useEffect(() => {
    if (view === "history") loadHistory();
  }, [view]);

  async function updateData() {
    setBusy("update");
    setNotice({
      type: "info",
      message: "Atualizando o compêndio. Isso pode levar alguns instantes…",
    });
    try {
      const stats = await api("/api/update", { method: "POST" });
      const failures = [
        ...Object.values(stats.core),
        ...stats.partnered,
      ].filter((value) => value?.error);
      if (!(await load(true))) return;
      setNotice({
        type: failures.length ? "error" : "success",
        message: failures.length
          ? `${failures.length} arquivo(s) não puderam ser atualizados. Tente atualizar o compêndio novamente.`
          : "Compêndio atualizado. Suas fontes estão prontas.",
      });
    } catch (error) {
      errorNotice(error);
    } finally {
      setBusy("");
    }
  }

  async function applySources(draft, persist) {
    if (persist) {
      const updated = await api("/api/config", {
        method: "PUT",
        body: { ...config, allowed_sources: draft },
      });
      setConfig(updated);
    }
    setSelected(draft);
    setSourcePicker(false);
    setNotice({
      type: "success",
      message: persist
        ? "Fontes salvas como padrão para os próximos acessos."
        : `${draft.length} fontes aplicadas ao próximo sorteio.`,
    });
  }

  async function roll(event) {
    event.preventDefault();
    setNotice(null);
    let request;
    try {
      request = buildRollRequest(mode, settings, selected);
    } catch (error) {
      setSettingsOpen(true);
      errorNotice(error);
      return;
    }
    setBusy("roll");
    try {
      const data = await api(request.path, {
        method: "POST",
        body: request.body,
      });
      const rows = data.batteries
        ? data.batteries.flatMap((battery) =>
            Object.keys(BATTERY_SLOTS).flatMap((slot) =>
              battery[slot].map((item) => ({
                ...item,
                battery: battery.battery,
                slot,
              })),
            ),
          )
        : data.results;
      setSettingsOpen(false);
      setResult({
        id: data.roll_id,
        rows,
        mode,
        date: new Date().toISOString(),
        seed: data.seed,
      });
    } catch (error) {
      errorNotice(error);
    } finally {
      setBusy("");
    }
  }

  async function copyResults() {
    try {
      await navigator.clipboard.writeText(formatResults(result.rows));
      setNotice({
        type: "success",
        message: "Achados copiados. Prontos para compartilhar com a mesa.",
      });
    } catch {
      errorNotice(
        new Error(
          "O navegador não permitiu copiar. Você também pode selecionar e copiar o texto dos achados.",
        ),
      );
    }
  }

  async function loadHistory() {
    setHistoryLoading(true);
    try {
      setRecords(await api("/api/history?limit=30"));
    } catch (error) {
      errorNotice(error);
    } finally {
      setHistoryLoading(false);
    }
  }
  function openRecord(record) {
    setResult({
      id: record.id,
      rows: record.result,
      mode: record.kind,
      date: record.created_at,
      seed: record.request?.seed,
    });
    setSettingsOpen(false);
    window.location.hash = "mesa";
  }
  const rollDisabled =
    Boolean(busy) || !connected || !selected.length || total <= 0;
  return (
    <div
      className={inPortal ? "app guild-roller" : "app"}
      style={inPortal ? { "--landscape": "url(/art/custodes-hero.webp)" } : undefined}
    >
      <header className="site-header">
        <div className="header-inner">
          <a
            className="brand"
            href={inPortal ? "/" : "#mesa"}
            aria-label={inPortal ? "Voltar ao Salão da Guilda" : "Custodes — mesa de sorteio"}
          >
            {inPortal ? (
              <>
                <img src="/art/custodes-crest.svg" width="32" height="39" alt="" />
                <span>Salão<span className="brand-suffix"> da Guilda</span></span>
              </>
            ) : (
              <><Die /><span>custodes</span></>
            )}
          </a>
          <nav aria-label="Navegação principal">
            <a
              className="mesa-link"
              href="#mesa"
              aria-current={view === "roll" ? "page" : undefined}
            >
              <Dices size={15} />
              Mesa
            </a>
            <a
              href="#historico"
              aria-current={view === "history" ? "page" : undefined}
            >
              <History size={15} />
              Histórico
            </a>
            <button
              onClick={() => setSourcePicker(true)}
              disabled={!connected || Boolean(busy)}
            >
              <BookOpen size={15} />
              Fontes
            </button>
          </nav>
          <div className="header-status">
            <span className={`connection ${connected ? "online" : ""}`}>
              {connected
                ? "Conectado"
                : busy === "load"
                  ? "Conectando…"
                  : "Sem conexão"}
            </span>
            <button
              className="icon-button"
              onClick={updateData}
              disabled={Boolean(busy)}
              aria-label="Atualizar compêndio"
              title="Atualizar compêndio"
            >
              <RefreshCw
                size={14}
                className={busy === "update" ? "spin" : ""}
              />
            </button>
          </div>
        </div>
      </header>

      <main>
        <Notice notice={notice} dismiss={() => setNotice(null)} />
        {!connected && !busy && (
          <div className="connection-help">
            <span>
              Inicie o backend para carregar as fontes e fazer sorteios.
            </span>
            <button className="button secondary" onClick={() => load()}>
              <RefreshCw size={15} />
              Reconectar
            </button>
          </div>
        )}

        {view === "roll" ? (
          <div
            className={`workbench ${result ? "has-results" : "is-empty"} ${settingsOpen ? "settings-open" : ""}`}
          >
            {result && (
              <div className="mobile-roll-toolbar">
                <button
                  type="button"
                  aria-expanded={settingsOpen}
                  aria-controls="roll-settings"
                  onClick={() => setSettingsOpen(!settingsOpen)}
                >
                  <SlidersHorizontal size={15} />
                  Ajustes
                </button>
                <small>
                  {mode === "battery"
                    ? `${settings.batteries || 0} ${Number(settings.batteries) === 1 ? "bateria" : "baterias"}`
                    : MODES[mode]}{" "}
                  · {selected.length} fontes
                </small>
                <button
                  className="button primary"
                  type="submit"
                  form="roll-settings"
                  disabled={rollDisabled}
                >
                  {busy === "roll" ? "Rolando…" : "Rolar"}
                </button>
              </div>
            )}
            <form
              id="roll-settings"
              className="roll-panel"
              onSubmit={roll}
              noValidate
            >
              <div className="panel-heading">
                <h2>Preparar rolagem</h2>
                <SlidersHorizontal size={17} />
              </div>
              <div
                className="mode-selector"
                role="group"
                aria-label="Tipo de sorteio"
              >
                {Object.entries(MODES).map(([key, label]) => {
                  const Icon = modeIcons[key];
                  return (
                    <button
                      type="button"
                      key={key}
                      aria-pressed={mode === key}
                      disabled={Boolean(busy)}
                      onClick={() => setMode(key)}
                      aria-label={label}
                    >
                      <Icon size={18} />
                      <span>{key === "battery" ? "Bateria" : label}</span>
                    </button>
                  );
                })}
              </div>
              <fieldset className="roll-settings" disabled={Boolean(busy)}>
                <legend className="sr-only">Quantidades do sorteio</legend>
                {mode === "battery" && (
                  <>
                    <div className="battery-count">
                      <Counter
                        label="Baterias"
                        value={settings.batteries}
                        onChange={(value) => setSetting("batteries", value)}
                        min={1}
                        icon={Layers3}
                      />
                    </div>
                    <details className="battery-composition">
                      <summary>
                        <span>Em cada bateria</span>
                        <span>
                          {countPerBattery} achados
                          <ChevronDown size={14} />
                        </span>
                      </summary>
                      {Object.entries(BATTERY_SLOTS).map(([slot, label]) => (
                        <Counter
                          key={slot}
                          label={label}
                          icon={SLOT_ICONS[slot]}
                          value={settings.batteryCounts[slot]}
                          onChange={(value) =>
                            setSetting("batteryCounts", {
                              ...settings.batteryCounts,
                              [slot]: value,
                            })
                          }
                        />
                      ))}
                    </details>
                  </>
                )}
                {mode === "items" && (
                  <>
                    <div className="field-section-title">
                      <span>Quantidade por raridade</span>
                    </div>
                    {Object.entries(settings.itemCounts).map(
                      ([rarity, value]) => (
                        <Counter
                          key={rarity}
                          label={RARITY_LABELS[rarity]}
                          value={value}
                          onChange={(value) =>
                            setSetting("itemCounts", {
                              ...settings.itemCounts,
                              [rarity]: value,
                            })
                          }
                        />
                      ),
                    )}
                  </>
                )}
                {mode === "feats" && (
                  <>
                    <Counter
                      label="Talentos"
                      icon={Sparkles}
                      value={settings.featCount}
                      onChange={(value) => setSetting("featCount", value)}
                      min={1}
                    />
                    <label className="select-field">
                      Categoria
                      <span>
                        <select
                          value={settings.featCategory}
                          onChange={(event) =>
                            setSetting("featCategory", event.target.value)
                          }
                        >
                          {Object.entries(CATEGORY_LABELS)
                            .filter(
                              ([category]) =>
                                category !== "fighting-style" ||
                                config?.treat_fighting_styles_as_origin_feats ===
                                  false,
                            )
                            .map(([value, label]) => (
                              <option value={value} key={value}>
                                {label}
                              </option>
                            ))}
                        </select>
                        <ChevronDown size={15} />
                      </span>
                    </label>
                    <p className="field-note">
                      {config?.treat_fighting_styles_as_origin_feats !== false
                        ? "Estilos de luta também entram como talentos de origem."
                        : "Escolha a categoria dos talentos para a sua mesa."}
                    </p>
                  </>
                )}
              </fieldset>

              <button
                className="sources-trigger"
                type="button"
                onClick={() => setSourcePicker(true)}
                disabled={!connected || Boolean(busy)}
              >
                <BookOpen size={15} />
                <strong>Fontes</strong>
                <span>
                  {selected.length} {selected.length === 1 ? "ativa" : "ativas"}
                </span>
                <ChevronRight size={13} />
              </button>
              <details className="advanced-options">
                <summary>
                  <Settings2 size={15} /> Opções de sorteio
                  <ChevronDown size={14} />
                </summary>
                <fieldset disabled={Boolean(busy)}>
                  <legend className="sr-only">Preferências do sorteio</legend>
                  <Counter
                    label="Evitar últimas rolagens"
                    value={settings.exclude}
                    onChange={(value) => setSetting("exclude", value)}
                  />
                  <label className="seed-field">
                    Semente <span>opcional</span>
                    <input
                      type="number"
                      step="1"
                      placeholder="Ex.: 42"
                      value={settings.seed}
                      onChange={(event) =>
                        setSetting("seed", event.target.value)
                      }
                    />
                  </label>
                  <p className="field-note">
                    Uma mesma semente repete o sorteio quando os filtros e o
                    histórico são iguais.
                  </p>
                </fieldset>
              </details>
              <div className="roll-action">
                <button
                  type="submit"
                  className="button primary roll-button"
                  disabled={rollDisabled}
                  title={`${number(total)} achados`}
                >
                  {busy === "roll" && (
                    <LoaderCircle className="spin" size={15} />
                  )}
                  {busy === "roll" ? "Rolando…" : "Rolar dados"}
                </button>
              </div>
            </form>
            <Results
              key={result?.date || "empty"}
              result={result}
              rolling={busy === "roll"}
              onCopy={copyResults}
            />
          </div>
        ) : (
          <HistoryView
            recordId={recordId}
            records={records}
            loading={historyLoading}
            onRefresh={loadHistory}
            onOpen={openRecord}
          />
        )}
      </main>
      {sourcePicker && (
        <SourcePicker
          sources={sources}
          selected={selected}
          saved={saved}
          onApply={applySources}
          onUpdate={() => {
            setSourcePicker(false);
            updateData();
          }}
          onClose={() => setSourcePicker(false)}
        />
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
