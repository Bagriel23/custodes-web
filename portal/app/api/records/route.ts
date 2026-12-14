import { env } from 'cloudflare:workers';
import { mediaPath, readForm, readImage } from './media';
import { getChatGPTUser } from '../../chatgpt-auth';
import { ownedCharactersSQL } from '../guild/characters-sql';

export const dynamic = 'force-dynamic';

const categories = ['feed', 'album', 'diarios', 'memes'];
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;


function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}
function fail(error: string, status: number) { return reply({ error }, status); }

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const imageId = params.get('image');
  if (imageId) {
    if (!uuid.test(imageId)) return fail('Imagem inválida.', 400);
    if (!env.DB || !env.BUCKET) return fail('O álbum está indisponível.', 503);
    try {
      const published = await env.DB.prepare('SELECT 1 FROM guild_records WHERE image_id = ? LIMIT 1').bind(imageId).first();
      if (!published) return fail('Imagem não encontrada.', 404);
      const object = await env.BUCKET.get(mediaPath(imageId));
      if (!object) return fail('Imagem não encontrada.', 404);
      return new Response(object.body, { headers: {
        'content-type': object.httpMetadata?.contentType || 'application/octet-stream',
        'content-length': String(object.size), 'cache-control': 'public, max-age=300',
        'etag': object.httpEtag, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox",
        'cross-origin-resource-policy': 'same-origin',
      } });
    } catch { return fail('Não foi possível carregar a imagem.', 503); }
  }
  const category = params.get('category');
  const mine = params.get('mine') === '1';
  const by = params.get('by');
  const character = params.get('character');
  const cursor = params.get('after');
  const limit = params.get('preview') === '1' ? 3 : 12;
  if ((category && !categories.includes(category)) || (by && !uuid.test(by)) || (character && !uuid.test(character))) return fail('Filtro de registros inválido.', 400);
  const user = await getChatGPTUser();
  if (mine && !user) return fail('Entre na sua conta para ver seus registros.', 401);
  const conditions: string[] = [];
  const values: (string | number)[] = [];
  if (category && category !== 'feed') { conditions.push('r.kind = ?'); values.push(category); }
  if (mine && user) { conditions.push('r.owner_id = ?'); values.push(user.userId); }
  if (by) {
    conditions.push('r.owner_id = (SELECT owner_id FROM guild_records WHERE id = ?)');
    values.push(by);
  }
  if (character) {
    conditions.push('(r.owner_id, r.character_id) = (SELECT owner_id, character_id FROM guild_records WHERE id = ?)');
    values.push(character);
  }
  if (cursor) {
    const [time, id] = cursor.split(':');
    if (!/^\d{1,14}$/.test(time) || !uuid.test(id || '')) return fail('Página de registros inválida.', 400);
    conditions.push('(r.created_at, r.id) < (?, ?)');
    values.push(Number(time), id);
  }
  if (!env.DB) return fail('O arquivo de registros está indisponível.', 503);
  try {
    const { results } = await env.DB.prepare(`SELECT r.id, r.author_name AS authorName, r.character_name AS characterName,
      CASE WHEN r.owner_id = ? THEN r.character_id END AS ownCharacterId,
      CASE WHEN r.owner_id = ? THEN 1 ELSE 0 END AS mine, r.kind, r.title, r.body, CASE WHEN r.image_id IS NOT NULL THEN '/api/records?image=' || r.image_id END AS imageUrl,
      r.created_at AS createdAt, r.updated_at AS updatedAt FROM guild_records r
      ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}
      ORDER BY r.created_at DESC, r.id DESC LIMIT ?`).bind(user?.userId ?? null, user?.userId ?? null, ...values, limit + 1).all();
    const posts = results.slice(0, limit);
    const last = posts.at(-1);
    return reply({ posts, after: results.length > limit && last ? `${last.createdAt}:${last.id}` : null });
  } catch { return fail('Não foi possível consultar os registros da guilda.', 503); }
}

async function cleanup(id: string | null) {
  if (id && env.BUCKET) await env.BUCKET.delete(mediaPath(id)).catch(() => console.error('Falha ao remover mídia de um registro.'));
}

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return fail('Entre na sua conta para publicar.', 401);
  if (request.headers.get('origin') && request.headers.get('origin') !== new URL(request.url).origin) return fail('Origem da solicitação inválida.', 403);
  if (!env.DB) return fail('O arquivo de registros está indisponível.', 503);
  const db = env.DB;
  let form: FormData;
  try { form = await readForm(request); } catch (cause) { return fail(cause instanceof Error ? cause.message : 'Confira o formulário.', 400); }
  const field = (key: string) => { const value = form.get(key); return typeof value === 'string' ? value.trim() : ''; };
  const id = field('id'), action = field('action');
  if (!uuid.test(id) || !['create', 'edit', 'delete'].includes(action)) return fail('Registro inválido.', 400);
  let uploaded: string | null = null;
  try {
    const stored = await db.prepare('SELECT image_id, updated_at FROM guild_records WHERE id = ? AND owner_id = ?').bind(id, user.userId).first<{ image_id: string | null; updated_at: number }>();
    if (action === 'create' && stored) return reply({ ok: true });
    if (action !== 'create' && !stored) return fail('Registro não encontrado na sua conta.', 404);
    const version = Number(field('version'));
    if (stored && stored.updated_at !== version) return fail('Este registro mudou desde que você o abriu. Recarregue a lista antes de editar.', 409);
    if (action === 'delete') {
      const result = await db.prepare('DELETE FROM guild_records WHERE id = ? AND owner_id = ? AND updated_at = ?').bind(id, user.userId, version).run();
      if (!result.meta.changes) return fail('O registro foi alterado durante a operação.', 409);
      await cleanup(stored!.image_id);
      return reply({ ok: true });
    }
    const kind = field('kind'), title = field('title'), body = field('body'), authorName = field('authorName');
    const characterId = field('characterId') || null;
    const file = form.get('image');
    const image = file && typeof file !== 'string' && file.size > 0 ? file : null;
    let imageId = field('removeImage') === '1' ? null : stored?.image_id ?? null;
    if (!categories.includes(kind) || !title || title.length > 100 || !authorName || authorName.length > 60 || body.length > 3000 || (!body && !image && !imageId)) return fail('Confira a assinatura, o título e o conteúdo do registro.', 400);
    if (kind === 'album' && !image && !imageId) return fail('Inclua uma imagem para publicar no álbum.', 400);
    let characterName = null;
    if (characterId) {
      const owned = await db.prepare(`SELECT name FROM (${ownedCharactersSQL}) WHERE user_id = ? AND id = ?`).bind(user.userId, characterId).first<{ name: string }>();
      if (!owned) return fail('Escolha um personagem cadastrado na sua conta.', 400);
      characterName = owned.name;
    }
    if (image) {
      if (!env.BUCKET) return fail('O envio de imagens está indisponível.', 503);
      let asset;
      try { asset = await readImage(image); } catch (cause) { return fail(cause instanceof Error ? cause.message : 'Imagem inválida.', 400); }
      uploaded = crypto.randomUUID();
      await env.BUCKET.put(mediaPath(uploaded), asset.buffer, { httpMetadata: { contentType: asset.type } });
      imageId = uploaded;
    }
    const now = stored ? Math.max(Date.now(), stored.updated_at + 1) : Date.now();
    if (action === 'edit') {
      const result = await db.prepare(`UPDATE guild_records SET author_name = ?, character_id = ?, character_name = ?, kind = ?,
        title = ?, body = ?, image_id = ?, updated_at = ? WHERE id = ? AND owner_id = ? AND updated_at = ?`).bind(authorName, characterId, characterName, kind, title, body, imageId, now, id, user.userId, version).run();
      if (!result.meta.changes) { await cleanup(uploaded); return fail('O registro foi alterado durante a operação.', 409); }
      if (imageId !== stored!.image_id) await cleanup(stored!.image_id);
      return reply({ ok: true });
    }
    const result = await db.prepare(`INSERT INTO guild_records (id, owner_id, author_name, character_id, character_name, kind, title, body, image_id, created_at, updated_at)
      SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (SELECT count(*) FROM guild_records WHERE owner_id = ? AND created_at > ?) < 12
      ON CONFLICT (id) DO NOTHING`).bind(id, user.userId, authorName, characterId, characterName, kind, title, body, imageId, now, now, user.userId, now - 3_600_000).run();
    if (result.meta.changes) return reply({ ok: true }, 201);
    await cleanup(uploaded);
    const duplicate = await db.prepare('SELECT 1 FROM guild_records WHERE id = ? AND owner_id = ?').bind(id, user.userId).first();
    return duplicate ? reply({ ok: true }) : fail('Você já publicou vários registros nesta hora. Tente novamente mais tarde.', 429);
  } catch {
    // A network failure may arrive after D1 commits. Keep referenced assets intact.
    if (uploaded) {
      const attached = await db.prepare('SELECT 1 FROM guild_records WHERE image_id = ?').bind(uploaded).first().catch(() => true);
      if (!attached) await cleanup(uploaded);
    }
    return fail('Não foi possível salvar a alteração. Tente novamente.', 503);
  }
}
