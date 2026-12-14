"use client";

import { useRef, useState } from "react";
import { BookOpen, ChevronRight, Expand, LibraryBig, Maximize2, Shield, Sparkles, X, ZoomIn } from "lucide-react";
import "./codex-shelf.css";

const mapArt = "/art/planta-sede.webp";
const planDescription = "Vista de cima da sede da Custodes, com o salão de entrada entre a taverna e a sala de treino.";
const entries = [
  { section: "patentes", label: "Patentes da guilda", detail: "De Ferro a Platina", icon: Shield },
  { section: "desate", label: "O Desate", detail: "Crônicas de Valebris", icon: Sparkles },
  { section: "conteudo", label: "Conteúdo liberado", detail: "Classes e suplementos", icon: LibraryBig },
];

export function CodexShelf({ onOpen }: { onOpen: (section: string) => void }) {
  const lightbox = useRef<HTMLDialogElement>(null);
  const [zoomed, setZoomed] = useState(false);

  return <section className="wrap shelf" aria-labelledby="shelf-title">
    <div className="shelf-desk">
      <button className="shelf-plate" type="button" aria-haspopup="dialog" aria-label="Ampliar a planta da sede da Custodes" onClick={() => lightbox.current?.showModal()}>
        <img src={mapArt} width="1536" height="1024" loading="lazy" alt={planDescription} />
        <span className="shelf-plate-caption"><span>Planta da sede</span><Expand aria-hidden="true" size={15} /></span>
      </button>
      <div className="shelf-index">
        <div className="shelf-ornament" aria-hidden="true"><BookOpen size={17} /><i /></div>
        <h2 id="shelf-title">Códice da Custodes</h2>
        <ul className="shelf-entries">
          {entries.map(({ section, label, detail, icon: Icon }) => <li key={section}>
            <button type="button" onClick={() => onOpen(section)}>
              <Icon className="shelf-entry-icon" size={19} aria-hidden="true" />
              <span className="shelf-entry-text"><strong>{label}</strong><small>{detail}</small></span>
              <ChevronRight className="shelf-entry-arrow" size={15} aria-hidden="true" />
            </button>
          </li>)}
        </ul>
      </div>
    </div>
    <dialog className="shelf-lightbox" ref={lightbox} aria-labelledby="shelf-map-title" onClose={() => setZoomed(false)} onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) lightbox.current?.close();
    }}>
      <div className="shelf-map-head"><h2 id="shelf-map-title">Planta da sede</h2><div>
        <button type="button" aria-label={zoomed ? "Ajustar à janela" : "Ver planta em tamanho original"} aria-pressed={zoomed} title={zoomed ? "Ajustar à janela" : "Ver tamanho original"} onClick={() => setZoomed(!zoomed)}>{zoomed ? <Maximize2 size={19} /> : <ZoomIn size={19} />}</button>
        <button type="button" aria-label="Fechar planta" title="Fechar" onClick={() => lightbox.current?.close()}><X size={20} /></button>
      </div></div>
      <div className={"shelf-map-viewport" + (zoomed ? " shelf-map-zoom" : "")} tabIndex={zoomed ? 0 : undefined} role="region" aria-label="Planta da sede da Custodes"><img src={mapArt} width="1536" height="1024" loading="lazy" alt={planDescription} /></div>
    </dialog>
  </section>;
}
