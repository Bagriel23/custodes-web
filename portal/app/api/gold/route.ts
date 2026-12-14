import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { ownedCharactersSQL } from '../guild/characters-sql';

export const dynamic = 'force-dynamic';
const pageSize = 25;
const vault = 'cofre';
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const fail = (error: string, status: number) => reply({ error }, status);

// Both reads and conditional writes use the same account-scoped balance calculation.
const balances = `WITH wallets(id,name) AS (
  SELECT 'cofre','Cofre do jogador' UNION ALL SELECT id,name FROM (${ownedCharactersSQL}) WHERE user_id=?1
), balances AS (
  SELECT id,name,(CASE WHEN id='cofre' THEN (SELECT COALESCE(SUM(amount),0) FROM guild_mission_rewards WHERE user_id=?1) ELSE 0 END)
    + (SELECT COALESCE(SUM(amount),0) FROM guild_gold_transfers WHERE owner_id=?1 AND to_id=wallets.id)
    - (SELECT COALESCE(SUM(amount),0) FROM guild_gold_transfers WHERE owner_id=?1 AND from_id=wallets.id) AS balance
  FROM wallets
)`;

function statementList(db: D1Database, owner: string, before: number | null = null, entry: string | null = null) {
  const history = `SELECT * FROM (
    SELECT 'missao:'||mission_id AS id,'reward' AS kind,mission_id AS mission,mission_title AS title,
      character_name AS character,NULL AS source,'Cofre do jogador' AS destination,amount,created_at AS date
      FROM guild_mission_rewards WHERE user_id=?1
    UNION ALL
    SELECT 'repasse:'||id,'transfer',NULL,NULL,NULL,from_name,to_name,amount,created_at FROM guild_gold_transfers WHERE owner_id=?1
  ) ${before === null ? '' : 'WHERE (date,id)<(?2,?3)'} ORDER BY date DESC,id DESC LIMIT ${pageSize + 1}`;
  return [db.prepare(`${balances} SELECT id,name,balance FROM balances ORDER BY id='cofre' DESC,name COLLATE NOCASE,id`).bind(owner),
    db.prepare(history).bind(...(before === null ? [owner] : [owner, before, entry]))];
}
function snapshot(results: D1Result<Record<string, unknown>>[]) {
  const [accounts, entries] = results.slice(-2);
  const history = entries.results.slice(0, pageSize);
  const last = history.at(-1);
  return { wallets: accounts.results, history, next: entries.results.length > pageSize && last ? { before: last.date, entry: last.id } : null };
}
export async function GET(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return fail('Entre na sua conta para consultar o ouro.', 401);
  if (!env.DB) return fail('O cofre está indisponível.', 503);
  const query = new URL(request.url).searchParams;
  const before = query.get('before'), entry = query.get('entry');
  if ((before !== null || entry !== null) && (!before || !/^\d{1,15}$/.test(before) || !entry || entry.length > 300)) return fail('Página do extrato inválida.', 400);
  try { return reply(snapshot(await env.DB.batch(statementList(env.DB, user.userId, before === null ? null : Number(before), entry)))); }
  catch { return fail('Não foi possível consultar o ouro da conta.', 503); }
}
function walletId(input: unknown): input is string {
  return typeof input === 'string' && (input === vault || input === 'principal' || uuid.test(input));
}
export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return fail('Entre na sua conta para mover ouro.', 401);
  if (!env.DB) return fail('O cofre está indisponível.', 503);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return fail('Origem da solicitação inválida.', 403);
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return fail('Envie os dados em JSON.', 415);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') return fail('Repasse inválido.', 400);
  const {id,from,to,amount} = body;
  if (typeof id !== 'string' || !uuid.test(id) || !walletId(from) || !walletId(to) || from === to || typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) return fail('Escolha duas carteiras diferentes e uma quantidade inteira e positiva de PO.', 400);
  const db = env.DB;
  try {
    // The eligibility check and the append share a single SQL statement, including under concurrent transfers.
    const move = db.prepare(`${balances} INSERT INTO guild_gold_transfers(owner_id,id,from_id,to_id,from_name,to_name,amount,created_at)
      SELECT ?1,?2,src.id,dst.id,src.name,dst.name,?5,?6 FROM balances src JOIN balances dst
      WHERE src.id=?3 AND dst.id=?4 AND src.balance>=?5 ON CONFLICT(owner_id,id) DO NOTHING`).bind(user.userId,id,from,to,amount,Date.now());
    const lookup = db.prepare('SELECT from_id,to_id,amount FROM guild_gold_transfers WHERE owner_id=? AND id=?').bind(user.userId,id);
    const rows = await db.batch<Record<string, unknown>>([move,lookup,...statementList(db,user.userId)]);
    const saved = rows[1].results[0];
    if (!saved) return fail('Confira o saldo disponível e se as duas carteiras pertencem a você.', 409);
    if (saved.from_id !== from || saved.to_id !== to || saved.amount !== amount) return fail('Este repasse já foi registrado com outros dados. Atualize seu extrato.', 409);
    return reply(snapshot(rows));
  } catch { return fail('Não foi possível registrar o repasse. Tente novamente.', 503); }
}
