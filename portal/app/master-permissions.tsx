"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { KeyRound, RotateCw, ShieldCheck } from "lucide-react";
import type { GuildState } from "./portal-data";
import "./master-permissions.css";

type GuildMember = { id: string; name: string };
type Access = {
  signedIn: boolean;
  role: "player" | "master" | "admin";
  account?: string;
  requested: boolean;
  requestId?: string;
  requests: GuildMember[];
  masters: GuildMember[];
};
type Update =
  | { action: "claim"; invitation: string }
  | { action: "request"; name: string }
  | { action: "approve" | "decline" | "revoke"; id: string };

const inviteKey = "custodes-master-invitation";
const login = "/signin-with-chatgpt?return_to=" + encodeURIComponent("/#mestres/permissoes");

async function loadAccess(update?: Update, signal?: AbortSignal): Promise<Access> {
  const res = await fetch("/api/master-role", {
    method: update ? "POST" : "GET",
    cache: "no-store",
    headers: update ? { "Content-Type": "application/json" } : undefined,
    body: update ? JSON.stringify(update) : undefined,
    signal,
  });
  const body = await res.json().catch(() => null) as (Access & { error?: string }) | null;
  if (!res.ok || !body || typeof body.signedIn !== "boolean" || !Array.isArray(body.requests) || !Array.isArray(body.masters)) {
    throw new Error(typeof body?.error === "string" ? body.error : "Não foi possível consultar as permissões da guilda.");
  }
  return body;
}

export function MasterPermissions({ guild, refresh }: { guild: GuildState | null; refresh: () => Promise<void> }) {
  const [access, setAccess] = useState<Access | null>(null);
  const [invitation, setInvitation] = useState("");
  const [nickname, setNickname] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null);
  const saving = useRef(false);

  function reload() {
    setBusy(true);
    setError("");
    setAttempt(n => n + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadAccess(undefined, controller.signal)
      .then(value => {
        if (controller.signal.aborted) return;
        try { setInvitation(sessionStorage.getItem(inviteKey) || ""); } catch {}
        setAccess(value);
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setAccess(null);
          setError(err instanceof Error ? err.message : "Não foi possível consultar as permissões da guilda.");
        }
      })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [attempt]);

  function forgetInvitation() {
    try { sessionStorage.removeItem(inviteKey); } catch {}
    setInvitation("");
  }

  async function update(payload: Update, success: string) {
    if (saving.current || busy) return;
    saving.current = true;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const updated = await loadAccess(payload);
      setAccess(updated);
      setNotice(success);
      setConfirmRevoke(null);
      if (payload.action === "claim") forgetInvitation();
      void refresh().catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "A alteração não foi concluída.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function requestAccess(event: FormEvent) {
    event.preventDefault();
    if (nickname.trim()) void update({ action: "request", name: nickname.trim() }, "Sua solicitação foi enviada.");
  }

  const account = access?.account || guild?.character?.name;

  return <section className="master-access" aria-labelledby="master-access-heading">
    <h2 id="master-access-heading"><ShieldCheck aria-hidden="true"/>Permissões de mestre</h2>
    {error && <div className="ma-errors" role="alert">{error} {!access && <button type="button" disabled={busy} onClick={reload}>Tentar novamente</button>}</div>}
    {!access && busy && <p role="status">Consultando permissões…</p>}
    {access && !access.signedIn && <div className="ma-block">
      <p>{invitation ? "Entre com a conta que vai administrar a Custodes para ativar o convite." : "Entre com sua conta de jogador para solicitar a função de mestre."}</p>
      <a className="primary action" href={login}>Entrar com ChatGPT</a>
    </div>}
    {access?.signedIn && <>
      {invitation && access.role !== "admin" ? <div className="ma-block ma-invitation">
        <h3><KeyRound aria-hidden="true"/>Convite de administrador</h3>
        {account && <p className="ma-account">Conta em uso <strong>{account}</strong></p>}
        <p>Ao ativar o convite, esta conta poderá aprovar mestres e administrar as permissões da Custodes.</p>
        <div className="ma-actions">
          <button className="primary action" disabled={busy} onClick={() => void update({ action: "claim", invitation }, "Convite ativado. Você já pode administrar as permissões.")}>Ativar convite nesta conta</button>
          <button className="ma-subtle" disabled={busy} onClick={forgetInvitation}>Descartar convite</button>
        </div>
      </div> : access.role === "player" && <div className="ma-block">
        {access.requested ? <>
          <h3>Solicitação em análise</h3>
          <p>A administração recebeu seu pedido de acesso. Você já pode seguir jogando com seus personagens.</p>
          {access.requestId && <p className="ma-code">Código do pedido <code>{access.requestId.slice(0, 8).toUpperCase()}</code></p>}
          <button className="ma-subtle" disabled={busy} onClick={reload}><RotateCw size={15} aria-hidden="true"/>Consultar andamento</button>
        </> : <>
          <p>A função de mestre acrescenta ferramentas de mesa à sua conta de jogador. Seus personagens continuam vinculados a ela.</p>
          <form className="ma-request" onSubmit={requestAccess}>
            <label htmlFor="master-public-name">Apelido na guilda</label>
            <input id="master-public-name" required maxLength={64} value={nickname} onChange={event => setNickname(event.target.value)} aria-describedby="master-public-name-help" />
            <small id="master-public-name-help">A administração usará esse nome para reconhecer seu pedido.</small>
            <button className="primary action" type="submit" disabled={busy || !nickname.trim()}>Solicitar acesso de mestre</button>
          </form>
        </>}
      </div>}
      {access.role === "master" && <div className="ma-block"><h3>Função de mestre ativa</h3><p>Você pode mestrar e jogar pela mesma conta.</p></div>}
      {access.role === "admin" && <div className="ma-admin">
        <div className="ma-admin-top"><p>Você administra o acesso dos mestres da Custodes.</p><button className="ma-subtle" disabled={busy} onClick={reload}><RotateCw size={15} aria-hidden="true"/>Atualizar</button></div>
        <div className="ma-block">
          <h3>Solicitações de acesso</h3>
          {!access.requests.length ? <p>Nenhuma solicitação pendente.</p> : <ul className="ma-list">{access.requests.map(member => <li key={member.id}>
            <span className="ma-member"><strong>{member.name}</strong><small className="ma-code">Pedido <code>{member.id.slice(0, 8).toUpperCase()}</code></small></span>
            <div className="ma-actions">
              <button className="secondary action" disabled={busy} aria-label={"Aprovar solicitação de " + member.name} onClick={() => void update({ action: "approve", id: member.id }, "Acesso de mestre concedido a " + member.name + ".")}>Aprovar</button>
              <button className="ma-subtle" disabled={busy} aria-label={"Recusar solicitação de " + member.name} onClick={() => void update({ action: "decline", id: member.id }, "Solicitação de " + member.name + " recusada.")}>Recusar</button>
            </div>
          </li>)}</ul>}
        </div>
        <div className="ma-block">
          <h3>Mestres autorizados</h3>
          {!access.masters.length ? <p>Nenhum mestre listado.</p> : <ul className="ma-list">{access.masters.map(member => <li key={member.id}>
            <span className="ma-member"><strong>{member.name}</strong><small className="ma-code">Registro <code>{member.id.slice(0, 8).toUpperCase()}</code></small></span>
            {confirmRevoke === member.id ? <div className="ma-confirm">
              <p>Remover a função de mestre de {member.name}? A conta continuará com acesso de jogador.</p>
              <div className="ma-actions">
                <button className="ma-subtle" disabled={busy} onClick={() => setConfirmRevoke(null)}>Cancelar</button>
                <button className="secondary action" disabled={busy} onClick={() => void update({ action: "revoke", id: member.id }, "Função de mestre removida de " + member.name + ".")}>Confirmar remoção</button>
              </div>
            </div> : <button className="ma-subtle" disabled={busy} aria-label={"Remover acesso de mestre de " + member.name} onClick={() => setConfirmRevoke(member.id)}>Remover acesso</button>}
          </li>)}</ul>}
        </div>
      </div>}
    </>}
    {notice && <p className="ma-notice" role="status">{notice}</p>}
  </section>;
}
