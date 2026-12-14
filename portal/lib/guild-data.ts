export const ranks = ["Ferro", "Bronze", "Prata", "Ouro", "Platina"] as const;
export type Rank = (typeof ranks)[number];

export const missionRules = {
  "entre-cercas": { rank: "Ferro", capacity: 5 },
  "bala-agulha": { rank: "Bronze", capacity: 5 },
  "ultima-costura": { rank: "Prata", capacity: 5 },
} as const satisfies Record<string, { rank: Rank; capacity: number }>;

export type MissionId = keyof typeof missionRules;

export function isRank(value: unknown): value is Rank {
  return typeof value === "string" && ranks.some(rank => rank === value);
}

export function isMissionId(value: unknown): value is MissionId {
  return typeof value === "string" && Object.hasOwn(missionRules, value);
}
