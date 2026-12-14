"use client";

import { BookMarked, Castle, ChevronRight, Compass, Feather, HelpCircle, Map, MapPin, MessagesSquare, ShieldCheck, Signpost, type LucideIcon } from "lucide-react";
import { CodexShelf } from "./codex-shelf";
import "./library-extra.css";

type Props = { area: "biblioteca" | "extra-jogo"; section: string; onCodex: (section: string) => void };
type Entry = { id: string; label: string; icon: LucideIcon; href?: string };
const library: Entry[] = [
  { id: "regioes", label: "Regiões de Astrus", icon: Compass },
  { id: "contos", label: "Contos e lendas de Astrus", icon: Feather },
  { id: "livros", label: "Livros do Bispo Lesão", icon: BookMarked },
  { id: "sede", label: "Planta da sede", icon: Castle },
];
const extra: Entry[] = [
  { id: "faq", label: "Perguntas frequentes", icon: HelpCircle },
  { id: "regras", label: "Regras e conteúdo liberado", icon: ShieldCheck },
  { id: "como-usar", label: "Como usar o portal", icon: Signpost },
  { id: "memes", label: "Memes", icon: MessagesSquare, href: "#registros/memes" },
];
const places = [
  { id: "valebris", name: "Valebris", kind: "Cidade", text: "Em Valebris, os aventureiros de Ferro defenderam a guilda do ataque de Diane. A catedral da cidade guarda os dois livros do Bispo Lesão.", link: "#biblioteca/livros", linkText: "Consultar os livros do Bispo" },
  { id: "deserto", name: "Deserto Sem Nome", kind: "Deserto", text: "O rastro de Nuno leva os aventureiros ao Deserto Sem Nome. Em Bala na Agulha, os disparos que ecoam pelo cânion dão à Custodes uma pista para encontrar o pistoleiro.", link: "#missao/bala-agulha", linkText: "Ler a convocação" },
  { id: "dredhollow", name: "Dredhollow", kind: "Cidade subterrânea", text: "Sob a superfície, Dredhollow se estende por canais, laboratórios e um antigo auditório." },
  { id: "castelo", name: "Castelo Invertido", kind: "Local de expedição", text: "O castelo surgiu no primeiro ponto de disrupção. Fios o prendem ao chão. Magius identificou Elarion e Derek lá dentro e convocou os aventureiros de Prata.", link: "#missao/ultima-costura", linkText: "Ler A Última Costura" },
];
const stories = [
  { id: "castelo", title: "O castelo invertido", image: "/art/ultima-costura.webp", tag: "O Desate", paragraphs: ["No primeiro ponto de disrupção, ergueu-se um castelo de cabeça para baixo. A Custodes foi investigar. As páginas que a guilda procurava no Códice estavam apagadas.", "Mais tarde, Magius confirmou que Elarion e Derek estavam no interior do castelo. Chamou os aventureiros de Prata para subir a escadaria. Os fios que prendiam a estrutura ao chão ainda estavam lá."] },
  { id: "valebris", title: "A defesa de Valebris", image: "/art/casa-aventureiros.webp", tag: "O Desate", paragraphs: ["Quando Diane atacou a guilda em Valebris, foram os aventureiros de Ferro que responderam. Diane escapou do confronto.", "Para a Custodes, a busca continuou em outra frente. A notícia de Magius deu aos aventureiros um destino para a próxima incursão, o Castelo Invertido."] },
];
const questions = [
  { q: "Mestre precisa de outra conta para jogar?", a: "Você entra com ChatGPT e mantém os mesmos personagens e o mesmo Cofre. Em Mestres, abra Permissões para solicitar à administração o acesso que permite publicar e conduzir missões." },
  { q: "Onde recebo o ouro da missão?", a: "O mestre confirma quem participou e informa a recompensa por jogador. Ao encerrar a missão, o valor integral entra no Cofre de cada jogador presente. O extrato indica qual personagem participou." },
  { q: "Onde acontecem as sessões?", a: "As chamadas, as sessões e as conversas privadas da mesa acontecem no Discord da Custodes. O portal reúne as convocações e os registros da guilda." },
  { q: "Onde posso pedir ajuda com a ficha?", a: "Leve sua dúvida ao Discord. A equipe da Custodes acompanha a montagem da ficha e faz a revisão por lá." },
  { q: "Qual missão combina com meu personagem?", a: "Consulte a patente e a faixa de níveis na convocação. No mural, o filtro de patente permite encontrar as mesas adequadas ao personagem." },
  { q: "Onde confiro uma classe liberada?", a: "No Códice, a seção Conteúdo liberado reúne opções como Illrigger Revised e Gunslinger. Os pedidos de análise de material seguem para a equipe da guilda." },
];

function Atlas({ selected }: { selected?: string }) {
  const place = places.find(item => item.id === selected) ?? places[0];
  return <><div className="lex-heading"><Map aria-hidden="true"/><h2>Regiões de Astrus</h2></div>
    <p className="lex-lead">Escolha um lugar para consultar seu registro. Os marcadores deste índice não indicam distâncias ou rotas.</p>
    <div className="lex-atlas">
      <div className="lex-chart" aria-label="Índice interativo dos lugares de Astrus">
        <div className="lex-wheel" aria-hidden="true"><Compass size={50} strokeWidth={.8} /></div>
        {places.map(({ id, name }, index) => <a key={id} href={"#biblioteca/regioes/" + id} className={"lex-pin lex-pin-" + index} aria-current={place.id === id ? "location" : undefined}><MapPin size={14} aria-hidden="true"/>{name}</a>)}
      </div>
      <article className="lex-place" aria-live="polite"><span className="lex-kicker">{place.kind}</span><h3>{place.name}</h3><p>{place.text}</p>
        {place.link && <a className="lex-link" href={place.link}>{place.linkText}<ChevronRight size={16}/></a>}
      </article>
    </div>
  </>;
}

function Stories({ selected }: { selected?: string }) {
  const story = stories.find(item => item.id === selected) ?? stories[0];
  return <><div className="lex-heading"><Feather aria-hidden="true"/><h2>Contos e lendas de Astrus</h2></div>
    <div className="lex-choices" aria-label="Escolher uma crônica">{stories.map(item => <a key={item.id} aria-current={item.id === story.id ? "page" : undefined} href={"#biblioteca/contos/" + item.id}>{item.title}</a>)}</div>
    <article className="lex-reading"><img src={story.image} alt="" width="900" height="250" /><div><span className="lex-kicker">{story.tag}</span><h3>{story.title}</h3>{story.paragraphs.map(p => <p key={p}>{p}</p>)}</div></article>
  </>;
}

function Books() {
  return <><div className="lex-heading"><BookMarked aria-hidden="true"/><h2>Livros do Bispo Lesão</h2></div>
    <p className="lex-lead">A Catedral de Valebris mantém dois volumes no Discord da Custodes. Cada um tem um canal próprio na categoria Catedral.</p>
    <div className="lex-volumes">{["Primeiro", "Segundo"].map((ordinal, i) => <article key={ordinal}><span className={"lex-binding lex-binding-" + i} aria-hidden="true"><i>{i === 0 ? "I" : "II"}</i></span><div><span className="lex-kicker">Catedral de Valebris</span><h3>{ordinal} Livro do Bispo Lesão</h3><p>Canal no Discord</p><code>#{ordinal.toLowerCase()}-livro-do-bispo-lesão</code></div></article>)}</div>
  </>;
}

function ExtraContent({ section, onCodex }: { section: string; onCodex: Props["onCodex"] }) {
  if (section === "regras") return <><div className="lex-heading"><ShieldCheck aria-hidden="true"/><h2>Regras e conteúdo liberado</h2></div>
    <div className="lex-notes"><article><h3>Criação de personagem</h3><p>A Custodes usa D&D 2024. O antecedente concede +2 em um atributo e +1 em outro, uma perícia, uma ferramenta e um talento de origem. Leve a ficha para revisão no Discord.</p></article>
      <article><h3>Patentes e itens</h3><p>De Ferro a Platina, a patente determina a faixa de níveis e a raridade de itens disponível ao aventureiro.</p><button className="lex-link" onClick={() => onCodex("patentes")}>Consultar tabela de patentes<ChevronRight size={16}/></button></article>
      <article><h3>Classes desbloqueadas</h3><p>A passagem da guilda pelo Bastião do Inferno liberou o Illrigger Revised. Gunslinger, de Valda’s Spire of Secrets, também está entre as classes disponíveis.</p><button className="lex-link" onClick={() => onCodex("conteudo")}>Consultar conteúdo liberado<ChevronRight size={16}/></button></article>
    </div></>;
  if (section === "como-usar") return <><div className="lex-heading"><Signpost aria-hidden="true"/><h2>Como usar o portal</h2></div>
    <ol className="lex-steps"><li><h3>Prepare seu aventureiro</h3><p>Faça a revisão da ficha com a equipe no Discord e mantenha o nome e a patente do personagem à mão para o registro no portal.</p><a className="lex-link" href="#registros/personagens">Abrir meus personagens<ChevronRight size={16}/></a></li>
      <li><h3>Escolha uma convocação</h3><p>Abra o mural e filtre pela sua patente. Leia a convocação e candidate seu personagem. O mestre pode escolher ou sortear os participantes e confirmar um grupo maior que o anunciado.</p><a className="lex-link" href="#mural">Ir ao mural<ChevronRight size={16}/></a></li>
      <li><h3>Encontre o grupo</h3><p>Combine os detalhes com o mestre no Discord. Para rever um lugar ou episódio citado durante a sessão, consulte o índice da Biblioteca.</p><a className="lex-link" href="#biblioteca/regioes">Consultar a biblioteca<ChevronRight size={16}/></a></li>
    </ol></>;
  return <><div className="lex-heading"><HelpCircle aria-hidden="true"/><h2>Perguntas frequentes</h2></div><div className="lex-faq">{questions.map(({ q, a }, i) => <details key={q} open={i === 0}><summary>{q}<ChevronRight size={16}/></summary><p>{a}</p></details>)}</div></>;
}

export function LibraryExtra({ area, section, onCodex }: Props) {
  const isLibrary = area === "biblioteca";
  const entries = isLibrary ? library : extra;
  const [slug, selected] = section.split("/");
  const active = entries.find(item => item.id === slug) ?? entries[0];
  return <section className="wrap lex-area">
    <header className="lex-intro"><span className="lex-kicker"><span aria-hidden="true"/>Custodes</span><h1>{isLibrary ? "Biblioteca" : "Extra-jogo"}</h1><p>{isLibrary ? "Os lugares, os relatos e os livros de Astrus." : "Regras da guilda, dúvidas de mesa e vida entre sessões."}</p></header>
    <div className="lex-layout"><nav className="lex-sidenav" aria-label={isLibrary ? "Acervo da biblioteca" : "Seções de Extra-jogo"}>
      {entries.map(({ id, label, icon: Icon, href }) => <a key={id} href={href ?? "#" + area + "/" + id} aria-current={active.id === id ? "page" : undefined}><Icon size={18} aria-hidden="true"/><span>{label}</span><ChevronRight size={14} aria-hidden="true"/></a>)}
    </nav>
    <div className="lex-panel">{isLibrary ? active.id === "contos" ? <Stories selected={selected} /> : active.id === "livros" ? <Books/> : active.id === "sede" ? <><div className="lex-heading"><Castle aria-hidden="true"/><h2>Planta da sede</h2></div><p className="lex-lead">Abra a planta para ver os salões e as dependências da sede da Custodes em detalhe.</p><CodexShelf onOpen={onCodex}/></> : <Atlas selected={selected} /> : active.id === "memes" ? <><div className="lex-heading"><MessagesSquare aria-hidden="true"/><h2>Memes</h2></div><a className="lex-link" href="#registros/memes">Abrir o mural de memes<ChevronRight size={16}/></a></> : <ExtraContent section={active.id} onCodex={onCodex}/>}</div>
    </div>
  </section>;
}
