"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeftRight, Coins, ScrollText } from 'lucide-react';
import type { GuildState } from './portal-data';
import './vault-gold.css';

type Wallet = { id: string; name: string; balance: number };
type Entry = { id: string; kind: 'reward' | 'transfer'; mission: string | null; title: string | null; character: string | null; source: string | null; destination: string; amount: number; date: number };
type Snapshot = { wallets: Wallet[]; history: Entry[]; next: { before: number; entry: string } | null };
const gold = (n: number) => `${n.toLocaleString('pt-BR')} PO`;
const date = new Intl.DateTimeFormat('pt-BR',{ day:'2-digit',month:'short',year:'numeric',timeZone:'America/Manaus' });
async function readSnapshot(response: Response): Promise<Snapshot> {
  const data = await response.json() as Snapshot & {error?: string};
  if (!response.ok) throw new Error(data.error || 'O cofre está indisponível.');
  return data;
}
function MoveGold({wallets, done, cancel}:{wallets: Wallet[]; done: (data:Snapshot) => void; cancel: () => void}) {
  const firstWithGold = wallets.find(w => w.balance > 0) ?? wallets[0];
  const [from,setFrom] = useState(firstWithGold.id);
  const [to,setTo] = useState(wallets.find(w => w.id !== firstWithGold.id)?.id ?? '');
  const [amount,setAmount] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const request = useRef<{ inputs:string; id:string } | null>(null);
  const available = wallets.find(w => w.id === from)?.balance ?? 0;
  async function submit(event:FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    const inputs=JSON.stringify([from,to,Number(amount)]);
    if (request.current?.inputs !== inputs) request.current={inputs,id:crypto.randomUUID()};
    try {
      const response=await fetch('/api/gold',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:request.current.id,from,to,amount:Number(amount)})});
      done(await readSnapshot(response));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível mover o ouro.'); }
    finally { setBusy(false); }
  }
  return <form className="rc-editor vg-form" onSubmit={submit}><h4>Mover ouro entre suas carteiras</h4><div className="vg-fields">
    <label>Origem<select value={from} onChange={e => {const value=e.target.value;setFrom(value);if(to===value)setTo(from);}}>{wallets.map(w=><option key={w.id} value={w.id}>{w.name} · {gold(w.balance)}</option>)}</select></label>
    <label>Destino<select value={to} onChange={e => setTo(e.target.value)}>{wallets.filter(w=>w.id!==from).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
    <label>Quantidade (PO)<input type="number" inputMode="numeric" min="1" max={available} step="1" value={amount} required onChange={e=>setAmount(e.target.value)}/></label>
    </div><p className="rc-field-note">A carteira de origem tem {gold(available)} disponíveis.</p>
    {error&&<p role="alert" className="rc-message rc-error">{error}</p>}<div className="rc-controls"><button className="rc-button rc-primary" disabled={busy || !to || !Number.isSafeInteger(Number(amount)) || Number(amount)<=0 || Number(amount)>available}>{busy?'Movendo…':'Confirmar repasse'}</button><button type="button" className="rc-button" disabled={busy} onClick={cancel}>Cancelar</button></div></form>;
}
export function VaultGold({guild}:{guild: GuildState|null}) {
  const [state,setState]=useState<Snapshot|null>(null);
  const [error,setError]=useState('');
  const [moving,setMoving]=useState(false);
  const [loading,setLoading]=useState(false);
  const [notice,setNotice]=useState('');
  const seq=useRef(0);
  const signedIn=Boolean(guild?.signedIn);
  const load=useCallback(async(next:Snapshot['next']=null)=>{
    const version=++seq.current;
    setLoading(true);setError('');
    try {
      const query=next?'?'+new URLSearchParams({before:String(next.before),entry:next.entry}):'';
      const data=await readSnapshot(await fetch('/api/gold'+query,{cache:'no-store'}));
      if(version===seq.current)setState(old=>next&&old?{...data,history:[...old.history,...data.history]}:data);
    }catch(cause){if(version===seq.current)setError(cause instanceof Error?cause.message:'Não foi possível consultar o cofre.');}
    finally{if(version===seq.current)setLoading(false);}
  },[]);
  useEffect(() => {
    if (!signedIn) return;
    const request = new AbortController();
    const version = ++seq.current;
    fetch('/api/gold', {cache:'no-store', signal:request.signal}).then(readSnapshot)
      .then(data => { if (version === seq.current) setState(data); })
      .catch(cause => { if (!request.signal.aborted && version === seq.current) setError(cause instanceof Error ? cause.message : 'Não foi possível consultar o cofre.'); });
    return () => request.abort();
  }, [signedIn]);
  if(!signedIn)return null;
  const cofre=state?.wallets.find(w=>w.id==='cofre');
  const characters=state?.wallets.filter(w=>w.id!=='cofre')??[];
  return <section className="vg-panel" aria-labelledby="vg-title"><div className="vg-head"><div><h3 id="vg-title"><Coins size={22}/>Ouro do jogador</h3><p>Cada participante presente recebe no cofre a recompensa integral definida pelo mestre.</p></div>
    {state&&characters.length>0&&!moving&&<button className="rc-button" disabled={!state.wallets.some(w=>w.balance>0)} onClick={()=>{setMoving(true);setNotice('');}}><ArrowLeftRight/>Mover ouro</button>}</div>
    {error&&<p className="rc-message rc-error" role="alert">{error} <button type="button" className="rc-button" disabled={loading} onClick={()=>void load()}>Consultar novamente</button></p>}
    {!state&&!error&&<p role="status">Consultando saldo…</p>}
    {state&&<><div className="vg-summary"><div><small>Disponível no cofre</small><strong>{gold(cofre?.balance??0)}</strong></div><div><small>Com seus personagens</small><strong>{gold(characters.reduce((sum,w)=>sum+w.balance,0))}</strong></div></div>
      {characters.length>0&&<ul className="vg-wallets">{characters.map(w=><li key={w.id}><span>{w.name}</span><b>{gold(w.balance)}</b></li>)}</ul>}
      {moving&&<MoveGold wallets={state.wallets} cancel={()=>setMoving(false)} done={data=>{seq.current++;setState(data);setLoading(false);setError('');setMoving(false);setNotice('Repasse registrado no extrato.');}}/>}
      {notice&&<p className="rc-message" role="status">{notice}</p>}
      <div className="vg-history-head"><h4><ScrollText size={17}/>Extrato de ouro</h4><button type="button" disabled={loading} onClick={()=>void load()}>{loading?'Consultando…':'Atualizar'}</button></div>
      {state.history.length>0?<ol className="vg-history">{state.history.map(item=><li key={item.id}><div><strong>{item.kind==='reward'?<a href={'#missao/'+item.mission}>{item.title}</a>:'Repasse entre carteiras'}</strong><span>{item.kind==='reward'?`${item.character} participou · Crédito no cofre`:`${item.source} → ${item.destination}`}</span></div><div><b>{item.kind==='reward'?'+':''}{gold(item.amount)}</b><time dateTime={new Date(item.date).toISOString()}>{date.format(item.date)}</time></div></li>)}</ol>:<p className="vg-empty">Seu extrato ainda não tem recompensas ou repasses.</p>}
      {state.next&&<button className="rc-button" disabled={loading} onClick={()=>void load(state.next)}>Ver movimentos anteriores</button>}
    </>}
  </section>;
}
