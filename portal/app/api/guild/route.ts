import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { isMissionId, isRank, missionRules, type MissionId } from "../../../lib/guild-data";
import type { GuildAction, GuildCharacter, GuildState, VaultItem } from "../../portal-data";
import { activeCharacterSQL, ownedCharactersSQL } from "./characters-sql";

export const dynamic = "force-dynamic";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function error(message: string, status: number) {
  return json({ error: message }, status);
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isId = (value: unknown): value is string => typeof value === "string" && uuid.test(value);
const isCharacterId = (value: unknown): value is string => value === "principal" || isId(value);
const positiveInt = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value > 0;

function parseAction(body: unknown): GuildAction | null {
  if (typeof body !== "object" || !body) return null;
  const value = body as Record<string, unknown>;
  const name = typeof value.name === "string" ? value.name.trim() : "";
  const { action, rank, id, characterId, quantity, version } = value;
  const note = typeof value.note === "string" ? value.note.trim() : null;
  switch (action) {
    case "profile":
      if (name && name.length <= 60 && isRank(rank) && (characterId === undefined || isCharacterId(characterId))) {
        return { action, name, rank, characterId };
      }
      break;
    case "characterAdd":
      if (isId(id) && name && name.length <= 60 && isRank(rank)) return { action, id, name, rank };
      break;
    case "characterSwitch":
      if (isCharacterId(id)) return { action, id };
      break;
    case "join":
    case "leave":
      if (isMissionId(value.mission) && (characterId === undefined || isCharacterId(characterId))) {
        return { action, mission: value.mission, characterId };
      }
      break;
    case "vaultAdd":
    case "vaultEdit":
      if (!isId(id) || !name || name.length > 120 || note === null || note.length > 1000 || !positiveInt(quantity)) break;
      if (action === "vaultAdd") return { action, id, name, note, quantity };
      if (positiveInt(version)) return { action, id, name, note, quantity, version };
      break;
    case "vaultRemove":
      if (isId(id) && positiveInt(version)) return { action, id, version };
      break;
  }
  return null;
}

function prepareWrite(db: D1Database, user: string, action: GuildAction): D1PreparedStatement[] {
  const q = (sql: string, ...values: (string | number | null)[]) => db.prepare(sql).bind(...values);
  const target = `COALESCE(?, (${activeCharacterSQL}), 'principal')`;
  // A null signup character is the original profile, even after its owner switches.
  const noSignup = `NOT EXISTS (
    SELECT 1 FROM guild_signups s WHERE s.user_id = ? AND COALESCE(s.character_id, 'principal') = ${target}
  )`;
  switch (action.action) {
    case "characterAdd":
      return [
        q(`INSERT INTO guild_characters (user_id, primary_id, name, rank) VALUES (?, ?, ?, ?)
           ON CONFLICT(user_id) DO NOTHING`, user, action.id, action.name, action.rank),
        q(`INSERT INTO guild_companions (user_id, id, name, rank)
           SELECT user_id, ?, ?, ? FROM guild_characters WHERE user_id = ? AND COALESCE(primary_id, 'principal') <> ?
           ON CONFLICT(user_id, id) DO NOTHING`, action.id, action.name, action.rank, user, action.id),
        q("UPDATE guild_characters SET active_id = ? WHERE user_id = ?", action.id, user),
      ];
    case "characterSwitch":
      return [q(`UPDATE guild_characters SET active_id = ? WHERE user_id = ?
           AND EXISTS (SELECT 1 FROM (${ownedCharactersSQL}) WHERE user_id = ? AND id = ?)`, action.id, user, user, action.id)];
    case "profile": {
      const { characterId = null, name, rank } = action;
      return [
        q(`INSERT INTO guild_characters (user_id, name, rank) SELECT ?, ?, ? WHERE ? IS NULL
           ON CONFLICT(user_id) DO NOTHING`, user, name, rank, characterId),
        q(`UPDATE guild_characters SET name = ?, rank = ? WHERE user_id = ?
           AND COALESCE(primary_id, 'principal') = ${target}
           AND (rank = ? OR ${noSignup})`, name, rank, user, characterId, user, rank, user, characterId, user),
        q(`UPDATE guild_companions SET name = ?, rank = ? WHERE user_id = ? AND id = ${target}
           AND (rank = ? OR ${noSignup})`, name, rank, user, characterId, user, rank, user, characterId, user),
      ];
    }
    case "join": {
      const { rank } = missionRules[action.mission as MissionId];
      return [q(`INSERT INTO guild_signups (mission_id, user_id, character_id)
        SELECT ?, user_id, id FROM (${ownedCharactersSQL}) WHERE user_id = ? AND id = ${target} AND rank = ?
        ON CONFLICT(mission_id, user_id) DO NOTHING`, action.mission, user, action.characterId ?? null, user, rank)];
    }
    case "leave":
      return [q(`DELETE FROM guild_signups WHERE user_id = ? AND mission_id = ?
        AND (? IS NULL OR COALESCE(character_id,'principal') = ?)`, user, action.mission, action.characterId ?? null, action.characterId ?? null)];
    case "vaultAdd":
      return [q(`INSERT INTO guild_vault_items (user_id, id, name, quantity, note)
        VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, id) DO NOTHING`, user, action.id, action.name, action.quantity, action.note)];
    case "vaultEdit":
      return [q(`UPDATE guild_vault_items SET name = ?, quantity = ?, note = ?, version = version + 1
        WHERE user_id = ? AND id = ? AND version = ?`, action.name, action.quantity, action.note, user, action.id, action.version)];
    case "vaultRemove":
      return [q("DELETE FROM guild_vault_items WHERE user_id = ? AND id = ? AND version = ?", user, action.id, action.version)];
  }
}

function checkResult(state: GuildState, action: GuildAction) {
  switch (action.action) {
    case "characterAdd":
    case "characterSwitch":
      if (state.character?.id !== action.id) return error("Personagem não encontrado na sua conta.", 404);
      break;
    case "profile": {
      const changed = action.characterId ? state.characters.find(c => c.id === action.characterId) : state.character;
      if (!changed) return error("Personagem não encontrado na sua conta.", 404);
      if (changed.rank !== action.rank) return error("Cancele as inscrições deste personagem antes de mudar de patente.", 409);
      break;
    }
    case "join": {
      const targetId = action.characterId ?? state.character?.id;
      const character = state.characters.find(c => c.id === targetId);
      if (!character) return error("Escolha um personagem da sua conta para entrar na missão.", 409);
      const registered = state.registrations[action.mission];
      if (registered === character.id) break;
      if (registered) return error("Você já se candidatou a esta missão com outro personagem.", 409);
      const { rank } = missionRules[action.mission as MissionId];
      if (character.rank !== rank) return error(`Esta missão exige a patente ${rank}.`, 409);
      return error("Não foi possível registrar a candidatura. Consulte o mural e tente novamente.", 409);
    }
    case "leave":
      if (state.registrations[action.mission]) return error("A inscrição mudou. Consulte o personagem inscrito antes de cancelar.", 409);
      break;
    case "vaultAdd":
    case "vaultEdit": {
      const item = state.vault.find(i => i.id === action.id);
      if (!item) return error("Item não encontrado no seu cofre.", 404);
      if (item.name !== action.name || item.note !== action.note || item.quantity !== action.quantity) {
        return error("O item foi alterado. Confira o registro atualizado antes de salvar.", 409);
      }
      break;
    }
    case "vaultRemove":
      if (state.vault.some(i => i.id === action.id)) return error("O item foi alterado. Confira a quantidade antes de retirar.", 409);
      break;
  }
  return json(state);
}

async function guildResponse(user: string | null, action?: GuildAction) {
  const db = env.DB;
  if (!db) return error("O registro da guilda está indisponível.", 503);

  const counts: Record<string, number> = Object.fromEntries(Object.keys(missionRules).map(id => [id, 0]));
  const readCounts = db.prepare("SELECT mission_id, COUNT(*) AS total FROM guild_signups GROUP BY mission_id");
  const state: GuildState = { signedIn: Boolean(user), character: null, characters: [], joined: [], registrations: {}, vault: [], counts };
  try {
    if (!user) {
      const rows = await readCounts.all<{ mission_id: string; total: number }>();
      for (const row of rows.results) if (isMissionId(row.mission_id)) counts[row.mission_id] = row.total;
      return json(state);
    }
    const statements = [
      ...(action ? prepareWrite(db, user, action) : []),
      readCounts,
      db.prepare(`SELECT id, name, rank, id = (${activeCharacterSQL}) AS active
        FROM (${ownedCharactersSQL}) WHERE user_id = ? ORDER BY name COLLATE NOCASE, id`).bind(user, user),
      db.prepare("SELECT mission_id, COALESCE(character_id, 'principal') AS id FROM guild_signups WHERE user_id = ?").bind(user),
      db.prepare("SELECT id, name, quantity, note, version FROM guild_vault_items WHERE user_id = ? ORDER BY name COLLATE NOCASE, id").bind(user),
    ];
    const [tallies, cast, roster, inventory] = (await db.batch<Record<string, unknown>>(statements)).slice(-4);
    for (const row of tallies.results) if (isMissionId(row.mission_id)) counts[row.mission_id] = Number(row.total);
    for (const row of cast.results) {
      const { active, ...fields } = row;
      const character = fields as GuildCharacter;
      state.characters.push(character);
      if (active) state.character = character;
    }
    state.registrations = Object.fromEntries(roster.results.map(row => [String(row.mission_id), String(row.id)]));
    state.joined = Object.keys(state.registrations);
    state.vault = inventory.results as VaultItem[];
    return action ? checkResult(state, action) : json(state);
  } catch (cause) {
    console.error("Falha ao acessar o registro da guilda.", cause);
    return error("Não foi possível acessar o registro da guilda. Tente novamente.", 503);
  }
}

export async function GET() {
  const user = await getChatGPTUser();
  return guildResponse(user?.userId ?? null);
}

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return error("Entre na sua conta para continuar.", 401);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return error("Envie os dados em formato JSON.", 415);
  const action = parseAction(await request.json().catch(() => null));
  if (!action) return error("Confira os dados enviados e tente novamente.", 400);
  return guildResponse(user.userId, action);
}
