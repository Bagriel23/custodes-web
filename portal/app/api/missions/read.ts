import { missions } from "../../portal-data";
import type { Rank } from "../../../lib/guild-data";
import { ownedCharactersSQL } from "../guild/characters-sql";
import type { Candidate, MissionDetail, MissionEntry } from "./types";

export const demos = missions.filter(m => ["entre-cercas","bala-agulha","ultima-costura"].includes(m.id));
// Evaluated in the same D1 snapshot as the roster, including after a role is revoked.
export const ownerCanManage = `m.owner_id = ? AND EXISTS (
  SELECT 1 FROM guild_master_roles r WHERE r.user_id=m.owner_id AND r.role IN ('master','admin')
)`;
const levels: Record<Rank,string> = { Ferro:"1–5", Bronze:"5–9", Prata:"9–13", Ouro:"13–17", Platina:"17–20" };
type Row = {
  id:string; title:string; rank:Rank; minimum:number; capacity:number; brooch:string;
  schedule:string; master_name:string; patron:string; signed_note:string; location:string;
  kind:string; tags:string; summary:string; brief:string; stage:MissionEntry["stage"]; version:number;
  reward_po:number|null; close_note:string; owned:number; applicant_count:number;
  selected_count:number; attended_count:number; my_character_id:string|null; my_selected:number; my_attended:number;
};

function live(row: Row): MissionEntry {
  const ownStatus = !row.my_character_id ? undefined : row.stage === "open" ? "applied" :
    !row.my_selected ? "notSelected" : row.stage !== "closed" ? "selected" : row.my_attended ? "attended" : "absent";
  return {
    id:row.id,title:row.title,rank:row.rank,level:levels[row.rank],minimum:row.minimum,capacity:row.capacity,
    brooch:row.brooch,schedule:row.schedule,masterName:row.master_name,patron:row.patron,signedNote:row.signed_note,
    location:row.location,kind:row.kind,tags:JSON.parse(row.tags),summary:row.summary,brief:row.brief,
    stage:row.stage,version:row.version,rewardPO:row.reward_po,closeNote:row.close_note,owned:Boolean(row.owned),
    applicantCount:row.applicant_count,selectedCount:row.selected_count,attendedCount:row.attended_count,
    art:"/art/salao.webp",demo:false,source:"live",status:row.stage,minPlayers:row.minimum,master:row.master_name,
    when:row.schedule,myStatus:ownStatus,myCharacterId:row.my_character_id ?? undefined,
  };
}

function liveQuery(db:D1Database,user:string|null,id?:string) {
  const sql = `SELECT m.*, (${ownerCanManage}) AS owned,
    (SELECT COUNT(*) FROM guild_mission_candidates c WHERE c.mission_id=m.id) AS applicant_count,
    (SELECT COUNT(*) FROM guild_mission_candidates c WHERE c.mission_id=m.id AND c.selected=1) AS selected_count,
    (SELECT COUNT(*) FROM guild_mission_candidates c WHERE c.mission_id=m.id AND c.attended=1) AS attended_count,
    own.character_id AS my_character_id, own.selected AS my_selected, own.attended AS my_attended
    FROM guild_missions m LEFT JOIN guild_mission_candidates own ON own.mission_id=m.id AND own.user_id=?
    ${id ? "WHERE m.id=?" : "ORDER BY m.created_at DESC,m.id"}`;
  return db.prepare(sql).bind(user,user,...(id ? [id] : []));
}

async function readDemos(db:D1Database,user:string|null) {
  const keys=demos.map(d=>d.id);
  const tallies=await db.prepare(`SELECT mission_id,COUNT(*) AS count,
    MAX(CASE WHEN user_id=? THEN COALESCE(character_id,'principal') END) AS own
    FROM guild_signups WHERE mission_id IN (?,?,?) GROUP BY mission_id`).bind(user,...keys).all<{mission_id:string;count:number;own:string|null}>();
  return demos.map((m):MissionEntry=>{
    const t=tallies.results.find(row=>row.mission_id===m.id);
    return {...m,owned:false,demo:true,stage:"open",version:0,minimum:1,brooch:"",schedule:"",masterName:"",signedNote:"",closeNote:"",
      tags:[],rewardPO:null,applicantCount:t?.count??0,selectedCount:0,attendedCount:0,source:"demo",status:"open",minPlayers:1,
      myStatus:t?.own?"applied":undefined,myCharacterId:t?.own??undefined};
  });
}

export async function listMissions(db:D1Database,user:string|null) {
  const [rows,examples]=await Promise.all([liveQuery(db,user).all<Row>(),readDemos(db,user)]);
  return [...rows.results.map(live),...examples];
}

type CandidateRow = {id:string; name:string; rank:Rank; selected:number; attended:number; own:number};
function candidate(row:CandidateRow):Candidate {
  return {id:row.id,name:row.name,rank:row.rank,selected:Boolean(row.selected),attended:Boolean(row.attended)};
}

export async function readMission(db:D1Database,user:string|null,id:string):Promise<MissionDetail|null> {
  if (demos.some(d=>d.id===id)) {
    const mission=(await readDemos(db,user)).find(d=>d.id===id)!;
    let myApplication:Candidate|null=null;
    if (user && mission.myCharacterId) {
      const pj=await db.prepare(`SELECT name,rank FROM (${ownedCharactersSQL}) WHERE user_id=? AND id=?`)
        .bind(user,mission.myCharacterId).first<{name:string;rank:Rank}>();
      if (pj) myApplication={id:"demo-"+id,...pj,selected:false,attended:false};
    }
    return {mission,candidates:[],myApplication};
  }
  const roster=db.prepare(`SELECT c.id,c.name,c.rank,c.selected,c.attended,(c.user_id=?) AS own
    FROM guild_mission_candidates c JOIN guild_missions m ON m.id=c.mission_id
    WHERE c.mission_id=? AND ((${ownerCanManage}) OR c.user_id=? OR (m.stage<>'open' AND c.selected=1))
    ORDER BY c.name COLLATE NOCASE,c.id`).bind(user,id,user,user);
  const result=await db.batch([liveQuery(db,user,id),roster]);
  const record=result[0].results[0] as Row|undefined;
  if (!record) return null;
  const mission=live(record);
  const rows=result[1].results as CandidateRow[];
  const own=rows.find(c=>c.own);
  return {mission,candidates:rows.filter(c=>mission.owned || (mission.stage!=="open" && c.selected)).map(candidate),
    myApplication:own?candidate(own):null};
}
