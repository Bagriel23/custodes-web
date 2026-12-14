"use client";

import { useEffect, useRef, useState } from "react";
import { useSignInUrl } from "../hooks/use-sign-in-url";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import type { GuildAction, GuildState, Mission, Rank } from "./portal-data";
import "./dialogs.css";
import { ArchivedMissionReport } from "./archived-mission";
import { CandidateForm, LivePlayerMission, MissionPage, personalStatus } from "./mission-player";

export type DialogState =
  | null
  | { type: "mission"; id: string }
  | { type: "profile"; returnTo?: string }
  | { type: "codex"; section?: string };

type DialogProps = {
  view: DialogState;
  setView: (view: DialogState) => void;
  missions: Mission[];
  guild: GuildState | null;
  refresh: () => Promise<void>;
  error: string;
  catalogError?: string;
};

const patentes: { rank: Rank; levels: string; rarity: string }[] = [
  { rank: "Ferro", levels: "1–5", rarity: "Comum" },
  { rank: "Bronze", levels: "5–9", rarity: "Incomum" },
  { rank: "Prata", levels: "9–13", rarity: "Raro" },
  { rank: "Ouro", levels: "13–17", rarity: "Muito raro" },
  { rank: "Platina", levels: "17–20", rarity: "Lendário" }
];

const marks = {
  close: <path d="m6 6 12 12M18 6 6 18" />,
  shield: <path d="m12 3 8 3v6c0 4.5-4.6 7.9-8 10-3.4-2.1-8-5.5-8-10V6zM12 7v10" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18" /></>,
  map: <><path d="M20 10c0 5.5-8 11.5-8 11.5S4 15.5 4 10a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="2.7" /></>,
  group: <><circle cx="10" cy="8" r="3" /><path d="M3 20v-1c0-3 3-5 7-5s7 2 7 5v1M16 5c4 0 5 5 1 6m2 3q3 1 3 5" /></>,
  book: <><path d="M3 5c3-1 6-.7 9 1.5C15 4.3 18 4 21 5v14c-3-1-6-.7-9 1.5C9 18.3 6 18 3 19ZM12 6.5v14" /></>,
  quill: <><path d="M19 3c-7 0-12 5-12 12l2 1c7 0 11-6 11-13ZM4 21l11-12M8 13h4" /></>,
  check: <path d="m5 12 4 4L20 5" />,
  person: <><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7"/></>,
  chevron: <path d="m7 10 5 5 5-5"/>
};
function Mark({ name }: { name: keyof typeof marks }) {
  return <svg className="gd-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{marks[name]}</svg>;
}

function DialogSurface({ children, close, type }: { children: ReactNode; close: () => void; type: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.scrollTop = 0;
    dialog.querySelector<HTMLElement>("#guild-dialog-title")?.focus({ preventScroll: true });
  }, [type]);

  return (
    <dialog ref={ref} className="gd-dialog" aria-labelledby="guild-dialog-title"
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === event.currentTarget) {
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
      } }}>
      <div className="gd-panel">
        <button className="gd-close" type="button" onClick={close} aria-label="Fechar janela"><Mark name="close"/></button>
        {children}
      </div>
    </dialog>
  );
}

export function SignInLink() {
  const href = useSignInUrl();
  return <a className="gd-button gd-primary" href={href} target="_top"><Mark name="person"/>Entrar com ChatGPT</a>;
}

function RegistryStatus({ error, retry }: { error: string; retry: () => Promise<void> }) {
  if (!error) return <p className="gd-muted" role="status">Consultando o registro da guilda…</p>;
  return <div role="alert"><p className="gd-error">{error}</p><button type="button" className="gd-button gd-quiet" onClick={() => { void retry().catch(() => {}); }}>Tentar novamente</button></div>;
}

function isGuildSnapshot(value: unknown): value is GuildState {
  return value !== null && typeof value === "object" &&
    "signedIn" in value && typeof value.signedIn === "boolean" &&
    "joined" in value && Array.isArray(value.joined) && "character" in value &&
    "counts" in value && typeof value.counts === "object" && value.counts !== null;
}

export function useGuildMutation(guild: GuildState | null, refresh: () => Promise<void>) {
  const [latest, setLatest] = useState<{ base: GuildState | null; result: GuildState } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function mutate(action: GuildAction) {
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/guild", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) });
      const result = await response.json().catch(() => null);
      if (!response.ok || !isGuildSnapshot(result)) {
        const message = result && typeof result === "object" && "error" in result && typeof result.error === "string" ? result.error : "Não foi possível atualizar o registro. Tente novamente.";
        throw new Error(message);
      }
      setLatest({ base: guild, result });
      await refresh().catch(() => {});
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao atualizar o registro.");
      await refresh().catch(() => {});
      return null;
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return { state: latest?.base === guild ? latest.result : guild, error, busy, mutate };
}

function Title({ children }: { children: ReactNode }) {
  return <h2 id="guild-dialog-title" tabIndex={-1}>{children}</h2>;
}

function DemoMissionDialog({ mission, guild, refresh, error, setView }: Omit<DialogProps, "missions" | "view"> & { mission: Mission }) {
  const { state, busy, error: writeError, mutate } = useGuildMutation(guild, refresh);
  const [notice, setNotice] = useState("");
  const joined = state?.joined.includes(mission.id) ?? false;
  const registered = state?.characters.find(c => c.id === state.registrations[mission.id]);
  async function changeSignup(action: "join" | "leave", characterId?: string) {
    setNotice("");
    const next = await mutate({ action, mission: mission.id, characterId });
    if (next) setNotice(next.joined.includes(mission.id) ? "Candidatura registrada na demonstração." : "Candidatura retirada.");
  }
  return <MissionPage mission={mission}>
    <section className="mp-stage"><h3>Candidaturas{state ? " (" + (state.counts[mission.id] ?? 0) + ")" : ""}</h3>
      <p>Esta convocação permite testar a inscrição de personagens no mural.</p>
      {!state ? <RegistryStatus error={error} retry={refresh}/> :
        !state.signedIn ? <SignInLink/> :
        joined ? <><p className="mp-personal"><Mark name="check"/>{registered?.name ?? "Seu personagem"} · Candidatura registrada</p>
          <button type="button" className="gd-button gd-quiet" disabled={busy} onClick={() => void changeSignup("leave", registered?.id)}>{busy ? "Retirando…" : "Retirar candidatura"}</button></> :
        <CandidateForm mission={mission} guild={state} busy={busy} onProfile={() => setView({type:"profile",returnTo:mission.id})} apply={id => void changeSignup("join", id)}/>}
      {writeError && <p role="alert" className="gd-error">{writeError}</p>}
      {notice && <p role="status" className="gd-notice">{notice}</p>}
    </section>
  </MissionPage>;
}

function ProfileDialog({ guild, refresh, error, setView, missions, returnTo }: Omit<DialogProps, "view"> & { returnTo?: string }) {
  const { state, busy, error: writeError, mutate } = useGuildMutation(guild, refresh);
  const destination = missions.find(m => m.id === returnTo);
  const character = state?.character;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(character?.name || "");
  const [rank, setRank] = useState<Rank>(character?.rank ?? destination?.rank ?? "Ferro");
  const [notice, setNotice] = useState("");
  const registrations = missions.filter(m => character && (
    m.source === "live" ? m.myCharacterId === character.id && Boolean(m.myStatus) : state?.registrations[m.id] === character.id
  ));
  const rankLocked = registrations.some(m => m.source !== "live" || !m.status || m.status === "open" || m.status === "selected");
  const editProfile = () => {
    setName(character?.name ?? "");
    setRank(character?.rank ?? "Ferro");
    setNotice("");
    setEditing(true);
  };
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) { setNotice("Preencha o nome do aventureiro."); return; }
    setNotice("");
    const next = await mutate({ action: "profile", name: name.trim(), rank, characterId: character?.id });
    if (next) {
      if (destination) { setView({ type: "mission", id: destination.id }); return; }
      setEditing(false);
      setNotice("Registro do aventureiro salvo.");
    }
  }
  return <div className="gd-content gd-no-cover">
    <span className="gd-kicker"><Mark name="shield"/>Registro da Custodes</span>
    <Title>{editing ? "Editar aventureiro" : "Meu aventureiro"}</Title>
    {!state ? <RegistryStatus error={error} retry={refresh}/> :
      !state.signedIn ? <><p className="gd-intro">Entre para registrar seu personagem e acompanhar as convocações em que ele está inscrito.</p><SignInLink/></> :
      !character || editing ? <form onSubmit={save} className="gd-form">
        <p className="gd-intro">{editing ? "Atualize os dados que aparecem nas suas inscrições." : "Registre o nome e a patente do personagem que vai levar para a mesa."}</p>
        <label htmlFor="gd-character">Nome do aventureiro</label>
        <input id="gd-character" required maxLength={60} value={name} onChange={e => setName(e.target.value)} placeholder="Nome do personagem" autoComplete="off"/>
        <label htmlFor="gd-rank">Patente</label>
        <div className="gd-select"><select id="gd-rank" value={rank} disabled={rankLocked} onChange={e => setRank(e.target.value as Rank)}>{patentes.map(p => <option value={p.rank} key={p.rank}>{p.rank}</option>)}</select><Mark name="chevron"/></div>
        {rankLocked && <small>Uma candidatura ativa mantém a patente desta ficha.</small>}
        <div className="gd-form-actions"><button type="submit" disabled={busy} className="gd-button gd-primary"><Mark name="quill"/>{busy ? "Salvando…" : editing ? "Salvar alterações" : "Registrar aventureiro"}</button>
        {editing && <button type="button" className="gd-button gd-quiet" disabled={busy} onClick={() => setEditing(false)}>Voltar</button>}</div>
      </form> : <>
        <div className="gd-character"><span className="gd-character-seal"><Mark name="shield"/></span><div><small>Patente {character.rank}</small><h3>{character.name}</h3></div><button className="gd-button gd-quiet gd-edit" onClick={editProfile}>Editar</button></div>
        {state.characters.length > 1 && <div className="gd-form"><label htmlFor="gd-active-character">Personagem ativo</label><div className="gd-select"><select id="gd-active-character" disabled={busy} value={character.id} onChange={event => {
          void mutate({ action: "characterSwitch", id: event.target.value });
        }}>{state.characters.map(c => <option value={c.id} key={c.id}>{c.name} · {c.rank}</option>)}</select><Mark name="chevron"/></div></div>}
        <h3 className="gd-subtitle">Inscrições de {character.name}</h3>
        {registrations.length ? <ul className="gd-registrations">{registrations.map(m => <li key={m.id}><button onClick={() => setView({ type:"mission", id:m.id })}><img src={m.art} alt=""/><span><strong>{m.title}</strong><small>Patente {m.rank} · {m.myStatus ? personalStatus[m.myStatus] : "Candidatura registrada"}</small></span></button></li>)}</ul> :
          <p className="gd-intro">Seu personagem ainda está livre. Abra uma convocação de patente {character.rank} no mural para se inscrever.</p>}
        {destination && <button className="gd-button gd-quiet" onClick={() => setView({ type: "mission", id: destination.id })}>Voltar à convocação</button>}
      </>}
    {writeError && <p className="gd-error" role="alert">{writeError}</p>}
    <p role="status" className="gd-notice">{notice}</p>
  </div>;
}

const sections = [
  { id: "patentes", name: "Patentes" },
  { id: "desate", name: "O Desate" },
  { id: "conteudo", name: "Conteúdo liberado" },
];
function CodexDialog({ section }: { section?: string }) {
  const [active, setActive] = useState(() => sections.find(s => s.id === section)?.id ?? "patentes");
  function tabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const length = sections.length;
    const destinations: Record<string,number> = { ArrowLeft: (index + length - 1) % length, ArrowRight: (index + 1) % length, Home: 0, End: length - 1 };
    if (!(event.key in destinations)) return;
    event.preventDefault();
    const next = sections[destinations[event.key]].id;
    setActive(next);
    document.getElementById("gd-tab-" + next)?.focus();
  }
  return <div className="gd-content gd-no-cover">
    <span className="gd-kicker"><Mark name="book"/>Arquivo da Custodes</span><Title>Códice da guilda</Title>
    <div className="gd-tabs" role="tablist" aria-label="Seções do códice">{sections.map((s,i) => <button key={s.id} role="tab" id={"gd-tab-" + s.id} aria-selected={active === s.id} tabIndex={active === s.id ? 0 : -1} aria-controls={"gd-panel-" + s.id} onKeyDown={e => tabKey(e,i)} onClick={() => setActive(s.id)}>{s.name}</button>)}</div>
    {sections.map(s => <div key={s.id} id={"gd-panel-" + s.id} className="gd-codex-body" role="tabpanel" aria-labelledby={"gd-tab-" + s.id} tabIndex={0} hidden={active !== s.id}>
      {s.id === "patentes" ? <><p>Cada patente reúne uma faixa de níveis e dá acesso a uma raridade de item na guilda.</p>
        <table className="gd-table"><thead><tr><th>Patente</th><th>Níveis</th><th>Raridade</th></tr></thead><tbody>{patentes.map(p => <tr key={p.rank}><th scope="row"><i className={"gd-gem gd-gem-" + p.rank.toLowerCase()}/>{p.rank}</th><td>{p.levels}</td><td>{p.rarity}</td></tr>)}</tbody></table></> :
       s.id === "desate" ? <><h3>O castelo invertido</h3><p>O primeiro ponto de disrupção trouxe um castelo de cabeça para baixo. No Códice, onde deveria estar o registro do acontecimento, restaram páginas apagadas.</p><h3>A convocação de Magius</h3><p>Depois do ataque de Diane à guilda, Magius localizou Elarion e Derek no castelo. A missão dos Pratas, <em>A Última Costura</em>, começa aos pés da escadaria das cicatrizes.</p></> :
       <><h3>Illrigger Revised</h3><p>No Bastião do Inferno, cada Illrigger aprende a manejar uma lâmina e a firmar os contratos que o ligam a um patrono. A passagem da Custodes pelo Bastião liberou a versão revisada da classe para o servidor.</p><h3>Gunslinger</h3><p>A classe Gunslinger, de <em>Valda’s Spire of Secrets</em>, está entre as opções de personagem liberadas na Custodes.</p></>}
    </div>)}
  </div>;
}

export function GuildDialogs(props: DialogProps) {
  const { view, setView, missions, guild } = props;
  if (!view) return null;
  const mission = view.type === "mission" ? missions.find(m => m.id === view.id) : undefined;
  const key = view.type === "mission" ? view.id : view.type;
  return <DialogSurface type={key} close={() => setView(null)}>
    {view.type === "mission" && (mission?.source === "archive"
      ? <MissionPage mission={mission}>{mission.id === "uma-pequena-pendencia" && <ArchivedMissionReport/>}</MissionPage>
      : mission?.source === "live"
      ? <LivePlayerMission key={key} mission={mission} guild={guild} refresh={props.refresh} signIn={<SignInLink/>} onProfile={() => setView({type:"profile", returnTo:mission.id})}/>
      : mission ? <DemoMissionDialog key={key} {...props} mission={mission}/>
      : <div className="gd-content gd-no-cover"><Title>{!guild?.missions ? "Consultando convocação" : "Missão não encontrada"}</Title>
          {!guild?.missions && <RegistryStatus error={props.catalogError || props.error} retry={props.refresh}/>}
        </div>)}
    {view.type === "profile" && <ProfileDialog {...props} returnTo={view.returnTo}/>}
    {view.type === "codex" && <CodexDialog key={view.section} section={view.section}/>}
  </DialogSurface>;
}
