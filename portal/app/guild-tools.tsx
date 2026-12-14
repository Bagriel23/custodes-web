"use client";

import { useEffect, useRef, useState } from "react";
import { useSignInUrl } from "../hooks/use-sign-in-url";
import type { FormEvent } from "react";
import { Bell, BookMarked, Bug, Check, CircleUserRound, Feather, FilePenLine, Lightbulb, LockKeyhole, Monitor, Moon, Palette, Plus, ScrollText, Sun } from "lucide-react";
import { missions, type GuildState } from "./portal-data";
import "./guild-tools.css";

type Theme = "noite" | "claro" | "sistema";
type Preferences = { theme: Theme; largeType: boolean };
const prefKey = "custodes-aparencia";
const defaults: Preferences = { theme: "noite", largeType: false };

function readPreferences(): Preferences {
  try {
    const value = JSON.parse(window.localStorage.getItem(prefKey) ?? "null");
    if (value && ["noite", "claro", "sistema"].includes(value.theme)) {
      return { theme: value.theme, largeType: value.largeType === true };
    }
  } catch {}
  return defaults;
}

function applyPreferences(prefs: Preferences) {
  const resolved = prefs.theme === "sistema"
    ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "claro" : "noite")
    : prefs.theme;
  document.documentElement.dataset.guildTheme = resolved;
  document.documentElement.dataset.guildLargeType = String(prefs.largeType);
}

export function ThemeInit() {
  useEffect(() => {
    const sync = () => applyPreferences(readPreferences());
    const media = window.matchMedia("(prefers-color-scheme: light)");
    sync();
    window.addEventListener("storage", sync);
    media.addEventListener("change", sync);
    return () => {
      window.removeEventListener("storage", sync);
      media.removeEventListener("change", sync);
    };
  }, []);
  return null;
}

const themes = [
  { id: "noite", label: "Noite", Icon: Moon },
  { id: "claro", label: "Pergaminho", Icon: Sun },
  { id: "sistema", label: "Do sistema", Icon: Monitor },
] as const;

function ProfilePreferences({ guild }: { guild: GuildState | null }) {
  const [prefs, setPrefs] = useState(defaults);
  const [status, setStatus] = useState("");
  useEffect(() => {
    const sync = () => setPrefs(readPreferences());
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function update(next: Preferences) {
    setPrefs(next);
    applyPreferences(next);
    try {
      window.localStorage.setItem(prefKey, JSON.stringify(next));
      setStatus("Preferência salva neste navegador.");
    } catch {
      setStatus("Preferência aplicada até você fechar a página.");
    }
  }
  return <section className="gt-panel">
    <header className="gt-heading"><Palette /><div><h2>Preferências do perfil</h2><p>Escolha como ler e navegar pelo portal neste dispositivo.</p></div></header>
    <div className="gt-pref-body">
      {guild?.character && <div className="gt-account"><CircleUserRound /><div><strong>{guild.character.name}</strong><span>Patente {guild.character.rank}</span></div><a className="gt-text-link" href="#registros/personagens">Ver personagens</a></div>}
      <fieldset className="gt-choices"><legend>Tema do portal</legend>
        {themes.map(({ id, label, Icon }) => <label key={id} className={prefs.theme === id ? "is-active" : ""}>
          <input type="radio" name="guild-theme" checked={prefs.theme === id} onChange={() => update({ ...prefs, theme: id })} />
          <Icon aria-hidden="true" />{label}
        </label>)}
      </fieldset>
      <label className="gt-check"><input type="checkbox" checked={prefs.largeType} onChange={e => update({ ...prefs, largeType: e.target.checked })} /><span>Ampliar o tamanho do texto</span></label>
      <p className="gt-feedback" role="status">{status}</p>
    </div>
  </section>;
}

function AccountGate({ guild, children }: { guild: GuildState | null; children: React.ReactNode }) {
  const href = useSignInUrl();
  if (!guild) return <p className="gt-state" role="status">Aguardando o registro da guilda.</p>;
  if (guild.signedIn) return <>{children}</>;
  return <div className="gt-gate"><LockKeyhole aria-hidden="true" /><div><p>Entre para acessar seus registros pessoais.</p>
    <a className="gt-button" target="_top" href={href}>Entrar com ChatGPT</a></div></div>;
}

function MissionAlerts({ guild }: { guild: GuildState | null }) {
  const joined = (guild?.missions ?? missions).filter(mission => mission.myStatus || guild?.joined.includes(mission.id));
  return <section className="gt-panel">
    <header className="gt-heading"><Bell /><div><h2>Notificações</h2><p>Acompanhe as candidaturas e presenças dos seus aventureiros.</p></div></header>
    <AccountGate guild={guild}>{joined.length ? <ul className="gt-alerts">
      {joined.map(mission => {
        const registered = guild?.characters?.find(character => character.id === guild.registrations?.[mission.id]);
        return <li key={mission.id}><Check aria-hidden="true" /><div><small>{mission.myStatus === "attended" ? "Presença confirmada" : mission.myStatus === "selected" ? "Selecionado pelo mestre" : mission.myStatus === "absent" ? "Ausência registrada" : mission.myStatus === "notSelected" ? "Fora do grupo confirmado" : "Candidatura registrada"}</small><a href={"#missao/" + mission.id}>{mission.title}</a>
        <p>{registered ? registered.name + " · " : ""}Patente {mission.rank} · {mission.location}</p></div></li>; })}
    </ul> : <div className="gt-empty"><p>Você ainda não tem candidaturas no mural.</p><a className="gt-text-link" href="#mural">Consultar o mural</a></div>}</AccountGate>
  </section>;
}

type Kind = "regra" | "criacao" | "bug" | "sugestao";
type Note = { id: string; title: string; body: string; version?: number; date: string };
type Editor = { id: string; title: string; body: string; version: number };
const categories = {
  regra: { heading: "Regras de mesa", intro: "Guarde as combinações e decisões que você quer consultar ao mestrar.", list: "Meus rascunhos", action: "Escrever regra", empty: "Você ainda não guardou regras de mesa.", titleHint: "Ex. Descansos na minha mesa", field: "Texto da regra", Icon: BookMarked },
  criacao: { heading: "Criações de mestre", intro: "Prepare encontros, personagens e ideias de aventura no seu caderno pessoal.", list: "Meus rascunhos", action: "Criar rascunho", empty: "Seu caderno ainda não tem criações.", titleHint: "Ex. A vigia da ponte", field: "Notas da criação", Icon: Feather },
  bug: { heading: "Relatar um problema", intro: "Conte o que aconteceu, em qual tela e o que você esperava ver.", list: "Meus relatos", action: "Escrever relato", empty: "Você ainda não enviou relatos de problema.", titleHint: "Ex. O mural não abriu no celular", field: "Descrição do problema", Icon: Bug },
  sugestao: { heading: "Enviar sugestão", intro: "Descreva sua ideia para o portal e como ela ajudaria quem joga ou mestra.", list: "Minhas sugestões", action: "Escrever sugestão", empty: "Você ainda não enviou sugestões.", titleHint: "Ex. Filtro por tipo de aventura", field: "Sua ideia", Icon: Lightbulb },
} as const;

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Manaus" });

function Records({ kind }: { kind: Kind }) {
  const draft = kind === "regra" || kind === "criacao";
  const category = categories[kind];
  const [items, setItems] = useState<Note[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    fetch("/api/tools?kind=" + kind, { cache: "no-store", signal })
      .then(async response => {
        const result = await response.json() as { items?: Note[]; error?: string };
        if (!response.ok || !Array.isArray(result.items)) throw new Error(result.error || "Falha ao consultar o caderno.");
        if (!signal.aborted) { setItems(result.items); setLoadError(""); }
      })
      .catch(cause => {
        if (!signal.aborted) setLoadError(cause instanceof Error ? cause.message : "Falha ao consultar os registros.");
      });
    return () => controller.abort();
  }, [kind, generation]);
  function edit(item?: Note) {
    setError(""); setFeedback("");
    setEditor(item
      ? { id: item.id, title: item.title, body: item.body, version: item.version ?? 0 }
      : { id: crypto.randomUUID(), title: "", body: "", version: 0 });
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editor || lock.current) return;
    lock.current = true;
    setBusy(true); setError(""); setFeedback("");
    try {
      const response = await fetch("/api/tools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...editor, kind }) });
      const result = await response.json().catch(() => null) as { item?: Note; error?: string } | null;
      if (!response.ok || !result?.item?.id) throw new Error(result?.error || "Não foi possível confirmar o registro.");
      const item = result.item as Note;
      setItems(current => [item, ...(current ?? []).filter(old => old.id !== item.id)]);
      setEditor(null);
      setFeedback(draft ? "Rascunho guardado." : "Envio registrado. Você pode consultar o texto abaixo.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar. Tente novamente.");
    } finally {
      lock.current = false; setBusy(false);
    }
  }
  return <div className="gt-records">
    <div className="gt-list-head"><h3>{category.list}</h3>
      {!editor && <button className="gt-button" type="button" onClick={() => edit()}><Plus />{category.action}</button>}
    </div>
    {editor && <form className="gt-form" onSubmit={save}>
      <label>Título<input autoFocus type="text" required maxLength={100} value={editor.title} placeholder={category.titleHint} onChange={e => setEditor({ ...editor, title: e.target.value })} /></label>
      <label>{category.field}<textarea required maxLength={6000} rows={7} value={editor.body} onChange={e => setEditor({ ...editor, body: e.target.value })} /></label>
      <div className="gt-form-actions"><button className="gt-button" type="submit" disabled={busy || !editor.title.trim() || !editor.body.trim()}>{busy ? "Guardando…" : draft ? "Guardar rascunho" : "Enviar"}</button>
        <button className="gt-link-button" type="button" disabled={busy} onClick={() => { setEditor(null); setError(""); }}>Cancelar</button></div>
      {error && <p role="alert" className="gt-error">{error}</p>}
    </form>}
    {feedback && <p className="gt-feedback" role="status">{feedback}</p>}
    {loadError && <div className="gt-error" role="alert"><p>{loadError}</p><button type="button" className="gt-link-button" onClick={() => { setLoadError(""); setGeneration(current => current + 1); }}>Tentar novamente</button></div>}
    {items === null && !loadError && <p className="gt-state" role="status">Consultando registros…</p>}
    {items?.length === 0 && !editor && <p className="gt-state">{category.empty}</p>}
    <ul className="gt-notes">{items?.map(item => <li key={item.id}>
      <details><summary><ScrollText aria-hidden="true" /><strong>{item.title}</strong><time dateTime={item.date}>{dateFormat.format(new Date(item.date))}</time></summary>
        <p>{item.body}</p>
        {draft && <button className="gt-link-button" type="button" disabled={Boolean(editor)} onClick={() => edit(item)}><FilePenLine />Editar rascunho</button>}
      </details>
    </li>)}</ul>
  </div>;
}

function Notebook({ kind, guild }: { kind: Kind; guild: GuildState | null }) {
  const category = categories[kind];
  const isDraft = kind === "regra" || kind === "criacao";
  return <section className="gt-panel">
    <header className="gt-heading"><category.Icon aria-hidden="true" /><div><h2>{category.heading}</h2><p>{category.intro}</p></div></header>
    <div className="gt-privacy"><LockKeyhole aria-hidden="true" />{isDraft ? "Caderno privado da sua conta" : "Envios privados para a administração"}</div>
    <AccountGate guild={guild}><Records kind={kind} key={kind} /></AccountGate>
  </section>;
}

type ToolProps = { area: "mestres" | "configuracoes"; section: string; guild: GuildState | null };
export function GuildTools({ area, section, guild }: ToolProps) {
  if (area === "mestres") {
    return <Notebook key={section} kind={section.includes("cria") ? "criacao" : "regra"} guild={guild} />;
  }
  if (section.includes("notifica")) return <MissionAlerts guild={guild} />;
  if (section.includes("bug") || section === "suporte" || section === "problemas") return <Notebook key="bug" kind="bug" guild={guild} />;
  if (section.includes("sugest")) return <Notebook key="sugestao" kind="sugestao" guild={guild} />;
  return <ProfilePreferences guild={guild} />;
}
