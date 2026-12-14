import { missionRules, type Rank } from "../lib/guild-data";

export type { Rank };
export type GuildCharacter = { id: string; name: string; rank: Rank };
export type VaultItem = { id: string; name: string; quantity: number; note: string; version: number };
export type GuildAction =
  | { action: "profile"; name: string; rank: Rank; characterId?: string }
  | { action: "characterAdd"; id: string; name: string; rank: Rank }
  | { action: "characterSwitch"; id: string }
  | { action: "join" | "leave"; mission: string; characterId?: string }
  | { action: "vaultAdd"; id: string; name: string; note: string; quantity: number }
  | { action: "vaultEdit"; id: string; version: number; name: string; note: string; quantity: number }
  | { action: "vaultRemove"; id: string; version: number };

export type GuildState = {
  signedIn: boolean;
  missions?: Mission[];
  isMaster?: boolean;
  character: GuildCharacter | null;
  characters: GuildCharacter[];
  registrations: Record<string, string>;
  vault: VaultItem[];
  joined: string[];
  counts: Record<string, number>;
};
export type Mission = {
  id: string;
  title: string;
  rank: Rank;
  level: string;
  kind: string;
  location: string;
  summary: string;
  brief: string;
  patron: string;
  art: string;
  capacity: number;
  source?: "live" | "demo" | "archive";
  status?: "open" | "selected" | "closed";
  minPlayers?: number;
  master?: string;
  brooch?: string;
  when?: string;
  signedNote?: string;
  tags?: string[];
  applicantCount?: number;
  selectedCount?: number;
  attendedCount?: number;
  myStatus?: "applied" | "selected" | "attended" | "absent" | "notSelected";
  myCharacterId?: string;
  rewardPO?: number | null;
};

export const missions: Mission[] = [
  {
    id: "entre-cercas", title: "Entre Duas Cercas", ...missionRules["entre-cercas"],
    level: "1–5", kind: "Investigação", location: "Terras de Bento e Tomás",
    summary: "Uma cerca mudou de lugar durante a noite. Cada vizinho jura que foi o outro.",
    brief: "Quando Bento saiu para contar o gado, encontrou o poço do lado errado da cerca. Tomás diz que as estacas continuam onde seu avô as fincou. Antes que a disputa chegue aos punhos, os dois aceitaram ouvir alguém da Custodes. Visitem as propriedades, escutem as duas versões e descubram o que aconteceu naquela noite.",
    patron: "Bento e Tomás", art: "/art/entre-cercas.webp",
  },
  {
    id: "bala-agulha", title: "Bala na Agulha", ...missionRules["bala-agulha"],
    level: "5–9", kind: "Caçada", location: "Deserto Sem Nome",
    summary: "No Deserto Sem Nome, o eco de um disparo é a única pista de um pistoleiro.",
    brief: "Os guias que atravessam o Deserto Sem Nome ouviram tiros perto da antiga passagem. Um deles viu um homem de chapéu atravessar o cânion antes de a poeira baixar. A Custodes procura aventureiros para seguir o rastro de Nuno e descobrir por que ninguém mais usa aquela estrada.",
    patron: "Guilda Custodes", art: "/art/bala-agulha.webp",
  },
  {
    id: "ultima-costura", title: "A Última Costura", ...missionRules["ultima-costura"],
    level: "9–13", kind: "Incursão", location: "Castelo Invertido",
    summary: "Fios de magia prendem um castelo ao céu. Magius reuniu uma última expedição.",
    brief: "Magius confirmou a presença de Elarion e Derek no Castelo Invertido. A escadaria está rachada e os fios que prendem a estrutura ao solo tremem a cada passo. Os aventureiros de Prata devem acompanhar o boticário até o interior do castelo e deter os dois antes que a trama ceda.",
    patron: "Magius", art: "/art/ultima-costura.webp",
  },
];
