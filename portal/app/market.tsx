"use client";

import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Archive, BookOpen, Check, ChevronRight, Church, Coins, Copy, FlaskConical, Gem, Plus, ScrollText, ShoppingBag, Trash2 } from "lucide-react";
import { benicioQuote, gold, meeboQuote, meeboStock, orderPrices, orderRarities, parseGold, rarities, tradeRates } from "../lib/market";
import type { MeeboItem, OrderRarity, Rarity, Trade } from "../lib/market";
import { FrameFittings } from "./frame";
import "./market.css";

const pricesImage = "/art/benicio-precos.webp";
const marketArt = "/art/balcoes-mercado.webp";
const shops = [
  { id: "meebo", title: "Covil Maravilhoso do Meebo", subtitle: "Itens mágicos em estoque", description: "Consulte as quantidades da rotação e prepare a compra das peças anunciadas.", icon: Gem },
  { id: "benicio", title: "Lojinha Feliz do Benício", subtitle: "Encomendas mágicas", description: "Encomende itens fora do estoque de Meebo e ofereça peças para abater o preço.", icon: ShoppingBag },
  { id: "magius", title: "Caldeirão do Magius", subtitle: "Boticário da guilda", description: "Encontre o balcão do boticário e consulte as informações disponíveis.", icon: FlaskConical },
  { id: "catedral", title: "Catedral de Valebris", subtitle: "Atendimento e registros", description: "Consulte as referências ao atendimento, ao cemitério e aos livros do Bispo Lesão.", icon: Church },
] as const;
type Shop = (typeof shops)[number];

function Art({id}: {id: Shop["id"]}) {
  return <span aria-hidden="true" className={"mk-art mk-art-"+id} style={{ backgroundImage: 'url("' + (id === "benicio" ? pricesImage : marketArt) + '")' }}/>;
}

function BenchHeading({ shop }: { shop: Shop }) {
  const Icon=shop.icon;
  return <div className="mk-bench-heading"><Art id={shop.id}/><FrameFittings/>
    <div><span className="mk-label"><Icon size={17}/>{shop.subtitle}</span><h1>{shop.title}</h1>
    {shop.id==="meebo" && <p>“AMIGOS DA CUSTODES SALVAR MEEBO, ENTÃO MEEBO VENDER ITENS LEGAIS. SE APROCHEGUEM!”</p>}
    {shop.id==="benicio" && <p>“Hoo… ho ho ho…”</p>}</div></div>;
}

function Breadcrumb({shop}: {shop?:Shop}) {
  return <nav className="mk-path" aria-label="Caminho do mercado"><a href="#salao">Salão</a><ChevronRight size={15}/>{shop ? <><a href="#mercado">Mercado</a><ChevronRight size={15}/><span aria-current="page">{shop.title}</span></> : <span aria-current="page">Mercado</span>}</nav>;
}

function MarketHome() {
  return <><Breadcrumb/><div className="mk-home-header"><div><span className="mk-label"><Coins size={16}/> Custodes</span><h1>Mercado Valebriano</h1><p>Escolha um balcão para consultar o estoque, calcular uma encomenda ou encontrar um serviço em Valebris.</p></div></div>
  <div className="mk-shops">{shops.map(shop => {
    const Icon=shop.icon;
    return <a key={shop.id} href={"#mercado/"+shop.id} className={"mk-shop mk-shop-"+shop.id}><Art id={shop.id}/>
      <span className="mk-shop-text"><span className="mk-label"><Icon size={16}/>{shop.subtitle}</span><h2>{shop.title}</h2><span>{shop.description}</span></span><FrameFittings/></a>;
  })}</div></>;
}

function Group({title, children}: {title:string; children: ReactNode}) {
  return <section className="mk-block"><h2>{title}</h2>{children}</section>;
}

function CommerceSteps({ benicio = false }: { benicio?: boolean }) {
  return <aside className="mk-paper"><span className="mk-label"><ScrollText size={16}/> Registro da compra</span><h2>No Discord</h2><ol>
    <li>{benicio ? <>Reaja com 💰 à <strong>tabela de preços do Benício</strong>.</> : <>Reaja com 💰 ao <strong>item no anúncio de Meebo</strong>.</>}</li>
    <li>Preencha o modelo do canal <strong>compras mágicas</strong> com os dados do pedido.{benicio && " Nas observações, liste os itens entregues e suas raridades."}</li>
    <li>{benicio ? "Cada jogador pode fazer uma encomenda até a próxima troca efetiva do estoque de Meebo." : "A prioridade segue o horário do registro no canal, conforme a disponibilidade."}</li>
  </ol><p>O resumo preparado aqui serve para preencher o registro. A compra depende da confirmação no Discord.</p></aside>;
}

function Draft({text, disabled}: {text:string; disabled:boolean}) {
  const [fallback,setFallback]=useState(false);
  const [copied,setCopied]=useState("");
  const ref=useRef<HTMLTextAreaElement>(null);
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(text); setFallback(false); }
    catch { setFallback(true); requestAnimationFrame(()=>{ref.current?.focus();ref.current?.select();}); }
  }
  return <div className="mk-draft"><button type="button" className="mk-btn mk-gold" onClick={copy} disabled={disabled}>{copied===text&&!disabled?<Check size={16}/>:<Copy size={16}/>} {copied===text&&!disabled?"Resumo copiado":"Copiar resumo do pedido"}</button>
    {fallback && !disabled && <label className="mk-field"><span>Selecione e copie o resumo</span><textarea ref={ref} readOnly rows={5} value={text} onFocus={event=>event.target.select()}/></label>}
    <span className="mk-sr" role="status">{copied===text&&!disabled?"Resumo copiado.":""}</span></div>;
}

function GoldField({label,value,onChange,placeholder,extra}: {label:string; value:string; onChange:(v:string)=>void; placeholder?:string; extra?:string}) {
  return <label className="mk-field"><span>{label}</span><div className="mk-gold-input"><input type="text" inputMode="decimal" value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder??"0,00"} autoComplete="off"/><span>PO</span></div>{extra&&<small>{extra}</small>}</label>;
}

const newItem = (key:number):MeeboItem=>({key,name:"",magic:"",base:"",coupon:false,discount:""});

function Meebo() {
  const [items,setItems]=useState<MeeboItem[]>([newItem(0)]);
  const [prior,setPrior]=useState(0);
  const seq=useRef(1);
  const [seen,setSeen]=useState(false);
  const [checked,setChecked]=useState(false);
  const q=meeboQuote(items,prior);
  const update=(key:number,patch:Partial<MeeboItem>)=>setItems(existing=>existing.map(item=>item.key===key?{...item,...patch}:item));
  const example=()=>{setItems([{...newItem(seq.current++),name:"Greatsword +1",magic:"2000",base:"50"}]);setPrior(0);setChecked(false);setSeen(false);};
  const text=["Covil Maravilhoso do Meebo",...q.lines,"Total calculado: "+gold(q.total??0)].join("\n");
  return <div className="mk-columns"><div className="mk-primary-col">
    <Group title="Estoque da rotação"><p>O lote é substituído por completo a cada 15 a 20 dias, aproximadamente. As quantidades abaixo descrevem a composição anunciada por raridade.</p>
      <dl className="mk-stock">{meeboStock.map(row=><div key={row.rarity}><dd>{row.count}</dd><dt>{row.rarity}</dt></div>)}</dl>
      <p className="mk-note">Confira os nomes, preços e unidades disponíveis no anúncio de Meebo. O limite é de dez itens mágicos diferentes por jogador em cada ciclo.</p></Group>
    <Group title="Preparar uma compra"><p>Transcreva os itens do anúncio. Some o preço normal da arma ou armadura, quando houver. Cada cupom vale para uma única peça e os cupons não se acumulam na mesma peça.</p>
      <button type="button" className="mk-example" onClick={example}>Usar exemplo da Greatsword +1</button>
      <label className="mk-field mk-prior"><span>Itens que você já comprou neste ciclo</span><select value={prior} onChange={e=>setPrior(Number(e.target.value))}>{Array.from({length:11},(_,i)=><option key={i}>{i}</option>)}</select></label>
      {items.map((item,i)=><fieldset key={item.key} className="mk-form-box"><legend>Item {i+1}</legend>
        <label className="mk-field"><span>Item no anúncio</span><input value={item.name} onChange={e=>update(item.key,{name:e.target.value})} placeholder="Nome da peça"/></label>
        <div className="mk-fields2"><GoldField label="Preço mágico anunciado" value={item.magic} onChange={magic=>update(item.key,{magic})}/><GoldField label="Arma ou armadura base" value={item.base} onChange={base=>update(item.key,{base})}/></div>
        <label className="mk-check"><input type="checkbox" checked={item.coupon} onChange={e=>update(item.key,{coupon:e.target.checked})}/> Usar um cupom nesta peça</label>
        {item.coupon && <GoldField label="Abatimento deste cupom" value={item.discount} onChange={discount=>update(item.key,{discount})} extra="Informe o valor em PO que o seu cupom desconta desta peça."/>}
        {items.length>1 && <button className="mk-remove" type="button" onClick={()=>setItems(items.filter(row=>row.key!==item.key))}><Trash2 size={15}/> Remover item</button>}
      </fieldset>)}
      <button className="mk-btn" type="button" disabled={items.length+prior>=10} onClick={()=>setItems([...items,newItem(seq.current++)])}><Plus size={15}/> Adicionar item diferente</button>
      <div className="mk-result" aria-live="polite"><span>Total da compra</span><strong>{q.total!==undefined?gold(q.total):"—"}</strong></div>
      {(seen || items[0]?.name.trim() || prior+items.length>10) && q.issue && <p className="mk-message" role="status">{q.issue}</p>}
      <label className="mk-check"><input type="checkbox" checked={checked} onChange={e=>{setChecked(e.target.checked);setSeen(true);}}/> Conferi os itens no anúncio e não comprei nenhuma destas peças neste ciclo.</label>
      <Draft text={text} disabled={q.total===undefined || !checked}/></Group>
  </div><CommerceSteps/></div>;
}

function Benicio() {
  const [name,setName]=useState("");
  const [rarity,setRarity]=useState<OrderRarity>("Comum");
  const [base,setBase]=useState("");
  const [trades,setTrades]=useState<Trade[]>([]);
  const [verified,setVerified]=useState(false);
  const sequence=useRef(0);
  const quote=benicioQuote(name,rarity,base,trades);
  const update=(key:number,patch:Partial<Trade>)=>setTrades(existing=>existing.map(item=>item.key===key?{...item,...patch}:item));
  const add=()=>setTrades([...trades,{key:sequence.current++,name:"",rarity,consumable:false,spent:false}]);
  const example=()=>{setName("Plate +1");setRarity("Raro");setBase("1500");setTrades([]);setVerified(false);};
  const text=["Lojinha Feliz do Benício",name.trim()+" · "+rarity,"Preço mágico: "+gold(orderPrices[rarity]),"Arma ou armadura base: "+gold(parseGold(base,true)??0),"Subtotal: "+gold(quote.subtotal??0),"Observações: "+(quote.lines.join("; ")||"Sem itens entregues"),"Desconto final: "+quote.percent+"%","Total calculado: "+gold(quote.total??0)].join("\n");
  return <div className="mk-columns"><div className="mk-primary-col">
    <Group title="Tabela do Benício"><p>Benício recebe encomendas de itens mágicos ausentes do estoque atual de Meebo. Armas e armaduras somam o custo normal do equipamento ao preço mágico.</p>
      <img src={pricesImage} className="mk-prices-art" alt="Tabela ilustrada do Benício" width={709} height={228}/>
      <table className="mk-table"><caption className="mk-sr">Preços de encomenda por raridade</caption><thead><tr><th>Raridade da encomenda</th><th>Preço mágico</th></tr></thead><tbody>{orderRarities.map(r=><tr key={r}><th scope="row">{r}</th><td>{gold(orderPrices[r])}</td></tr>)}</tbody></table></Group>
    <Group title="Preparar uma encomenda"><p>Os itens entregues podem ser somados para obter desconto. Cada um deve ter raridade igual ou superior à encomenda. Consumíveis e itens com cargas que não recarregam ficam de fora da troca.</p>
      <details className="mk-rates"><summary>Desconto por item entregue</summary><dl>{rarities.map(r=><div key={r}><dt>{r}</dt><dd>{tradeRates[r]}%</dd></div>)}</dl></details>
      <button type="button" className="mk-example" onClick={example}>Usar exemplo da Plate +1</button>
      <div className="mk-fields2"><label className="mk-field"><span>Item encomendado</span><input value={name} onChange={e=>setName(e.target.value)} placeholder="Nome da peça"/></label>
        <label className="mk-field"><span>Raridade da encomenda</span><select value={rarity} onChange={e=>setRarity(e.target.value as OrderRarity)}>{orderRarities.map(r=><option key={r}>{r}</option>)}</select></label></div>
      <GoldField value={base} onChange={setBase} label="Preço da arma ou armadura base" extra="Deixe em branco para itens sem equipamento base."/>
      {trades.map((trade,i)=><fieldset className="mk-form-box" key={trade.key}><legend>Item entregue {i+1}</legend>
        <div className="mk-fields2"><label className="mk-field"><span>Nome do item</span><input value={trade.name} placeholder="Item oferecido em troca" onChange={e=>update(trade.key,{name:e.target.value})}/></label>
        <label className="mk-field"><span>Raridade do item</span><select value={trade.rarity} onChange={e=>update(trade.key,{rarity:e.target.value as Rarity})}>{rarities.map(r=><option key={r}>{r}</option>)}</select></label></div>
        <label className="mk-check"><input type="checkbox" checked={trade.consumable} onChange={e=>update(trade.key,{consumable:e.target.checked})}/> É consumível</label>
        <label className="mk-check"><input type="checkbox" checked={trade.spent} onChange={e=>update(trade.key,{spent:e.target.checked})}/> Tem cargas que não recarregam</label>
        <button type="button" className="mk-remove" onClick={()=>setTrades(trades.filter(t=>t.key!==trade.key))}><Trash2 size={15}/> Retirar da troca</button></fieldset>)}
      <button className="mk-btn" type="button" onClick={add}><Plus size={15}/> Oferecer item em troca</button>
      <div className="mk-breakdown"><span>Magia e equipamento base <b>{quote.subtotal===undefined?"—":gold(quote.subtotal)}</b></span><span>Desconto após a soma <b>{quote.percent}%</b></span></div>
      <div className="mk-result" aria-live="polite"><span>Total da encomenda</span><strong>{quote.total===undefined?"—":gold(quote.total)}</strong></div>
      {(name.trim()||trades.length>0||verified) && quote.issue && <p className="mk-message" role="status">{quote.issue}</p>}
      <label className="mk-check"><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/> Conferi que a peça está ausente do estoque de Meebo e ainda não fiz encomenda nesta rotação.</label>
      <Draft text={text} disabled={!verified||quote.total===undefined}/></Group>
    </div><CommerceSteps benicio/></div>;
}

function Services({id}: {id:"magius"|"catedral"}) {
  return <div className="mk-service">{id==="magius"?<Group title="O boticário da Custodes"><p>Magius cuida dos assuntos mágicos da guilda. Consulte o Caldeirão no servidor para saber o que está disponível e acertar o atendimento.</p></Group>:
    <Group title="Atendimento da Catedral"><p>A Catedral de Valebris reúne o atendimento, o cemitério e o contador de mortos. Os registros do Bispo Lesão se dividem em dois livros.</p>
      <ul className="mk-service-list"><li><Church/> Atendimento e cemitério</li><li><Archive/> Contador de mortos</li><li><BookOpen/> Primeiro e segundo livros do Bispo Lesão</li></ul><a className="mk-btn" href="#biblioteca/livros"><BookOpen size={16}/> Abrir a biblioteca</a></Group>}
    </div>;
}

export function Market({section}: {section:string}) {
  const id=section.replace(/^#?\/?mercado\/?/, "").replace(/^\//,"");
  const shop=shops.find(entry=>entry.id===id);
  return <section className="wrap market" aria-label="Mercado Valebriano">{!shop?<MarketHome/>:<><Breadcrumb shop={shop}/><BenchHeading shop={shop}/>
    {shop.id==="meebo"?<Meebo/>:shop.id==="benicio"?<Benicio/>:<Services id={shop.id}/>}
    <a className="mk-back" href="#mercado">Voltar aos balcões do mercado</a></>}</section>;
}
