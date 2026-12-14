import { Archive, BookOpen, ChevronRight, Coins, Feather, ScrollText } from "lucide-react";
import { missions } from "./portal-data";
import "./gazette.css";

const costura = missions.find(mission => mission.id === "ultima-costura")!;

const highlights = [
  {
    id: "jornal",
    title: "Jornal Verídico",
    description: "Consulte o acervo de edições.",
    href: "#escritorio/jornal",
  },
  {
    id: "livro",
    title: "Illrigger Revised",
    description: "Veja o que a missão no Bastião do Inferno desbloqueou.",
    href: "#escritorio/atualizacoes",
  },
  {
    id: "ouro",
    title: "Estoque de Meebo",
    description: "10 itens comuns, 8 incomuns e 6 raros.",
    href: "#mercado/meebo",
  },
];

export function HallHighlights() {
  return (
    <section className="guild-briefs" aria-labelledby="guild-briefs-title">
      <div className="hall-heading">
        <h2 id="guild-briefs-title"><Feather aria-hidden="true" />Destaques do salão</h2>
      </div>
      <div className="guild-briefs-grid">
        {highlights.map(({ id, href, title, description }) => (
          <a key={id} href={href}>
            <span aria-hidden="true" className={"brief-art " + id} />
            <span><strong>{title}</strong>{description}</span>
            <ChevronRight aria-hidden="true" />
          </a>
        ))}
      </div>
    </section>
  );
}

function Journal() {
  return (
    <section className="guild-gazette" aria-labelledby="gazette-title">
      <header className="gazette-masthead">
        <div className="gazette-device" aria-hidden="true"><span /><Feather /><span /></div>
        <h2 id="gazette-title">Jornal Verídico</h2>
        <p>Acervo do jornal da Custodes</p>
      </header>
      <div className="gazette-columns">
        <article className="gazette-archive">
          <h3><Archive aria-hidden="true" />Edições do jornal</h3>
          <p>O acervo ainda não tem edições publicadas.</p>
        </article>
        <aside className="gazette-sources" aria-labelledby="gazette-sources-title">
          <h3 id="gazette-sources-title"><ScrollText aria-hidden="true" />Fontes da guilda</h3>
          <a className="gazette-source" href={"#missao/" + costura.id}>
            <img src={costura.art} alt="" loading="lazy" width="160" height="96" />
            <span><small>Convocação de {costura.patron}</small><strong>{costura.title}</strong><span>{costura.location} · {costura.rank}</span></span>
          </a>
        </aside>
      </div>
    </section>
  );
}

function Notices() {
  return (
    <section className="guild-notices" aria-labelledby="guild-notices-title">
      <header className="notices-heading">
        <ScrollText aria-hidden="true" />
        <h2 id="guild-notices-title">Avisos e atualizações</h2>
      </header>
      <div className="notices-grid">
        <article className="notice-entry">
          <small>Atualização mecânica · Classe</small>
          <h3>Illrigger Revised</h3>
          <p>Depois da missão no Bastião do Inferno, a guilda liberou a versão revisada do Illrigger para os personagens da Custodes.</p>
          <a href="https://5e.tools/book.html#IllriggerRevised" target="_blank" rel="noreferrer"><BookOpen aria-hidden="true" />Consultar o livro <i lang="en">Illrigger Revised</i></a>
        </article>
        <article className="notice-entry">
          <small>Aviso da guilda · Mercado</small>
          <h3>Estoque de Meebo</h3>
          <p>Meebo tem 10 itens comuns, 8 incomuns e 6 raros no catálogo. As prateleiras de itens muito raros e lendários estão vazias.</p>
          <a href="#mercado/meebo"><Coins aria-hidden="true" />Consultar o catálogo de Meebo</a>
        </article>
      </div>
    </section>
  );
}

export function Gazette({ section }: { section: string }) {
  return section === "atualizacoes" ? <Notices /> : <Journal />;
}
