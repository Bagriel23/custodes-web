import type { Mission, Rank } from "../../portal-data";

export type MyMissionStatus = "applied" | "selected" | "attended" | "absent" | "notSelected";
export type MissionEntry = Mission & {
  stage: "open" | "selected" | "closed";
  version: number;
  owned: boolean;
  demo: boolean;
  applicantCount: number;
  selectedCount: number;
  attendedCount: number;
  rewardPO: number | null;
  schedule: string;
  brooch: string;
  minimum: number;
  masterName: string;
  signedNote: string;
  closeNote: string;
  tags: string[];
  myStatus?: MyMissionStatus;
  myCharacterId?: string;
};

export type Candidate = { id: string; name: string; rank: Rank; selected: boolean; attended: boolean };
export type MissionDetail = { mission: MissionEntry; candidates: Candidate[]; myApplication: Candidate | null };
export type MissionList = { missions: MissionEntry[]; isMaster: boolean };
