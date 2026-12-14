import { env } from "cloudflare:workers";
import { guildRole } from "../../../lib/master-auth";
import { getChatGPTUser, type ChatGPTUser } from "../../chatgpt-auth";

export const dynamic = "force-dynamic";

function json(body:unknown, status=200) {
  return Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
}
function fail(message:string, status:number) { return json({error:message},status); }

async function snapshot(user:ChatGPTUser|null) {
  const role = await guildRole(user);
  const requests: {id:string;name:string}[] = [];
  const masters: {id:string;name:string}[] = [];
  if (role==="admin" && env.DB) {
    const {results} = await env.DB.prepare("SELECT entry_id AS id, name, role FROM guild_master_roles WHERE role IN ('pending','master') ORDER BY name COLLATE NOCASE")
      .all<{id:string;name:string;role:string}>();
    for (const {id,name,role:listedRole} of results) (listedRole==="pending"?requests:masters).push({id,name});
  }
  const requestId=role==="pending" && user && env.DB
    ? await env.DB.prepare("SELECT entry_id FROM guild_master_roles WHERE user_id=?").bind(user.userId).first<string>("entry_id")
    : undefined;
  return json({requestId,signedIn:!!user,account:user?.email,role:role==="pending"?"player":role,requested:role==="pending",requests,masters});
}

export async function GET() {
  try {return await snapshot(await getChatGPTUser());}
  catch {return fail("Não foi possível consultar as permissões da guilda.",503);}
}

async function validInvitation(token:unknown) {
  if (typeof token!=="string" || !/^[a-f0-9]{64}$/.test(token) || !env.CUSTODES_ADMIN_INVITE_HASH) return false;
  const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
  const hex=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
  return hex===env.CUSTODES_ADMIN_INVITE_HASH;
}

export async function POST(request:Request) {
  const user=await getChatGPTUser();
  if (!user) return fail("Entre com ChatGPT para continuar.",401);
  const db=env.DB;
  if (!db) return fail("O registro de permissões está indisponível.",503);
  const origin=request.headers.get("origin");
  if (origin && origin!==new URL(request.url).origin) return fail("Origem inválida.",403);
  if (request.headers.get("content-type")?.split(";")[0].trim()!=="application/json") return fail("Envie os dados em JSON.",415);
  const body=await request.json().catch(()=>null) as Record<string,unknown>|null;
  if (!body || typeof body!=="object") return fail("Dados inválidos.",400);
  try {
    if (body.action==="claim") {
      if (!await validInvitation(body.invitation)) return fail("O convite de ativação é inválido.",403);
      const result=await db.prepare(`
        INSERT INTO guild_master_roles (user_id,entry_id,name,role)
        SELECT ?, 'guild-administrator', ?, 'admin'
        WHERE NOT EXISTS (SELECT 1 FROM guild_master_roles WHERE entry_id='guild-administrator')
        ON CONFLICT(user_id) DO UPDATE SET entry_id=excluded.entry_id, role='admin'
      `).bind(user.userId,user.fullName?.slice(0,64)||"Administração da Custodes").run();
      if (!result.meta.changes && await guildRole(user)!=="admin") return fail("Este convite já foi utilizado.",409);
    } else if (body.action==="request") {
      const name=typeof body.name==="string"?body.name.trim():"";
      if (name.length<1 || name.length>64) return fail("Informe seu nome de jogador, com até 64 caracteres.",400);
      await db.prepare(`INSERT INTO guild_master_roles (user_id,entry_id,name,role) VALUES (?, ?, ?, 'pending')
        ON CONFLICT(user_id) DO UPDATE SET name=excluded.name WHERE guild_master_roles.role='pending'`)
        .bind(user.userId,crypto.randomUUID(),name).run();
    } else if (body.action==="approve" || body.action==="decline" || body.action==="revoke") {
      if (await guildRole(user)!=="admin") return fail("Só a administração pode alterar acessos de mestre.",403);
      if (typeof body.id!=="string" || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(body.id)) return fail("Selecione uma conta válida.",400);
      if (body.action==="approve") {
        const result=await db.prepare("UPDATE guild_master_roles SET role='master' WHERE entry_id=? AND role='pending'").bind(body.id).run();
        if (!result.meta.changes) return fail("A solicitação já foi atualizada. Confira a lista.",409);
      } else {
        const result=await db.prepare("DELETE FROM guild_master_roles WHERE entry_id=? AND role=?").bind(body.id,body.action==="revoke"?"master":"pending").run();
        if (!result.meta.changes) return fail("O acesso já foi atualizado. Confira a lista.",409);
      }
    } else return fail("Ação desconhecida.",400);
    return await snapshot(user);
  } catch {return fail("Não foi possível atualizar a permissão. Tente novamente.",503);}
}
