import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const guildMissions = sqliteTable("guild_missions", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  title: text("title").notNull(),
  rank: text("rank").notNull(),
  minimum: integer("minimum").notNull(),
  capacity: integer("capacity").notNull(),
  brooch: text("brooch").notNull(),
  schedule: text("schedule").notNull(),
  masterName: text("master_name").notNull(),
  patron: text("patron").notNull(),
  signedNote: text("signed_note").notNull(),
  location: text("location").notNull(),
  kind: text("kind").notNull(),
  tags: text("tags").notNull(),
  summary: text("summary").notNull(),
  brief: text("brief").notNull(),
  stage: text("stage").notNull().default("open"),
  version: integer("version").notNull().default(1),
  operation: text("operation"),
  rewardPO: integer("reward_po"),
  closeNote: text("close_note").notNull().default(""),
  createdAt: integer("created_at").notNull(),
}, t => [index("guild_missions_created").on(t.createdAt), index("guild_missions_owner").on(t.ownerId)]);

export const guildMissionCandidates = sqliteTable("guild_mission_candidates", {
  id: text("id").primaryKey(),
  missionId: text("mission_id").notNull().references(() => guildMissions.id),
  userId: text("user_id").notNull(),
  characterId: text("character_id").notNull(),
  name: text("name").notNull(),
  rank: text("rank").notNull(),
  selected: integer("selected").notNull().default(0),
  attended: integer("attended").notNull().default(0),
}, t => [uniqueIndex("guild_mission_one_candidate").on(t.missionId,t.userId), index("guild_mission_candidates_user").on(t.userId)]);

export const guildMissionRewards = sqliteTable("guild_mission_rewards", {
  missionId: text("mission_id").notNull().references(() => guildMissions.id),
  userId: text("user_id").notNull(),
  characterId: text("character_id").notNull(),
  characterName: text("character_name").notNull(),
  missionTitle: text("mission_title").notNull(),
  amount: integer("amount").notNull(),
  createdAt: integer("created_at").notNull(),
}, t => [primaryKey({columns:[t.missionId,t.userId]}), index("guild_mission_rewards_character").on(t.userId,t.characterId)]);
