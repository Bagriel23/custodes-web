"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { BadgeCheck, BookOpen, CalendarDays, Check, ClipboardCheck, Coins, Dices, Feather, LockKeyhole, Plus, RefreshCw, ScrollText, UsersRound } from "lucide-react";
import type { GuildState } from "./portal-data";
import { ranks } from "../lib/guild-data";
import type { Rank } from "../lib/guild-data";
import type { Candidate, MissionDetail as Detail, MissionList as Directory } from "./api/missions/types";
import { drawCandidates } from "./master-missions-draw";
import "./master-missions.css";

type ActionArguments = Record<string, unknown>;
type Mutate = (input: ActionArguments) => Promise<boolean>;
const labels = { open: "Inscrições abertas", selected: "Grupo convocado", closed: "Encerrada" } as const;
const po = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 8 }) + " PO";
const signinPath = "/signin-with-chatgpt?return_to=" + encodeURIComponent("/#mestres/missoes");

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const value: unknown = await response.json().catch(() => null);
  if (!response.ok || !value) {
    const message = value && typeof value === "object" && "error" in value && typeof value.error === "string" ? value.error : "Não foi possível consultar o livro de missões. Tente novamente.";
    throw Object.assign(new Error(message), { status: response.status });
  }
  return value as T;
}

function Message({ children, error }: { children: ReactNode; error?: boolean }) {
  return <p className={"mm-message" + (error ? " mm-error" : "")} role={error ? "alert" : "status"}>{children}</p>;
}

function Field({ label, children, note, wide = false }: { label: string; children: ReactNode; note?: string; wide?: boolean }) {
  return <label className={"mm-field" + (wide ? " mm-wide" : "")}><span>{label}</span>{children}{note && <small>{note}</small>}</label>;
}

function Creator({ name, save, busy, cancel }: { name: string; save: Mutate; busy: boolean; cancel: () => void }) {
  const creationId = useRef<string | null>(null);
  const [problem, setProblem] = useState("");
  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const str = (key: string) => String(fields.get(key) ?? "").trim();
    const minimum = Number(str("minimum"));
    const capacity = Number(str("capacity"));
    if (!Number.isSafeInteger(minimum) || !Number.isSafeInteger(capacity) || minimum < 1 || capacity < minimum) {
      setProblem("O máximo anunciado deve ser igual ou maior que o mínimo de jogadores."); return;
    }
    if (!str("title") || !str("summary")) { setProblem("Preencha o título e o resumo da missão."); return; }
    const tags=str("tags").split(",").map(x=>x.trim()).filter(Boolean);
    if(tags.length>12||tags.some(t=>t.length>80)){setProblem("Informe até 12 estilos, com até 80 caracteres cada.");return;}
    setProblem("");
    creationId.current ??= crypto.randomUUID();
    await save({
      action: "create", id: creationId.current, title: str("title"), kind: str("kind"), rank: str("rank") as Rank,
      brooch: str("brooch"), minimum, capacity, schedule: str("schedule"), masterName: str("masterName"),
      location: str("location"), patron: str("patron"), signedNote: str("signedNote"), summary: str("summary"),
      brief: str("brief"), tags,
    });
  }
  return <section className="mm-panel mm-creator">
    <div className="mm-section-head"><div><span className="mm-kicker"><Feather size={14}/> Quadro da Custodes</span><h3>Nova convocação</h3></div><button type="button" className="mm-button" disabled={busy} onClick={cancel}>Voltar</button></div>
    <form onSubmit={publish}>
      <fieldset disabled={busy} className="mm-form-grid">
        <Field label="Título da missão" wide><input maxLength={160} name="title" required placeholder="Como a missão aparece no mural"/></Field>
        <Field label="Tipo de missão"><input maxLength={160} name="kind" placeholder="Ex. Exploração"/></Field>
        <Field label="Patente"><select name="rank">{ranks.map(r=><option key={r}>{r}</option>)}</select></Field>
        <Field label="Broche"><input maxLength={160} name="brooch" placeholder="Ex. Generalista"/></Field>
        <Field label="Estilos de jogo (opcional)" note="Separe os estilos por vírgula."><input name="tags" placeholder="Ex. Investigação, combate"/></Field>
        <div className="mm-inline mm-wide">
          <Field label="Mínimo de jogadores"><input name="minimum" defaultValue="1" type="number" inputMode="numeric" min="1" step="1" required/></Field>
          <Field label="Máximo anunciado"><input name="capacity" type="number" inputMode="numeric" min="1" step="1" required/></Field>
        </div>
        <Field label="Data e horário" note="Inclua o fuso horário ou escreva “A combinar”."><input maxLength={160} name="schedule" placeholder="Dia, hora e fuso"/></Field>
        <Field label="Mestre da mesa"><input maxLength={160} name="masterName" defaultValue={name} placeholder="Nome público do mestre"/></Field>
        <Field label="Local da missão"><input maxLength={160} name="location" placeholder="Região ou ponto de encontro"/></Field>
        <Field label="Contratante / emissor"><input maxLength={160} name="patron" placeholder="Quem faz a convocação"/></Field>
        <Field label="Resumo para o mural" wide><textarea maxLength={5000} name="summary" required rows={2} placeholder="O que os aventureiros precisam saber antes de se candidatar?"/></Field>
        <Field label="Descrição da missão (opcional)" wide><textarea maxLength={5000} name="brief" rows={3} placeholder="Objetivo, contexto ou detalhes para os jogadores"/></Field>
        <Field label="Recado assinado pelo contratante (opcional)" wide><textarea maxLength={500} name="signedNote" rows={2} placeholder="Mensagem do emissor"/></Field>
        {problem && <div className="mm-wide"><Message error>{problem}</Message></div>}
        <div className="mm-actions mm-wide"><button className="mm-button mm-primary" type="submit"><ScrollText size={16}/>{busy?"Publicando…":"Publicar no mural"}</button></div>
      </fieldset>
    </form>
  </section>;
}

function RosterList({ candidates, checked, toggle, disabled, id }: { candidates: Candidate[]; checked: Set<string>; toggle: (id: string) => void; disabled: boolean; id: string }) {
  return <ul className="mm-roster">{candidates.map(candidate=><li key={candidate.id}>
    <label htmlFor={id + "-" + candidate.id}><input type="checkbox" id={id + "-" + candidate.id} checked={checked.has(candidate.id)} onChange={()=>toggle(candidate.id)} disabled={disabled}/>
    <span><b>{candidate.name}</b><small>Patente {candidate.rank}</small></span></label>
  </li>)}</ul>;
}

function toggleId(previous: Set<string>, id: string) {
  const next = new Set(previous);
  if (next.has(id)) next.delete(id); else next.add(id);
  return next;
}

function ChooseGroup({ detail, busy, save }: { detail: Detail; busy: boolean; save: Mutate }) {
  const { mission, candidates } = detail;
  const [selection, setSelection] = useState(new Set(candidates.filter(c=>c.selected).map(c=>c.id)));
  const [count, setCount] = useState(String(Math.min(mission.capacity, candidates.length)));
  const [issue, setIssue] = useState("");
  const [drawn, setDrawn] = useState(false);
  function preview() {
    const n = Number(count);
    if (!count || !Number.isInteger(n) || n < 1 || n > candidates.length) {
      setIssue("Escolha de 1 a " + candidates.length + " para o sorteio.");return;
    }
    setSelection(new Set(drawCandidates(candidates.map(c=>c.id),n))); setDrawn(true); setIssue("");
  }
  async function confirm() {
    if (!selection.size) { setIssue("Selecione ao menos um candidato para formar o grupo.");return; }
    setIssue("");
    await save({ action: "select", missionId: mission.id, version: mission.version, candidateIds: [...selection] });
  }
  return <section className="mm-panel">
    <div className="mm-section-head"><div><span className="mm-kicker"><UsersRound size={14}/> Candidaturas</span><h3>Escolher o grupo</h3></div><strong className="mm-count">{candidates.length} {candidates.length===1?"candidato":"candidatos"}</strong></div>
    {candidates.length===0 ? <p className="mm-muted">As candidaturas enviadas pelo mural aparecerão aqui.</p> : <>
      <p className="mm-muted">Marque os candidatos ou sorteie uma prévia. Você pode ajustar a lista e convocar mais pessoas que o máximo anunciado.</p>
      <div className="mm-draw">
        <Field label="Quantidade a sortear"><input type="number" inputMode="numeric" min="1" max={candidates.length} step="1" value={count} onChange={e=>setCount(e.target.value)} disabled={busy}/></Field>
        <button type="button" className="mm-button" onClick={preview} disabled={busy}><Dices size={17}/> Sortear prévia</button>
      </div>
      {drawn&&<p className="mm-muted" role="status">Prévia do sorteio pronta. Confira os nomes antes de confirmar.</p>}
      <RosterList candidates={candidates} checked={selection} toggle={id=>setSelection(current=>toggleId(current,id))} disabled={busy} id="mm-candidate"/>
      {issue&&<Message error>{issue}</Message>}
      <div className="mm-confirm-row"><span><b>{selection.size}</b> {selection.size===1?"selecionado":"selecionados"}{selection.size>mission.capacity&&" · acima do máximo anunciado"}</span>
      <button className="mm-button mm-primary" disabled={busy||!selection.size} onClick={confirm}><BadgeCheck size={16}/>{busy?"Salvando…":"Confirmar convocação"}</button></div>
    </>}
  </section>;
}

function RewardReview({ detail, busy, save }: { detail: Detail; busy: boolean; save: Mutate }) {
  const { mission, candidates } = detail;
  const selected = candidates.filter(c=>c.selected);
  const [attendees, setAttendees] = useState(new Set(selected.filter(c=>c.attended).map(c=>c.id)));
  const [reward, setReward] = useState("");
  const [note, setNote] = useState("");
  const [review, setReview] = useState(false);
  const [issue, setIssue] = useState("");
  const amount = Number(reward);
  const validReward = reward.trim() !== "" && Number.isSafeInteger(amount) && amount >= 0;
  const total = amount * attendees.size;
  function prepare(event: FormEvent) {
    event.preventDefault();
    if (!validReward) {setIssue("Informe a recompensa em PO por jogador presente.");return;}
    if (!Number.isSafeInteger(total)) {setIssue("Confira o total de PO antes de continuar.");return;}
    setIssue(""); setReview(true);
  }
  const close = () => save({action:"close",missionId:mission.id,version:mission.version,candidateIds:[...attendees],rewardPO:amount,closeNote:note.trim()});
  return <section className="mm-panel">
    <div className="mm-section-head"><div><span className="mm-kicker"><Coins size={14}/> Recompensas da sessão</span><h3>{review?"Conferir encerramento":"Registrar presença e recompensa"}</h3></div></div>
    {review ? <>
      <p className="mm-muted">Confira os jogadores presentes e o valor que cada um receberá no cofre. A confirmação encerra a missão e registra os créditos uma única vez.</p>
      <div className="mm-review"><strong>Presentes</strong><p>{selected.filter(c=>attendees.has(c.id)).map(c=>c.name).join(", ")||"Nenhum jogador presente."}</p>
        {note.trim()&&<><strong>Observação</strong><p>{note.trim()}</p></>}</div>
      <div className="mm-total"><span>Total distribuído</span><strong>{attendees.size} × {po(amount)} = {po(total)}</strong></div>
      <div className="mm-actions"><button className="mm-button" onClick={()=>setReview(false)} disabled={busy}>Rever dados</button><button className="mm-button mm-primary" disabled={busy} onClick={close}><ClipboardCheck size={16}/>{busy?"Encerrando…":"Encerrar e registrar recompensas"}</button></div>
    </> : <form onSubmit={prepare}>
      <p className="mm-muted">Marque quem realmente jogou. Cada presente recebe o valor integral no seu cofre, com o personagem que participou.</p>
      <fieldset className="mm-attendance" disabled={busy}><legend>Jogadores presentes</legend>
        <RosterList candidates={selected} checked={attendees} toggle={id=>setAttendees(current=>toggleId(current,id))} disabled={busy} id="mm-attendance"/>
      </fieldset>
      <Field label="Recompensa por jogador (PO)"><input required type="number" inputMode="numeric" min="0" step="1" placeholder="Ex. 150" value={reward} onChange={e=>setReward(e.target.value)} disabled={busy}/></Field>
      <Field label="Observação do encerramento (opcional)"><textarea rows={2} maxLength={5000} value={note} onChange={e=>setNote(e.target.value)} disabled={busy}/></Field>
      <div className="mm-total"><span>Total distribuído</span><strong>{validReward ? attendees.size+" × "+po(amount)+" = "+po(total) : "—"}</strong></div>
      {issue&&<Message error>{issue}</Message>}
      <button type="submit" className="mm-button mm-primary" disabled={busy}>Conferir encerramento</button>
    </form>}
  </section>;
}

function MissionManager({detail,busy,save,reload}: {detail:Detail;busy:boolean;save:Mutate;reload:()=>void}) {
  const {mission,candidates}=detail;
  const [changeGroup,setChangeGroup]=useState(false);
  const selected=candidates.filter(c=>c.selected);
  return <div className="mm-stack">
    <section className="mm-panel mm-dossier">
      <div className="mm-section-head"><div><span className="mm-kicker"><ScrollText size={14}/>{labels[mission.stage]} · {mission.rank}</span><h3>{mission.title}</h3></div><button className="mm-icon-button" type="button" aria-label="Atualizar dados desta missão" title="Atualizar dados da missão" onClick={reload} disabled={busy}><RefreshCw size={17}/></button></div>
      <dl className="mm-facts"><div><dt><CalendarDays size={15}/> Sessão</dt><dd>{mission.schedule||"A combinar"}</dd></div>
        <div><dt><UsersRound size={15}/> Vagas anunciadas</dt><dd>{mission.minimum===mission.capacity?mission.capacity:mission.minimum+" a "+mission.capacity} jogadores</dd></div></dl>
      <p>{mission.summary}</p>
    </section>
    {mission.stage==="closed" ? <section className="mm-panel"><span className="mm-kicker"><ClipboardCheck size={15}/> Registro final</span><h3>Sessão encerrada</h3>
      <p className="mm-muted">Presentes: {candidates.filter(c=>c.attended).map(c=>c.name).join(", ")||"nenhum"}.</p>
      <div className="mm-total"><span>Total distribuído</span><strong>{mission.attendedCount} × {po(mission.rewardPO??0)} = {po(mission.attendedCount*(mission.rewardPO??0))}</strong></div>
      {mission.closeNote&&<p className="mm-note">{mission.closeNote}</p>}</section> : <>
      {(mission.stage==="open"||changeGroup) ? <ChooseGroup detail={detail} busy={busy} save={save}/> :
      <section className="mm-panel"><div className="mm-section-head"><div><span className="mm-kicker"><Check size={14}/> Convocação confirmada</span><h3>Grupo convocado</h3></div><button className="mm-button" disabled={busy} onClick={()=>setChangeGroup(true)}>Ajustar grupo</button></div><p>{selected.map(c=>c.name).join(", ")}</p></section>}
      {mission.stage==="selected" && !changeGroup && <RewardReview detail={detail} busy={busy} save={save}/>}
      {changeGroup&&<button className="mm-button" disabled={busy} onClick={()=>setChangeGroup(false)}>Voltar ao grupo confirmado</button>}
    </>}
  </div>;
}

export function MasterMissions({guild,refresh}: {guild:GuildState|null;refresh:()=>Promise<void>}) {
  const [list,setList]=useState<Directory|null>(null);
  const [detail,setDetail]=useState<Detail|null>(null);
  const [mode,setMode]=useState<"list"|"new">("list");
  const [selectedId,setSelectedId]=useState("");
  const [listVersion,setListVersion]=useState(0);
  const [detailVersion,setDetailVersion]=useState(0);
  const [listError,setListError]=useState("");
  const [detailError,setDetailError]=useState("");
  const [feedback,setFeedback]=useState("");
  const [failed,setFailed]=useState("");
  const [busy,setBusy]=useState(false);
  const locked=useRef(false);
  const detailRequest=useRef(0);
  useEffect(()=>{
    if (!guild?.signedIn) return;
    const controller=new AbortController();
    request<Directory>("/api/missions",{signal:controller.signal}).then(data=>{
      if(controller.signal.aborted)return;
      setListError("");
      setList(data);
      if(!data.isMaster){setDetail(null);setDetailError("");setMode("list");}
      setSelectedId(id=>data.missions.some(m=>m.id===id&&m.owned)?id:data.missions.find(m=>m.owned)?.id||"");
    }).catch(err=>{if(!controller.signal.aborted)setListError(err.message);});
    return ()=>controller.abort();
  },[guild?.signedIn,guild?.isMaster,listVersion]);
  useEffect(()=>{
    if (!list?.isMaster || !selectedId || mode==="new") return;
    const controller=new AbortController();
    const ticket=++detailRequest.current;
    request<Detail>("/api/missions?id="+encodeURIComponent(selectedId),{signal:controller.signal}).then(data=>{
      if (controller.signal.aborted || ticket!==detailRequest.current) return;
      setDetailError("");
      if (!data.mission.owned) { setDetail(null); setListVersion(n=>n+1); return; }
      setDetail(data);
    }).catch(err=>{if(!controller.signal.aborted && ticket===detailRequest.current)setDetailError(err.message);});
    return ()=>controller.abort();
  },[list?.isMaster,selectedId,mode,detailVersion]);
  const mutate:Mutate=useCallback(async payload=>{
    if(locked.current)return false;
    locked.current=true;setBusy(true);setFeedback("");setFailed("");
    try {
      const data=await request<Detail>("/api/missions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      ++detailRequest.current;
      setDetail(data);setDetailError("");
      setList(previous=>previous?{...previous,missions:[data.mission,...previous.missions.filter(m=>m.id!==data.mission.id)]}:previous);
      setSelectedId(data.mission.id);setMode("list");
      setFeedback(payload.action==="create"?"Convocação publicada no mural.":payload.action==="select"?"Grupo convocado.":"Missão encerrada. As recompensas foram registradas.");
      void refresh().catch(()=>{});
      return true;
    } catch(err) {
      setFailed(err instanceof Error?err.message:"Não foi possível salvar a alteração.");
      if(typeof err==="object"&&err&&"status" in err&&(err.status===401||err.status===403)) void refresh().catch(()=>{});
      if(typeof err==="object"&&err&&"status" in err&&(err.status===409||err.status===403)) {
        if(payload.action!=="create"){setDetail(null);setDetailVersion(n=>n+1);}
        setListVersion(n=>n+1);
      }
      return false;
    } finally {locked.current=false;setBusy(false);}
  },[refresh]);
  const resetMessages=()=>{setFeedback("");setFailed("");};
  const choose=(id:string)=>{if(locked.current || id===selectedId)return;resetMessages();setDetail(null);setDetailError("");setSelectedId(id);setMode("list");};
  const reloadDetail=()=>{resetMessages();setDetail(null);setDetailError("");setDetailVersion(n=>n+1);};
  const mine=list?.missions.filter(m=>m.owned&&!m.demo)??[];
  return <div className="mm-workspace">
    <header className="mm-header"><div><span className="mm-kicker"><BookOpen size={15}/> Livro de mesas</span><h2>Gestão de missões</h2></div>
      {guild?.signedIn&&list?.isMaster&&mode!=="new" && <button className="mm-button mm-primary" onClick={()=>{resetMessages();setMode("new");}} disabled={busy}><Plus size={17}/> Nova missão</button>}</header>
    {!guild ? <div className="mm-panel"><p>Consultando sua conta…</p><button className="mm-button" onClick={()=>{void refresh().catch(()=>{});}}>Atualizar conta</button></div> :
    !guild.signedIn ? <div className="mm-panel mm-gate"><LockKeyhole/><div><h3>Entre com sua conta</h3><p>Use a conta de jogador que recebeu acesso de mestre à Custodes.</p><a className="mm-button mm-primary" target="_top" href={signinPath}>Entrar com ChatGPT</a></div></div> :
    listError ? <div className="mm-panel"><Message error>{listError}</Message><button className="mm-button" onClick={()=>{setListError("");setList(null);setListVersion(n=>n+1);}}>Tentar novamente</button></div> :
    !list ? <div className="mm-panel"><p role="status">Consultando sua função na guilda…</p></div> :
    !list.isMaster ? <div className="mm-panel mm-gate"><LockKeyhole/><div><h3>Área dos mestres</h3><p>A função de mestre permite publicar convocações e conduzir suas mesas com a mesma conta de jogador.</p><a className="mm-button mm-primary" href="#mestres/permissoes">Solicitar acesso de mestre</a></div></div> : <>
      {feedback && <Message>{feedback}</Message>}{failed&&<Message error>{failed}</Message>}
      {mode==="new" ? <Creator name="" busy={busy} save={mutate} cancel={()=>{resetMessages();setMode("list");}}/> : !mine.length ?
      <section className="mm-panel mm-empty"><ScrollText size={27}/><h3>Seu livro de mesas está aberto</h3><p>Publique sua primeira convocação para receber candidaturas no mural.</p></section> :
      <div className="mm-board"><nav className="mm-index" aria-label="Suas missões"><h3>Minhas missões</h3>
        <div className="mm-index-list">{mine.map(m=><button key={m.id} type="button" aria-current={selectedId===m.id?"true":undefined} disabled={busy} onClick={()=>choose(m.id)}><strong>{m.title}</strong><small>{labels[m.stage]} · {m.rank}</small></button>)}</div>
        <label className="mm-index-select"><span className="mm-sr">Missão para gerenciar</span><select value={selectedId} onChange={e=>choose(e.target.value)} disabled={busy}>{mine.map(m=><option value={m.id} key={m.id}>{m.title} · {labels[m.stage]}</option>)}</select></label>
      </nav>
      {detailError ? <div className="mm-panel"><Message error>{detailError}</Message><button className="mm-button" onClick={reloadDetail}>Recarregar ficha</button></div> :
       !detail||detail.mission.id!==selectedId ? <p className="mm-panel" role="status">Abrindo missão…</p> :
       <MissionManager key={detail.mission.id+"-"+detail.mission.version} detail={detail} busy={busy} save={mutate} reload={reloadDetail}/>}</div>}
    </>}
  </div>;
}
