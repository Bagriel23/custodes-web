"use client";

import { useState } from "react";
import { Bookmark, Check, ChevronDown, ChevronsUp, Compass, Flag, ScrollText, Search, Shield, UsersRound } from "lucide-react";
import { FrameFittings } from "./frame";
import type { GuildState } from "./portal-data";
import { initialCatalog } from "./mission-catalog";
import { ranks } from "../lib/guild-data";
import { announcedParty, missionTags, missionType, personalStatus, stageLabels } from "./mission-player";
import type { DialogState } from "./dialogs";

type OpenDialog = (view: DialogState) => void;

const normalize = (value:string) => value.normalize("NFD").replace(/\p{M}/gu,"").toLocaleLowerCase("pt-BR");

export function MissionBoard({mini=false,guild,saved,open,toggleSave}:{
  mini?:boolean;guild:GuildState|null;saved:string[];open:OpenDialog;toggleSave:(id:string)=>void;
}) {
  const [rank,setRank] = useState("Todas");
  const [savedOnly,setSavedOnly] = useState(false);
  const [query,setQuery] = useState("");
  const [stage,setStage] = useState("Todas");
  const needle=normalize(query.trim());
  const catalog = guild?.missions ?? initialCatalog;
  const visible = mini
    ? [...catalog.filter(m => m.source === "live" && m.status === "open"),
       ...catalog.filter(m => m.source !== "live" && m.source !== "archive"),
       ...catalog.filter(m => m.source === "archive" || (m.source === "live" && m.status !== "open"))].slice(0, 2)
    : catalog.filter(m =>
      (rank === "Todas" || m.rank === rank) && (stage === "Todas" || (m.status ?? "open") === stage)
      && (!savedOnly || saved.includes(m.id))
      && normalize([m.title, m.kind, m.location, m.patron, m.master, m.brooch, ...missionTags(m)].join(" ")).includes(needle)
    );
  return (
      <section className={"wrap mission-section"+(mini?" mini-board":"")} id="mural" aria-labelledby="mural-heading">
        {!mini && <FrameFittings/>}
        <div className={mini ? "hall-heading" : "board-head"}>
          <h2 className="section-title" id="mural-heading"><ScrollText aria-hidden="true"/>Mural de missões</h2>
          {mini ? <a href="#escritorio/missoes"><span>Ver mural completo</span><span>Ver tudo</span></a> : <div className="filters">
            <label className="board-search"><Search aria-hidden="true"/><input aria-label="Buscar missão" placeholder="Buscar missão…" type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
            <div className="select-wrap"><Shield aria-hidden="true"/><select aria-label="Filtrar por patente" value={rank} onChange={e=>setRank(e.target.value)}><option value="Todas">Todas as patentes</option>{ranks.map(r=><option key={r} value={r}>{r}</option>)}</select><ChevronDown className="chev" aria-hidden="true"/></div>
            <div className="select-wrap mp-status-filter"><Flag aria-hidden="true"/><select aria-label="Filtrar por etapa" value={stage} onChange={e => setStage(e.target.value)}><option value="Todas">Todas as etapas</option><option value="open">Candidaturas abertas</option><option value="selected">Grupo definido</option><option value="closed">Encerradas</option></select><ChevronDown className="chev" aria-hidden="true"/></div>
            <button className={"saved-filter"+(savedOnly?" selected":"")} title={savedOnly?"Exibir todas as missões":"Exibir missões salvas"} aria-label="Exibir somente missões salvas" aria-pressed={savedOnly} onClick={()=>setSavedOnly(!savedOnly)}><Bookmark/></button>
          </div>}
        </div>
        <div className="mission-grid">
          {visible.map(m=>{
            const isSaved=saved.includes(m.id);
            const demo = !m.source || m.source === "demo";
            const ownStatus = m.myStatus ? personalStatus[m.myStatus] : demo && guild?.joined.includes(m.id) ? "Candidatura registrada" : "";
            const type = missionType(m);
            const tags = missionTags(m);
            return <article key={m.id} className="mission-card">
              <div className="card-art">
                <img src={m.art} alt="" width="1080" height="540" loading={mini ? "eager" : "lazy"}/>
                <span className={"rank rank-"+m.rank.toLowerCase()}><Shield aria-hidden="true"/>{m.rank}</span>
                <div className="card-kicker">
                  <span>{type || tags[0] || "Convocação"}</span>
                  {demo && <span>Demonstração</span>}
                </div>
              </div>
              <div className="card-body">
                <h3><a href={"#missao/"+m.id} onClick={event => {
                  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
                  event.preventDefault();
                  open({type:"mission",id:m.id});
                }}>{m.title}</a></h3>
                <div className="mp-board-stage" data-stage={m.status ?? "open"}><Flag aria-hidden="true"/>{stageLabels[m.status ?? "open"]}</div>
                <p>{m.summary}</p>
                <div className="card-foot"><span>{ownStatus ? <Check/> : <UsersRound/>}{ownStatus || announcedParty(m)}</span><span className="level"><ChevronsUp aria-hidden="true"/>Níveis {m.level}</span></div>
              </div>
              <button className={"bookmark"+(isSaved?" marked":"")} title={isSaved?"Remover missão salva":"Salvar missão"} aria-label={(isSaved?"Remover das salvas: ":"Salvar missão: ")+m.title} aria-pressed={isSaved} onClick={()=>toggleSave(m.id)}><Bookmark/></button>
            </article>;
          })}
        </div>
        {visible.length===0&&<div className="empty-board"><Compass/><h3>{"Nenhuma missão encontrada"}</h3><p>{savedOnly?"Salve uma convocação usando o marcador no canto do pergaminho.":"Experimente outro nome, local ou patente."}</p><button className="secondary action" onClick={()=>{setRank("Todas");setStage("Todas");setSavedOnly(false);setQuery("")}}>Ver todas as missões</button></div>}
      </section>
  );
}
