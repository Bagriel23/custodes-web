"use client";

import { useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, MapPin, Pause, Play, ScrollText, Swords } from "lucide-react";
import type { DialogState } from "./dialogs";

const scenes = [
  { title: "Salão da Guilda", label: "Sede da Custodes", image: "/art/salao.webp" },
  {
    title: "Deserto Sem Nome",
    label: "Deserto Sem Nome",
    image: "/art/bala-agulha.webp",
    description: "Entre os paredões do cânion, a última pista de Nuno ainda ecoa na areia.",
    mission: "bala-agulha",
  },
  {
    title: "Castelo Invertido",
    label: "Castelo Invertido",
    image: "/art/ultima-costura.webp",
    description: "A escadaria flutua sobre o abismo. No alto, Magius espera os aventureiros de Prata.",
    mission: "ultima-costura",
  },
];

type HeroProps = {
  character?: string;
  open: (view: DialogState) => void;
};

export function HallHero({ character, open }: HeroProps) {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const { title, label, image, mission, description } = scenes[slide];

  function changeScene(direction: number) {
    setSlide(index => (index + direction + scenes.length) % scenes.length);
  }

  return (
    <section className="hall-hero" aria-label="Lugares da guilda" aria-roledescription="carrossel">
      <div className="hall-panorama" key={image} aria-hidden="true">
        <img src={image} alt="" fetchPriority="high" />
        {slide === 0 && (
          <div className="hall-firelight" data-paused={paused}>
            <span className="hall-sparks" />
          </div>
        )}
      </div>
      <div className="wrap hall-stage">
        <div className="hall-copy">
          <div aria-live="polite" aria-atomic="true">
            <h1>{title}</h1>
            <div className="hall-flourish" aria-hidden="true"><span /></div>
            <p>{description ?? <>A lareira está acesa, {character || "aventureiro"}.<br />Escolha uma missão e reúna seu grupo.</>}</p>
          </div>
          <div className="hall-actions">
            {mission ? (
              <button className="primary action" onClick={() => open({ type: "mission", id: mission })}>
                <ScrollText aria-hidden="true" />Abrir convocação
              </button>
            ) : (
              <a className="primary action" href="#escritorio/missoes"><Swords aria-hidden="true" />Ver convocações</a>
            )}
            <a className="secondary action" href="#biblioteca" aria-label="Explorar biblioteca">
              <BookOpen aria-hidden="true" /><span>Explorar biblioteca</span><span>Biblioteca</span>
            </a>
          </div>
        </div>
        <div className="scene-control">
          <span className="scene-place"><MapPin aria-hidden="true" />{label}</span>
          <div className="slide-keys">
            <button aria-label="Paisagem anterior" onClick={() => changeScene(-1)}><ChevronLeft /></button>
            <span aria-hidden="true" className="scene-progress">
              {scenes.map((item, index) => <span key={item.image} className={index === slide ? "current" : ""} />)}
            </span>
            <button aria-label="Próxima paisagem" onClick={() => changeScene(1)}><ChevronRight /></button>
            {slide === 0 && (
              <button
                className="motion-toggle"
                aria-label={paused ? "Retomar efeitos da lareira" : "Pausar efeitos da lareira"}
                title={paused ? "Retomar efeitos da lareira" : "Pausar efeitos da lareira"}
                onClick={() => setPaused(!paused)}
              >
                {paused ? <Play /> : <Pause />}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
