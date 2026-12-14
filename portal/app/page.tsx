"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bookmark } from "lucide-react";
import { GuildDialogs, type DialogState } from "./dialogs";
import type { GuildState } from "./portal-data";
import { AreaHeading, GuildFooter, GuildHeader, areas, parseRoute, selectedTab, type Route } from "./portal-navigation";
import { HallHero } from "./hall-hero";
import { MissionBoard } from "./mission-board";
import { Gazette, HallHighlights } from "./gazette";
import { LibraryExtra } from "./library-extra";
import { Market } from "./market";
import { Characters, Vault } from "./registry-characters";
import { RecordsFeed, FeedPreview } from "./records-feed";
import { GuildTools, ThemeInit } from "./guild-tools";
import { MasterMissions } from "./master-missions";
import { MasterPermissions } from "./master-permissions";
import type { MissionList } from "./api/missions/types";
import { applyMissionCatalog, initialCatalog } from "./mission-catalog";
import "./portal.css";
import "./hall.css";

const hall:Route = {area:"salao",section:""};
const savedKey = "custodes-saved-missions";

function readBookmarks() {
  try {
    const values: unknown = JSON.parse(localStorage.getItem(savedKey) ?? "[]");
    if (Array.isArray(values)) return values.filter((id): id is string => typeof id === "string");
  } catch {
    // Private browsing can disable storage.
  }
  return [];
}

function readDialog(hash:string): DialogState {
  const [kind,id] = hash.slice(1).split("/");
  if (kind==="aventureiro") return {type:"profile",returnTo:history.state?.guildReturnTo};
  if (kind==="codice") return {type:"codex",section:id};
  if (kind==="missao" && /^[a-z0-9][a-z0-9-]{0,80}$/i.test(id||"")) return {type:"mission",id};
  return null;
}

function dialogHash(view:NonNullable<DialogState>) {
  if (view.type==="profile") return "#aventureiro";
  if (view.type==="mission") return "#missao/"+view.id;
  return "#codice"+(view.section?"/"+view.section:"");
}

async function readPortal<T>(url:string):Promise<T> {
  const response=await fetch(url,{cache:"no-store"});
  if (!response.ok) throw new Error("Portal indisponível");
  return await response.json() as T;
}

export default function Home() {
  const [route,setRoute] = useState<Route>(hall);
  const [view,setView] = useState<DialogState>(null);
  const [guild,setGuild] = useState<GuildState|null>(null);
  const [error,setError] = useState("");
  const [saved,setSaved] = useState<string[]>([]);
  const [notice,setNotice] = useState("");
  const lastRequest = useRef(0);
  const baseHash = useRef("#salao");
  const refresh = useCallback(async () => {
    const request=++lastRequest.current;
    try {
      const [registry, catalog]=await Promise.allSettled([
        readPortal<GuildState>("/api/guild"), readPortal<MissionList>("/api/missions")
      ]);
      if (registry.status==="rejected") throw new Error();
      if (request!==lastRequest.current) return;
      const data:GuildState=registry.value;
      if (catalog.status==="fulfilled") {
        setGuild(applyMissionCatalog(data,catalog.value));
        setError("");
      } else {
        setGuild(data);
        setError("Não foi possível carregar as convocações publicadas.");
      }
    } catch {
      if (request===lastRequest.current) {setGuild(null);setError("Não foi possível consultar o registro da guilda.");}
    }
  },[]);

  const syncLocation = useCallback(() => {
    let hash=location.hash||"#salao";
    const activation=hash.match(/^#mestres\/permissoes\/ativar\/([a-f0-9]{64})$/);
    if (activation) {
      try {
        window.sessionStorage.setItem("custodes-master-invitation",activation[1]);
        hash="#mestres/permissoes";
        history.replaceState(null,"",hash);
      } catch {
        setNotice("Para ativar o acesso, abra o convite em um navegador com armazenamento de sessão disponível.");
        hash="#mestres/permissoes";
      }
    }
    const dialog=readDialog(hash);
    setView(dialog);
    if (dialog) {
      const origin=history.state?.guildOrigin;
      if (typeof origin==="string") {
        baseHash.current=origin;
        setRoute(parseRoute(origin));
      }
      return;
    }
    const next=parseRoute(hash);
    if (hash!==baseHash.current) window.scrollTo({top:0,behavior:"instant"});
    baseHash.current=hash;
    setRoute(next);
  },[]);

  useEffect(()=>{
    function syncBookmarks(event?: StorageEvent) {
      if (!event?.key || event.key === savedKey) setSaved(readBookmarks());
    }
    const initialFrame=window.requestAnimationFrame(()=>{
      syncBookmarks();
      syncLocation();
      void refresh();
    });
    window.addEventListener("storage",syncBookmarks);
    window.addEventListener("hashchange",syncLocation);
    window.addEventListener("popstate",syncLocation);
    window.addEventListener("focus",refresh);
    return ()=>{
      window.cancelAnimationFrame(initialFrame);
      window.removeEventListener("storage",syncBookmarks);
      window.removeEventListener("hashchange",syncLocation);
      window.removeEventListener("popstate",syncLocation);
      window.removeEventListener("focus",refresh);
    };
  },[refresh,syncLocation]);
  useEffect(()=>{
    document.title=(route.area==="salao"?"Salão da Guilda":route.area==="mestres"?"Recanto dos Mestres":areas[route.area].name)+" · Custodes";
  },[route.area]);
  useEffect(()=>{if (!notice) return; const timer=setTimeout(()=>setNotice(""),2500);return ()=>clearTimeout(timer);},[notice]);

  function open(next:DialogState) {
    if (!next) {
      if (history.state?.guildDialog) history.back();
      else {history.replaceState(history.state,"",baseHash.current); syncLocation();}
      return;
    }
    const replacing=Boolean(readDialog(location.hash));
    const data={...history.state,guildOrigin:baseHash.current,guildDialog:replacing?Boolean(history.state?.guildDialog):true,guildReturnTo:next.type==="profile"?next.returnTo:undefined};
    if (replacing) history.replaceState(data,"",dialogHash(next)); else history.pushState(data,"",dialogHash(next));
    syncLocation();
  }
  function toggleSave(id:string) {
    const had=saved.includes(id);
    const items=had?saved.filter(item=>item!==id):[...saved,id];
    setSaved(items);
    try {
      localStorage.setItem(savedKey,JSON.stringify(items));
    } catch {
      setNotice(had ? "Missão removida nesta aba." : "Missão salva apenas nesta aba.");
      return;
    }
    setNotice(had?"Missão removida das salvas.":"Missão salva neste dispositivo.");
  }

  const {area,section}=route;
  const board={guild,saved,open,toggleSave};
  const editor=selectedTab("escritorio",section);
  const record=selectedTab("registros",section);
  return <>
    <ThemeInit/>
    <a className="skip" href="#portal-main" onClick={event=>{event.preventDefault();document.getElementById("portal-main")?.focus();}}>Pular para o conteúdo</a>
    <GuildHeader area={area} character={guild?.character?.name}/>
    <main id="portal-main" tabIndex={-1}>
      {error && (area==="salao"||area==="escritorio"||area==="mestres"||area==="registros") &&
        <div className="wrap connection-alert" role="alert">{error} <button onClick={()=>void refresh()}>Tentar novamente</button></div>}
      {area==="salao" && <>
        <HallHero open={open} character={guild?.character?.name}/>
        <div className="wrap hall-front">
          <MissionBoard {...board} mini/>
          <HallHighlights/>
        </div>
        <FeedPreview/>
      </>}
      {area==="escritorio" && <>
        <AreaHeading area={area} section={editor}/>
        {editor==="missoes"?<MissionBoard {...board}/>:<div className="wrap route-content"><Gazette section={editor}/></div>}
      </>}
      {area==="registros" && <>
        <AreaHeading area={area} section={record}/>
        <div className="wrap route-content">
          {record==="personagens"?<Characters guild={guild} refresh={refresh}/>:record==="cofre"?<Vault guild={guild} refresh={refresh}/>:<RecordsFeed section={record} guild={guild}/>}
        </div>
      </>}
      {area==="mercado" && <Market section={section}/>}
      {(area==="biblioteca"||area==="extra-jogo") && <LibraryExtra area={area} section={section} onCodex={section=>open({type:"codex",section})}/>}
      {(area==="mestres"||area==="configuracoes") && <>
        <AreaHeading area={area} section={selectedTab(area,section)}/>
        <div className="wrap route-content">
          {area==="mestres" && selectedTab(area,section)==="missoes" ? <MasterMissions key={String(guild?.signedIn)} guild={guild} refresh={refresh}/> :
           area==="mestres" && selectedTab(area,section)==="permissoes" ? <MasterPermissions key={String(guild?.signedIn)} guild={guild} refresh={refresh}/> :
           <GuildTools area={area} section={selectedTab(area,section)} guild={guild}/>}
        </div>
      </>}
    </main>
    <GuildFooter/>
    {notice&&<div className="notice" role="status"><Bookmark/>{notice}</div>}
    <GuildDialogs view={view} setView={open} guild={guild} missions={guild?.missions ?? initialCatalog} refresh={refresh} error={error}/>
  </>;
}
