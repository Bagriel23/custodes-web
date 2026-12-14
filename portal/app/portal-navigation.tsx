"use client";

import { useRef, useState } from "react";
import { BookMarked, BookOpen, BookText, Bookmark, Castle, Compass, Dices, Feather, Images, LifeBuoy, ListChecks, Map, Menu, MessageCircle, Newspaper, NotebookPen, ScrollText, Settings, Store, UserRound, UsersRound, Vault, X, type LucideIcon } from "lucide-react";

export const areas = {
  salao: { name: "Salão", icon: Castle },
  escritorio: { name: "Escritório", icon: ScrollText },
  registros: { name: "Registros", icon: BookMarked },
  mercado: { name: "Mercado", icon: Store },
  biblioteca: { name: "Biblioteca", icon: BookOpen },
  "extra-jogo": { name: "Extra-jogo", icon: LifeBuoy },
  mestres: { name: "Mestres", icon: Feather },
  configuracoes: { name: "Configurações", icon: Settings },
} as const;
export type Area = keyof typeof areas;
export type Route = {area:Area; section:string};

export function parseRoute(hash: string): Route {
  const [area, ...sections] = hash.replace(/^#/, "").split("/");
  if (area === "mural") return {area:"escritorio", section:"missoes"};
  return Object.hasOwn(areas, area) ? {area:area as Area, section:sections.join("/")} : {area:"salao", section:""};
}

export function Brand() {
  return <span className="brand"><img src="/art/custodes-crest.svg" width="48" height="58" alt=""/><span className="brand-type" translate="no">Custodes</span></span>;
}

export function GuildHeader({area,character}: {area:Area;character?:string}) {
  const [expanded,setExpanded] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  return <header className="topbar" onKeyDown={event => {
    if (expanded && event.key === "Escape") {
      setExpanded(false);
      menu.current?.focus();
    }
  }}>
    <div className="wrap head-inner portal-header">
      <a className="brand-link" aria-label="Custodes, voltar ao Salão" href="#salao" onClick={()=>setExpanded(false)}><Brand/></a>
      <button ref={menu} className="portal-menu-toggle" aria-label="Menu" aria-controls="guild-nav" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
        {expanded?<X/>:<Menu/>}
      </button>
      <nav className={"navlinks portal-nav"+(expanded?" is-open":"")} aria-label="Navegação principal" id="guild-nav">
        {(Object.keys(areas) as Area[]).filter(id=>id!=="configuracoes").map(id=>{
          const {name,icon:Icon}=areas[id];
          return <a key={id} className={area===id?"active":""} aria-current={area===id?"page":undefined} href={"#"+id} onClick={()=>setExpanded(false)}><Icon aria-hidden="true"/>{name}</a>;
        })}
        <a href="/roletas/" onClick={()=>setExpanded(false)}><Dices aria-hidden="true"/>Roletas</a>
      </nav>
      <div className="portal-account">
        <a className="profile-button" href="#registros/personagens" onClick={()=>setExpanded(false)}><UserRound aria-hidden="true"/><span>{character||"Meu perfil"}</span></a>
        <a className={"head-settings"+(area==="configuracoes"?" current":"")} aria-label="Configurações e notificações" title="Configurações e notificações" href="#configuracoes" onClick={()=>setExpanded(false)}><Settings aria-hidden="true"/></a>
      </div>
    </div>
  </header>;
}

type Tab = [id:string, label:string, icon:LucideIcon];
const sections = {
  escritorio: { title:"Escritório", image:"/art/casa-aventureiros.webp", tabs:[
    ["missoes","Quadro de missões",ScrollText],["atualizacoes","Avisos e atualizações",Bookmark],["jornal","Jornal Verídico",Newspaper],
  ] as Tab[] },
  registros: { title:"Registros", image:"/art/entre-cercas.webp", tabs:[
    ["feed","Feed",BookText],["album","Álbum",Images],["diarios","Diários",NotebookPen],["personagens","Personagens",UsersRound],["cofre","Meu cofre",Vault],["memes","Memes",MessageCircle],
  ] as Tab[] },
  mestres: { title:"Recanto dos Mestres", image:"/art/ultima-costura.webp", tabs:[
    ["missoes","Gerenciar missões",ScrollText],["regras","Mesas e regras",BookOpen],["criacoes","Criações dos mestres",Feather],["permissoes","Permissões",UsersRound],
  ] as Tab[] },
  configuracoes: { title:"Configurações", image:"", tabs:[
    ["perfil","Perfil e aparência",UserRound],["notificacoes","Notificações",ListChecks],["bugs","Relatar um erro",LifeBuoy],["sugestoes","Sugestões",MessageCircle],
  ] as Tab[] },
};

export type ShellArea = keyof typeof sections;
export function selectedTab(area:ShellArea,section:string) {
  const tabs = sections[area].tabs;
  return tabs.some(([id])=>id===section)?section:tabs[0][0];
}

export function AreaHeading({area,section}:{area:ShellArea;section:string}) {
  const {title,image,tabs}=sections[area];
  return <div className="wrap area-heading">
    <div className={"area-title-strip area-"+area} style={image?{backgroundImage:`linear-gradient(85deg,#102136 16%,#102238ec 38%,#10223838 90%),url("${image}")`}:undefined}>
      <div className="area-breadcrumb"><a href="#salao">Salão</a><span aria-hidden="true">/</span><span>{areas[area].name}</span></div>
      <h1>{title}</h1>
    </div>
    <nav className="area-tabs" aria-label={"Seções de "+title}>{tabs.map(([id,label,Icon])=><a href={"#"+area+"/"+id} key={id} aria-current={section===id?"page":undefined}><Icon aria-hidden="true"/>{label}</a>)}</nav>
  </div>;
}

export function GuildFooter() {
  return <footer><div className="wrap footer-inner portal-footer"><a href="#salao" className="brand-link"><Brand/></a>
    <nav aria-label="Ajuda e navegação"><a href="#extra-jogo/como-usar"><Compass/>Como usar</a><a href="#biblioteca/regioes"><Map/>Regiões de Astrus</a><a href="#configuracoes/sugestoes"><MessageCircle/>Sugestões</a></nav>
  </div></footer>;
}
