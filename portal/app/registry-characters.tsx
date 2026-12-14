"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Archive, BadgeCheck, BookUser, Check, ChevronDown, Feather, Package, Pencil, Plus, Shield, Trash2, UserRound, X } from "lucide-react";
import type { GuildCharacter, GuildState, Rank, VaultItem } from "./portal-data";
import { missions } from "./portal-data";
import { ranks } from "../lib/guild-data";
import { VaultGold } from "./vault-gold";
import { SignInLink, useGuildMutation } from "./dialogs";
import "./registry-characters.css";

type RegistryProps = { guild: GuildState | null; refresh: () => Promise<void> };
type Write = ReturnType<typeof useGuildMutation>["mutate"];

function RegistryGate({ guild, refresh, children, purpose }: RegistryProps & { children: ReactNode; purpose: string }) {
  if (!guild) return <div className="rc-empty"><Archive aria-hidden="true"/><p role="status">Consultando o registro da guilda…</p><button className="rc-button" onClick={() => void refresh()}>Consultar novamente</button></div>;
  if (!guild.signedIn) return <div className="rc-gate"><div className="rc-seal"><Shield aria-hidden="true"/></div><div><h3>Entre na sua conta</h3><p>{purpose}</p></div><SignInLink/></div>;
  return <>{children}</>;
}

function Status({ error, success }: { error: string; success: string }) {
  return <>{error ? <p role="alert" className="rc-message rc-error">{error}</p> : success ? <p role="status" className="rc-message"><Check aria-hidden="true" size={16}/>{success}</p> : null}</>;
}

function CharacterForm({ initial, lockedRank, busy, mutate, close, saved }: {
  initial?: GuildCharacter; lockedRank: boolean; busy: boolean; mutate: Write; close: () => void; saved: (name: string) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [rank, setRank] = useState<Rank>(initial?.rank ?? "Ferro");
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  async function submit(event: FormEvent) {
    event.preventDefault();
    const snapshot = await mutate(initial
      ? { action: "profile", name: name.trim(), rank, characterId: id }
      : { action: "characterAdd", name: name.trim(), rank, id });
    if (snapshot) saved(name.trim());
  }
  return <form className="rc-editor" onSubmit={submit}>
    <div className="rc-editor-heading"><h3>{initial ? "Editar personagem" : "Novo personagem"}</h3><button type="button" className="rc-icon" onClick={close} aria-label="Fechar formulário"><X size={18}/></button></div>
    <div className="rc-fields">
      <label>Nome do personagem<input autoFocus required maxLength={60} value={name} onChange={e => setName(e.target.value)} autoComplete="off"/></label>
      <label>Patente<span className="rc-select"><select disabled={lockedRank} value={rank} onChange={e => setRank(e.target.value as Rank)}>{ranks.map(r => <option key={r}>{r}</option>)}</select><ChevronDown size={15} aria-hidden="true"/></span></label>
    </div>
    {lockedRank && <p className="rc-field-note">A patente fica vinculada à candidatura até sua retirada ou o encerramento da missão.</p>}
    <div className="rc-controls"><button type="submit" className="rc-button rc-primary" disabled={busy || !name.trim()}><Feather/>{busy ? "Salvando…" : initial ? "Salvar alterações" : "Registrar personagem"}</button><button type="button" className="rc-button" onClick={close} disabled={busy}>Cancelar</button></div>
  </form>;
}

export function Characters({ guild, refresh }: RegistryProps) {
  const { state, busy, error, mutate } = useGuildMutation(guild, refresh);
  const [form, setForm] = useState<"new" | GuildCharacter | null>(null);
  const [notice, setNotice] = useState("");
  const forms = state?.characters ?? [];
  const catalog = state?.missions ?? guild?.missions ?? missions;
  const registration = (mission: (typeof catalog)[number]) => mission.myCharacterId ?? state?.registrations[mission.id];
  function edit(value: "new" | GuildCharacter) {
    setNotice("");
    setForm(value);
  }
  return <div className="rc-panel">
    <div className="rc-heading"><div className="rc-heading-title"><BookUser aria-hidden="true"/><h2>Minhas fichas</h2></div>{state?.signedIn && <button className="rc-button rc-primary" disabled={busy || form !== null} onClick={() => edit("new")}><Plus/>Novo personagem</button>}</div>
    <RegistryGate guild={state} refresh={refresh} purpose="Guarde suas fichas e escolha quem leva a cada missão.">
      {form && <CharacterForm key={typeof form === "string" ? "new" : form.id} initial={form === "new" ? undefined : form}
        lockedRank={form !== "new" && catalog.some(m => m.status !== "closed" && registration(m) === form.id)}
        busy={busy} mutate={mutate} close={() => setForm(null)} saved={name => { setForm(null); setNotice("Ficha de " + name + " salva."); }}/>}
      <Status error={error} success={notice}/>
      {forms.length ? <ul className="rc-cards">{forms.map(c => {
        const active = state?.character?.id === c.id;
        const entries = catalog.filter(m => registration(m) === c.id);
        return <li className={"rc-card" + (active ? " is-active" : "")} key={c.id}>
          <div className="rc-card-head"><div className="rc-avatar" aria-hidden="true">{c.name.slice(0,1).toLocaleUpperCase("pt-BR")}</div>
            <div><span className="rc-person-rank"><Shield size={13} aria-hidden="true"/>{c.rank}</span><h3>{c.name}</h3></div>
            {active && <span className="rc-active"><BadgeCheck size={15}/>Ativo</span>}</div>
          <div className="rc-missions">{entries.length ? entries.map(m => <a key={m.id} href={"#missao/" + m.id}>{m.title} · {m.myStatus === "attended" ? "Participou" : m.myStatus === "absent" ? "Ausente" : m.myStatus === "notSelected" ? "Não selecionado" : m.status === "closed" ? "Encerrada" : m.myStatus === "selected" ? "Selecionado" : "Inscrito"}</a>) : <span>Sem inscrições no mural.</span>}</div>
          <div className="rc-card-controls">{!active && <button disabled={busy} className="rc-button" onClick={async () => {
            setNotice(""); if (await mutate({ action: "characterSwitch", id: c.id })) setNotice(c.name + " é seu personagem ativo.");
          }}><UserRound/>Ativar</button>}<button type="button" className="rc-button" disabled={busy} onClick={() => edit(c)}><Pencil/>Editar</button></div>
        </li>;
      })}</ul> : !form && <div className="rc-empty"><BookUser aria-hidden="true"/><h3>Sua primeira ficha</h3><p>Registre o nome e a patente do aventureiro que vai levar para a mesa.</p></div>}
    </RegistryGate>
  </div>;
}

function ItemForm({ initial, mutate, busy, close, saved }: { initial?: VaultItem; mutate: Write; busy: boolean; close: () => void; saved: () => void }) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [name, setName] = useState(initial?.name ?? "");
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 1));
  const [note, setNote] = useState(initial?.note ?? "");
  async function submit(event: FormEvent) {
    event.preventDefault();
    const values = { id, name: name.trim(), quantity: Number(quantity), note: note.trim() };
    const snapshot = await mutate(initial ? { action: "vaultEdit", version: initial.version, ...values } : { action: "vaultAdd", ...values });
    if (snapshot) saved();
  }
  return <form className="rc-editor" onSubmit={submit}>
    <div className="rc-editor-heading"><h3>{initial ? "Ajustar item" : "Guardar item"}</h3><button type="button" className="rc-icon" aria-label="Fechar formulário" onClick={close}><X size={18}/></button></div>
    <div className="rc-fields"><label>Nome do item<input autoFocus maxLength={120} required value={name} onChange={e => setName(e.target.value)}/></label>
      <label>Quantidade<input type="number" required min="1" step="1" value={quantity} onChange={e => setQuantity(e.target.value)}/></label></div>
    <label>Anotações <span className="rc-optional">(opcional)</span><textarea maxLength={1000} rows={2} value={note} onChange={e => setNote(e.target.value)} placeholder="Origem do item, efeitos ou a mesa em que foi obtido"/></label>
    <div className="rc-controls"><button className="rc-button rc-primary" disabled={busy || !name.trim()} type="submit"><Archive/>{busy ? "Salvando…" : initial ? "Salvar alterações" : "Guardar no cofre"}</button><button type="button" className="rc-button" disabled={busy} onClick={close}>Cancelar</button></div>
  </form>;
}

export function Vault({ guild, refresh }: RegistryProps) {
  const { state, busy, error, mutate } = useGuildMutation(guild, refresh);
  const [editing, setEditing] = useState<"new" | VaultItem | null>(null);
  const [retiring, setRetiring] = useState<VaultItem | null>(null);
  const [notice, setNotice] = useState("");
  const items = state?.vault ?? [];
  function edit(item: "new" | VaultItem) {
    setRetiring(null); setNotice(""); setEditing(item);
  }
  async function remove(item: VaultItem) {
    setNotice("");
    if (await mutate({ action: "vaultRemove", id: item.id, version: item.version })) {
      setRetiring(null);
      setNotice(item.name + " saiu do cofre.");
    }
  }
  return <div className="rc-panel">
    <div className="rc-heading"><div className="rc-heading-title"><Archive aria-hidden="true"/><h2>Meu cofre</h2></div>{state?.signedIn && <button className="rc-button rc-primary" disabled={busy || editing !== null} onClick={() => edit("new")}><Plus/>Guardar item</button>}</div>
    <RegistryGate guild={state} refresh={refresh} purpose="Acesse o inventário que seus personagens compartilham. Só você pode consultar e alterar os itens.">
      <p className="rc-caption">Este cofre pertence ao jogador e acompanha todos os seus personagens.</p>
      <VaultGold guild={state}/><h3>Itens guardados</h3>
      {editing && <ItemForm key={typeof editing === "string" ? "new" : editing.id + editing.version} initial={editing === "new" ? undefined : editing}
        busy={busy} mutate={mutate} close={() => setEditing(null)} saved={() => { setEditing(null); setNotice("Inventário atualizado."); }}/>}
      <Status error={error} success={notice}/>
      {items.length ? <ul className="rc-inventory">{items.map(item => <li key={item.id}>
        <div className="rc-item"><Package className="rc-item-icon" aria-hidden="true"/><div className="rc-item-title"><h3>{item.name}</h3>{item.note && <p>{item.note}</p>}</div><span className="rc-quantity" aria-label={"Quantidade " + item.quantity}>{item.quantity.toLocaleString("pt-BR")} un.</span></div>
        {retiring?.id === item.id ? <div className="rc-confirm"><p>Retirar todas as unidades de <strong>{item.name}</strong>?</p><div className="rc-controls"><button className="rc-button" disabled={busy} onClick={() => void remove(retiring)}>Confirmar retirada</button><button className="rc-button" disabled={busy} onClick={() => setRetiring(null)}>Cancelar</button></div></div> :
        <div className="rc-controls"><button className="rc-button" disabled={busy} onClick={() => edit(item)} aria-label={"Ajustar " + item.name}><Pencil/>Ajustar</button><button className="rc-button" disabled={busy} onClick={() => { setEditing(null); setRetiring(item); setNotice(""); }} aria-label={"Retirar " + item.name}><Trash2/>Retirar</button></div>}
      </li>)}</ul> : !editing && <div className="rc-empty"><Archive aria-hidden="true"/><h3>Nenhum item guardado</h3><p>Guarde seu primeiro item com a quantidade e, se quiser, anote de qual missão ele veio.</p></div>}
    </RegistryGate>
  </div>;
}
