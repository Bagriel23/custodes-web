import { archivedMission } from "../lib/archived-mission";
import { missions, type GuildState, type Mission } from "./portal-data";

import type { MissionList } from "./api/missions/types";

export const initialCatalog: Mission[] = [...missions.map(m=>({...m,source:"demo" as const})),archivedMission];

export function applyMissionCatalog(guild:GuildState, list:MissionList):GuildState {
  const catalog:Mission[] = list.missions.map(m=>m.demo ? {...m,minPlayers:undefined} : m);
  const registrations={...guild.registrations};
  for (const m of catalog) if (m.myCharacterId) registrations[m.id]=m.myCharacterId;
  const live=catalog.filter(m=>m.source==="live");
  const demos=missions.map(m=>catalog.find(entry=>entry.id===m.id)??{...m,source:"demo" as const});
  return {...guild,isMaster:list.isMaster,registrations,joined:Object.keys(registrations),
    missions:[...live.filter(m=>m.status!=="closed"),...demos,...live.filter(m=>m.status==="closed"),archivedMission]};
}
