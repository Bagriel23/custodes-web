import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { isGuildMaster } from "../../../lib/master-auth";
import { isRank } from "../../../lib/guild-data";
import { activeCharacterSQL, ownedCharactersSQL } from "../guild/characters-sql";
import { demos, listMissions, ownerCanManage, readMission } from "./read";

export const dynamic="force-dynamic";
type Payload=Record<string,unknown>;
const isUUID=(v:unknown):v is string=>typeof v==="string" && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(v);
const integer=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v);
class InputError extends Error {
  constructor(message:string, public status=400) { super(message); }
}
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
function failure(e:unknown) {
  if(e instanceof InputError)return json({error:e.message},e.status);
  console.error("Falha no registro de missões.",e);
  return json({error:"Não foi possível consultar as missões. Tente novamente."},503);
}
function field(p:Payload,key:string,limit:number,required=false) {
  const raw=p[key];
  if(raw===undefined && !required)return "";
  if(typeof raw!=="string" || raw.trim().length>limit || (required&&!raw.trim()))throw new InputError("Confira os campos da convocação.");
  return raw.trim();
}
function database() {
  if(!env.DB)throw new InputError("O mural está indisponível.",503);
  return env.DB;
}

export async function GET(request:Request) {
  try{
    const user=await getChatGPTUser(), db=database(), id=new URL(request.url).searchParams.get("id");
    if(id!==null){
      if(!id)throw new InputError("Informe a missão.");
      const result=await readMission(db,user?.userId??null,id);
      if(!result)throw new InputError("Missão não encontrada.",404);
      return json(result);
    }
    const [missions,isMaster]=await Promise.all([listMissions(db,user?.userId??null),isGuildMaster(user)]);
    return json({missions,isMaster});
  }catch(e){return failure(e);}
}

async function create(db:D1Database,user:string,p:Payload) {
  const {id,rank,capacity}=p, minimum=p.minimum??1;
  if(!isUUID(id)||!isRank(rank)||!integer(capacity)||!integer(minimum)||minimum<1||capacity<minimum)throw new InputError("Confira a patente e o intervalo de jogadores.");
  const title=field(p,"title",160,true),summary=field(p,"summary",5000,true);
  const tags=p.tags??[];
  if(!Array.isArray(tags)||tags.length>12||!tags.every(t=>typeof t==="string" && t.trim() && t.trim().length<=80))throw new InputError("Confira as etiquetas da convocação.");
  const fields=[id,user,title,rank,minimum,capacity,field(p,"brooch",160),field(p,"schedule",160),field(p,"masterName",160),
    field(p,"patron",160),field(p,"signedNote",500),field(p,"location",160),field(p,"kind",160),JSON.stringify(tags.map(t=>t.trim())),
    summary,field(p,"brief",5000)||summary,Date.now()];
  await db.prepare(`INSERT INTO guild_missions (id,owner_id,title,rank,minimum,capacity,brooch,schedule,master_name,patron,
    signed_note,location,kind,tags,summary,brief,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS
    (SELECT 1 FROM guild_master_roles WHERE user_id=? AND role IN ('master','admin'))
    ON CONFLICT(id) DO NOTHING`).bind(...fields,user).run();
  const mission=await readMission(db,user,id);
  if(!mission?.mission.owned)throw new InputError("Já existe uma convocação com este identificador.",409);
  return mission;
}

async function applyOrLeave(db:D1Database,user:string,id:string,p:Payload) {
  const characterId=p.characterId??null;
  if(characterId!==null && characterId!=="principal" && !isUUID(characterId))throw new InputError("Selecione uma ficha válida.");
  const demo=demos.find(m=>m.id===id);
  const q=(sql:string,...args:(string|number|null)[])=>db.prepare(sql).bind(...args);
  const chosen=`COALESCE(?,(${activeCharacterSQL}))`;
  const apply=p.action==="apply";
  if(demo){
    if(apply){
      await q(`INSERT INTO guild_signups(mission_id,user_id,character_id) SELECT ?,user_id,id FROM (${ownedCharactersSQL})
        WHERE user_id=? AND id=${chosen} AND rank=? ON CONFLICT(mission_id,user_id) DO NOTHING`,
        id,user,characterId,user,demo.rank).run();
    }else{
      await q("DELETE FROM guild_signups WHERE mission_id=? AND user_id=? AND (? IS NULL OR COALESCE(character_id,'principal')=?)",id,user,characterId,characterId).run();
    }
  }else if(apply){
    const candidateId=crypto.randomUUID();
    await db.batch([
      q(`INSERT INTO guild_mission_candidates(id,mission_id,user_id,character_id,name,rank)
        SELECT ?,m.id,c.user_id,c.id,c.name,c.rank FROM guild_missions m JOIN (${ownedCharactersSQL}) c ON c.rank=m.rank
        WHERE m.id=? AND m.stage='open' AND c.user_id=? AND c.id=${chosen}
        ON CONFLICT(mission_id,user_id) DO NOTHING`,candidateId,id,user,characterId,user),
      q(`INSERT INTO guild_signups(mission_id,user_id,character_id) SELECT mission_id,user_id,character_id FROM guild_mission_candidates
        WHERE id=? ON CONFLICT(mission_id,user_id) DO NOTHING`,candidateId),
    ]);
  }else{
    const canLeave=`mission_id=? AND user_id=? AND (? IS NULL OR character_id=?)
      AND EXISTS(SELECT 1 FROM guild_missions m WHERE m.id=? AND m.stage='open')`;
    await db.batch([
      q(`DELETE FROM guild_signups WHERE mission_id=? AND user_id=?
        AND EXISTS(SELECT 1 FROM guild_mission_candidates WHERE ${canLeave})`,id,user,id,user,characterId,characterId,id),
      q(`DELETE FROM guild_mission_candidates WHERE ${canLeave}`,id,user,characterId,characterId,id),
    ]);
  }
  const detail=await readMission(db,user,id);
  if(!detail)throw new InputError("Missão não encontrada.",404);
  if(apply && detail.myApplication && (characterId===null || characterId===detail.mission.myCharacterId))return detail;
  if(detail.mission.stage!=="open")throw new InputError("O período de candidaturas desta missão terminou.",409);
  if(apply && detail.myApplication)throw new InputError("Você já se candidatou com outro personagem.",409);
  if(apply)throw new InputError(`Escolha uma ficha sua de patente ${detail.mission.rank} para se candidatar.`,409);
  if(detail.myApplication)throw new InputError("A candidatura pertence a outro personagem da sua conta.",409);
  return detail;
}

function candidateIds(value:unknown,empty:boolean) {
  if(!Array.isArray(value)||(!empty&&!value.length)||!value.every(isUUID) || new Set(value).size!==value.length) {
    throw new InputError("Confira os personagens marcados na lista.");
  }
  return value as string[];
}

async function manage(db:D1Database,user:string,id:string,p:Payload) {
  const closing=p.action==="close";
  const before=await readMission(db,user,id);
  if(!before)throw new InputError("Missão não encontrada.",404);
  if(!before.mission.owned || before.mission.demo)throw new InputError("Apenas o mestre desta convocação pode gerenciá-la.",403);
  const version=p.version, ids=candidateIds(p.candidateIds,closing);
  if(!integer(version)||version<1)throw new InputError("Atualize a convocação antes de continuar.",409);
  const reward=closing?p.rewardPO:0;
  if(!integer(reward)||reward<0 || !Number.isSafeInteger(ids.length*reward))throw new InputError("Informe o valor inteiro de PO por participante presente.");
  const note=closing?field(p,"closeNote",5000):"";
  const op=crypto.randomUUID(), idsJSON=JSON.stringify(ids);
  const q=(sql:string,...args:(string|number|null)[])=>db.prepare(sql).bind(...args);
  const guard=`EXISTS (SELECT 1 FROM guild_missions WHERE id=? AND operation=?)`;
  const sqlStage=closing?"stage='selected'":"stage IN ('open','selected')";
  const assigned=closing?" AND c.selected=1":"";
  const statements=[q(`UPDATE guild_missions AS m SET stage=?,version=version+1,operation=?,reward_po=?,close_note=?
    WHERE m.id=? AND (${ownerCanManage}) AND version=? AND ${sqlStage}
    AND NOT EXISTS (SELECT 1 FROM json_each(?) j WHERE NOT EXISTS (
      SELECT 1 FROM guild_mission_candidates c WHERE c.id=j.value AND c.mission_id=m.id${assigned}))`,
    closing?"closed":"selected",op,closing?reward:null,note,id,user,version,idsJSON)];
  if(!closing){
    statements.push(q(`UPDATE guild_mission_candidates SET selected=(id IN (SELECT value FROM json_each(?)))
      WHERE mission_id=? AND ${guard}`,idsJSON,id,id,op));
  }else{
    statements.push(
      q(`UPDATE guild_mission_candidates SET attended=(id IN (SELECT value FROM json_each(?))),
        name=COALESCE((SELECT p.name FROM (${ownedCharactersSQL}) p WHERE p.user_id=guild_mission_candidates.user_id
          AND p.id=guild_mission_candidates.character_id),name)
        WHERE mission_id=? AND ${guard}`,idsJSON,id,id,op),
      q(`INSERT INTO guild_mission_rewards(mission_id,user_id,character_id,character_name,mission_title,amount,created_at)
        SELECT m.id,c.user_id,c.character_id,c.name,m.title,m.reward_po,?
        FROM guild_mission_candidates c JOIN guild_missions m ON c.mission_id=m.id
        WHERE m.id=? AND m.operation=? AND c.selected=1 AND c.attended=1 AND m.reward_po>0`,Date.now(),id,op),
      q(`DELETE FROM guild_signups WHERE mission_id=? AND ${guard}`,id,id,op),
    );
  }
  const result=await db.batch(statements);
  const after=await readMission(db,user,id);
  if(!after)throw new InputError("Missão não encontrada.",404);
  if(!result[0].meta.changes){
    // An identical retry is successful without applying any second ledger entry.
    const finished=after.mission.stage===(closing?"closed":"selected");
    const actual=after.candidates.filter(c=>closing?c.attended:c.selected);
    const exact=actual.length===ids.length && actual.every(c=>ids.includes(c.id));
    if(finished && exact && (!closing || (reward===after.mission.rewardPO && note===after.mission.closeNote)))return after;
    throw new InputError("A convocação mudou ou a lista contém um personagem inelegível. Atualize antes de continuar.",409);
  }
  return after;
}

export async function POST(request:Request) {
  try{
    const user=await getChatGPTUser();
    if(!user)throw new InputError("Entre na sua conta para continuar.",401);
    const origin=request.headers.get("origin");
    if(origin && origin!==new URL(request.url).origin)throw new InputError("Origem da solicitação inválida.",403);
    if(request.headers.get("Content-Type")?.split(";")[0].trim()!=="application/json")throw new InputError("Envie os dados em formato JSON.",415);
    const input:unknown=await request.json().catch(()=>null);
    if(typeof input!=="object"||!input || Array.isArray(input))throw new InputError("Confira os dados enviados.");
    const p=input as Payload, db=database();
    if(["create","select","close"].includes(String(p.action)) && !(await isGuildMaster(user)))throw new InputError("Esta ação requer o acesso de mestre.",403);
    if(p.action==="create")return json(await create(db,user.userId,p));
    const id=p.missionId;
    if(typeof id!=="string" || (!isUUID(id)&&!demos.some(m=>m.id===id)))throw new InputError("Missão não encontrada.",404);
    if(p.action==="apply" || p.action==="leave")return json(await applyOrLeave(db,user.userId,id,p));
    if(p.action==="select" || p.action==="close")return json(await manage(db,user.userId,id,p));
    throw new InputError("Ação desconhecida.");
  }catch(e){return failure(e);}
}
