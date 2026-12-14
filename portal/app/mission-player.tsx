"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Award, Badge, CalendarDays, Check, ChevronDown, ClipboardList, Feather, Flag, MapPin, ScrollText, Shield, Tag, UsersRound } from "lucide-react";
import type { MissionDetail } from "./api/missions/types";
import type { GuildState, Mission } from "./portal-data";
import "./mission-player.css";

export const stageLabels = { open: "Candidaturas abertas", selected: "Grupo definido", closed: "Encerrada" } as const;
export const personalStatus = {
  applied: "Candidatura recebida",
  selected: "Selecionado para o grupo",
  notSelected: "Fora do grupo selecionado",
  attended: "Presença registrada",
  absent: "Ausência registrada",
} as const;

export function announcedParty(mission: Mission) {
  const max = mission.capacity;
  if (!mission.minPlayers || !mission.source || mission.source === "demo") return "Até " + max + (max === 1 ? " jogador" : " jogadores");
  return (max === mission.minPlayers ? String(max) : mission.minPlayers + " a " + max) + (max === 1 ? " jogador" : " jogadores");
}

const originalDemoTags = new Set(["Investigação", "Caçada", "Incursão"]);
export function missionType(mission: Mission) {
  if ((!mission.source || mission.source === "demo") && originalDemoTags.has(mission.kind)) return "";
  return mission.kind;
}

export function missionTags(mission: Mission) {
  if ((!mission.source || mission.source === "demo") && originalDemoTags.has(mission.kind)) {
    return [...new Set([mission.kind, ...(mission.tags ?? [])])];
  }
  return mission.tags ?? [];
}

export function MissionPage({ mission, children }: { mission: Mission; children?: ReactNode }) {
  const demo = !mission.source || mission.source === "demo";
  const tagged = missionTags(mission);
  const note = mission.signedNote || mission.brief;
  const narrative = mission.brief && mission.brief !== note ? mission.brief : "";
  const when = mission.when?.trim() || "A combinar";
  return <>
    <div className="gd-cover" style={{ backgroundImage: "url(" + JSON.stringify(mission.art) + ")" }}>
      <div className="gd-cover-text"><span className="gd-kicker"><Shield size={15} />Patente {mission.rank}</span>
        <h2 id="guild-dialog-title" tabIndex={-1}>{mission.title}</h2>
      </div>
    </div>
    <div className="gd-content mp-content">
      <div className="mp-ribbon"><span><Flag />{stageLabels[mission.status ?? "open"]}</span>{demo && <span>Demonstração</span>}</div>
      {mission.signedNote || mission.source === "archive" ? <blockquote className="mp-note">
        <p>{note}</p><footer><Feather size={15} />{mission.source === "archive" ? "Nota do contratante" : "Nota assinada"}{mission.patron && <> · <cite>{mission.patron}</cite></>}</footer>
      </blockquote> : <p className="gd-mission-brief">{note}</p>}
      {narrative && <p className="gd-mission-brief">{narrative}</p>}
      <dl className="gd-facts mp-facts">
        <div><ScrollText /><dt>Tipo de missão</dt><dd>{missionType(mission) || "Não informado"}</dd></div>
        <div><Shield /><dt>Patente</dt><dd>{mission.rank}{mission.level && " · Níveis " + mission.level}</dd></div>
        <div><Badge /><dt>Broche</dt><dd>{mission.brooch || "Não informado"}</dd></div>
        <div><UsersRound /><dt>Grupo anunciado</dt><dd>{announcedParty(mission)}</dd></div>
        <div><MapPin /><dt>Local</dt><dd>{mission.location || "A informar"}</dd></div>
        <div><CalendarDays /><dt>Quando</dt><dd>{when}</dd></div>
        <div><Feather /><dt>Contratante</dt><dd>{mission.patron || "Não informado"}</dd></div>
        <div><ClipboardList /><dt>Mestre</dt><dd>{mission.master || "Não informado"}</dd></div>
      </dl>
      {tagged.length > 0 && <div className="mp-tags" aria-label="Temas da missão"><Tag size={16}/><span>Temas</span>{tagged.map(tag => <span key={tag} className="mp-tag">{tag}</span>)}</div>}
      {children}
    </div>
  </>;
}

function errorText(value: unknown, fallback: string) {
  return value && typeof value === "object" && "error" in value && typeof value.error === "string" ? value.error : fallback;
}

async function requestDetail(url: string, options: RequestInit): Promise<MissionDetail> {
  const response = await fetch(url, { ...options, cache: "no-store" });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || typeof result !== "object" || !("mission" in result) || !("candidates" in result) || !Array.isArray(result.candidates)) {
    throw new Error(errorText(result, "Não foi possível consultar a convocação. Tente novamente."));
  }
  return result as MissionDetail;
}

function chooseDefault(guild: GuildState | null, rank: Mission["rank"], selected: string) {
  const eligible = guild?.characters.filter(character => character.rank === rank) ?? [];
  return eligible.find(character => character.id === selected)?.id
    ?? eligible.find(character => character.id === guild?.character?.id)?.id
    ?? eligible[0]?.id ?? "";
}

type ApplyProps = {
  mission: Mission; guild: GuildState | null; onProfile: () => void; signIn: ReactNode;
  refresh: () => Promise<void>;
};

export function CandidateForm({ mission, guild, busy, onProfile, apply }: Omit<ApplyProps, "signIn" | "refresh"> & {
  busy: boolean; apply: (id: string) => void;
}) {
  const [choice, setChoice] = useState("");
  const eligible = guild?.characters.filter(c => c.rank === mission.rank) ?? [];
  const characterId = chooseDefault(guild, mission.rank, choice);
  if (!eligible.length) return <div className="mp-apply">
    <p>Para se candidatar, use uma ficha de patente {mission.rank}.</p>
    {guild?.characters.length ? <a href="#registros/personagens" className="gd-button gd-quiet">Ver minhas fichas</a> :
      <button type="button" className="gd-button gd-primary" onClick={onProfile}>Registrar personagem</button>}
  </div>;
  return <form className="gd-form mp-apply" onSubmit={event => { event.preventDefault(); if (characterId) apply(characterId); }}>
    <label htmlFor="mp-character">Personagem para a candidatura</label>
    <div className="gd-select"><select id="mp-character" disabled={busy} value={characterId} onChange={e => setChoice(e.target.value)}>
      {eligible.map(c => <option key={c.id} value={c.id}>{c.name} · {c.rank}</option>)}
    </select><ChevronDown className="gd-icon"/></div>
    <button className="gd-button gd-primary" disabled={busy || !characterId}><Feather size={16}/>{busy ? "Registrando…" : "Enviar candidatura"}</button>
  </form>;
}

export function LivePlayerMission({ mission, guild, onProfile, signIn, refresh }: ApplyProps) {
  const [detail, setDetail] = useState<MissionDetail | null>(null);
  const [loadError, setLoadError] = useState("");
  const [writeError, setWriteError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const serial = useRef(0);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const seq = ++serial.current;
    requestDetail("/api/missions?id=" + encodeURIComponent(mission.id), { signal })
      .then(result => {
        if (!signal.aborted && seq === serial.current) { setDetail(result); setLoadError(""); }
      })
      .catch(cause => {
        if (!signal.aborted && seq === serial.current) setLoadError(cause instanceof Error ? cause.message : "Erro ao consultar a missão.");
      });
    return () => controller.abort();
  }, [mission.id, reload, mission.status, mission.myStatus, mission.applicantCount, mission.selectedCount]);

  async function submit(action: "apply" | "leave", characterId?: string) {
    if (lock.current) return;
    lock.current = true; ++serial.current;
    setBusy(true); setWriteError(""); setNotice("");
    try {
      const result = await requestDetail("/api/missions", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, missionId: mission.id, ...(characterId ? { characterId } : {}) }) });
      ++serial.current; setDetail(result); setLoadError("");
      setNotice(action === "apply" ? "Candidatura registrada." : "Candidatura retirada.");
    } catch (cause) {
      setWriteError(cause instanceof Error ? cause.message : "Não foi possível atualizar sua candidatura.");
      setReload(current => current + 1);
    } finally {
      await refresh().catch(() => {});
      setBusy(false); lock.current = false;
    }
  }

  const entry = detail?.mission;
  const stage = entry?.stage ?? mission.status ?? "open";
  const shown: Mission = entry ? { ...mission, status: stage, when: entry.schedule, brooch: entry.brooch,
    minPlayers: entry.minimum, master: entry.masterName, signedNote: entry.signedNote, tags: entry.tags } : mission;
  const selected = detail?.candidates.filter(candidate => candidate.selected) ?? [];
  const mine = detail?.myApplication;
  const myStatus = entry?.myStatus;
  const tally = entry?.applicantCount ?? mission.applicantCount;
  return <MissionPage mission={shown}>
    {loadError && <div role="alert" className="gd-error"><p>{loadError}</p><button className="gd-button gd-quiet" onClick={() => { setLoadError(""); setReload(current=>current+1); }}>Consultar novamente</button></div>}
    {!detail && !loadError && <p className="gd-muted" role="status">Consultando as candidaturas…</p>}
    {detail && <section className="mp-stage" aria-label="Candidaturas e grupo">
      {stage === "open" && <><h3>Candidaturas{typeof tally === "number" ? " (" + tally + ")" : ""}</h3>
        <p>O mestre escolhe o grupo depois das inscrições. Você pode se candidatar enquanto a convocação estiver aberta.</p></>}
      {mine && <div className="mp-personal"><Check size={17}/><span><strong>{mine.name}</strong> · {myStatus ? personalStatus[myStatus] : "Candidatura registrada"}</span></div>}
      {stage === "open" && (mine
        ? <button className="gd-button gd-quiet" disabled={busy} onClick={() => void submit("leave")}>{busy ? "Retirando…" : "Retirar candidatura"}</button>
        : !guild ? <p className="gd-muted">Consultando seu registro da guilda…</p>
        : guild.signedIn ? <CandidateForm mission={shown} guild={guild} busy={busy} onProfile={onProfile} apply={id => void submit("apply", id)}/>
        : signIn)}
      {stage !== "open" && <><h3>{stage === "closed" ? "Relatório de encerramento" : "Grupo selecionado"}</h3>
        {selected.length > 0 ? <ul className="mp-roster">{selected.map(c => <li key={c.id}><span>{c.name}</span><small>{stage === "selected" ? c.rank : c.attended ? "Presente" : "Ausente"}</small></li>)}</ul> : <p>Nenhum participante consta no grupo selecionado.</p>}
        {stage === "closed" && typeof entry?.rewardPO === "number" && <p className="mp-award"><Award size={16}/>{entry.rewardPO.toLocaleString("pt-BR")} PO por participante presente</p>}
        {stage === "closed" && entry?.closeNote && <p className="mp-report">{entry.closeNote}</p>}
      </>}
      {writeError && <p role="alert" className="gd-error">{writeError}</p>}
      {notice && <p role="status" className="gd-notice">{notice}</p>}
    </section>}
  </MissionPage>;
}
