import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";

export const dynamic = "force-dynamic";

const draftKinds = ["regra", "criacao"];
const reportKinds = ["bug", "sugestao"];
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function fail(message: string, status: number) {
  return reply({ error: message }, status);
}

export async function GET(request: Request) {
  const db = env.DB;
  if (!db) return fail("O arquivo da guilda está indisponível.", 503);
  const user = await getChatGPTUser();
  if (!user) return fail("Entre na sua conta para acessar seus registros.", 401);
  const kind = new URL(request.url).searchParams.get("kind") ?? "";
  if (![...draftKinds, ...reportKinds].includes(kind)) return fail("Categoria desconhecida.", 400);
  try {
    if (draftKinds.includes(kind)) {
      const { results } = await db.prepare(
        "SELECT id, title, body, version, updated_at AS date FROM guild_tool_drafts WHERE owner_id = ? AND kind = ? ORDER BY updated_at DESC, id"
      ).bind(user.userId, kind).all();
      return reply({ items: results });
    }
    const { results } = await db.prepare(
      "SELECT id, title, body, created_at AS date FROM guild_tool_reports WHERE owner_id = ? AND kind = ? ORDER BY created_at DESC, id"
    ).bind(user.userId, kind).all();
    return reply({ items: results });
  } catch {
    return fail("Não foi possível consultar seus registros. Tente novamente.", 503);
  }
}

export async function POST(request: Request) {
  const db = env.DB;
  if (!db) return fail("O arquivo da guilda está indisponível.", 503);
  const user = await getChatGPTUser();
  if (!user) return fail("Entre na sua conta para guardar este registro.", 401);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return fail("Envie um registro em formato JSON.", 415);
  }
  const data = await request.json().catch(() => null);
  const input = data as Record<string, unknown> | null;
  if (!input || typeof input !== "object") return fail("Registro inválido.", 400);
  const { id, kind, version } = input;
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (typeof id !== "string" || !uuid.test(id) || typeof kind !== "string" || !title || title.length > 100 || !body || body.length > 6000 ||
    ![...draftKinds, ...reportKinds].includes(kind)) {
    return fail("Preencha o título e o texto dentro dos limites indicados.", 400);
  }
  const date = new Date().toISOString();
  try {
    if (draftKinds.includes(kind)) {
      if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 0) return fail("Versão de rascunho inválida.", 400);
      const stmt = version === 0
        ? db.prepare("INSERT INTO guild_tool_drafts (id, owner_id, kind, title, body, version, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?) ON CONFLICT(id) DO NOTHING").bind(id, user.userId, kind, title, body, date)
        : db.prepare("UPDATE guild_tool_drafts SET title = ?, body = ?, version = version + 1, updated_at = ? WHERE id = ? AND owner_id = ? AND kind = ? AND version = ?").bind(title, body, date, id, user.userId, kind, version);
      const [, snapshot] = await db.batch<Record<string, unknown>>([stmt, db.prepare(
        "SELECT id, title, body, version, updated_at AS date FROM guild_tool_drafts WHERE id = ? AND owner_id = ? AND kind = ?"
      ).bind(id, user.userId, kind)]);
      const row = snapshot.results[0];
      if (!row || row.title !== title || row.body !== body) {
        return fail("O rascunho mudou em outra aba. Recarregue para consultar a versão atual antes de editar.", 409);
      }
      return reply({ item: row });
    }
    const [, snapshot] = await db.batch<Record<string, unknown>>([
      db.prepare("INSERT INTO guild_tool_reports (id, owner_id, kind, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING")
        .bind(id, user.userId, kind, title, body, date),
      db.prepare("SELECT id, title, body, created_at AS date FROM guild_tool_reports WHERE id = ? AND owner_id = ? AND kind = ?")
        .bind(id, user.userId, kind),
    ]);
    const row = snapshot.results[0];
    if (!row || row.title !== title || row.body !== body) return fail("Não foi possível confirmar este envio.", 409);
    return reply({ item: row });
  } catch {
    return fail("Não foi possível guardar o registro. Seu texto continua no formulário.", 503);
  }
}
