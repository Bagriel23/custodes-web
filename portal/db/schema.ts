import { integer, index, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { ranks } from "../lib/guild-data";

export const characters = sqliteTable("guild_characters", {
  userId: text("user_id").primaryKey(),
  primaryId: text("primary_id"),
  activeId: text("active_id"),
  name: text("name").notNull(),
  rank: text("rank", { enum: ranks }).notNull(),
});

export const signups = sqliteTable("guild_signups", {
  missionId: text("mission_id").notNull(),
  characterId: text("character_id"),
  userId: text("user_id").notNull().references(() => characters.userId),
}, table => [
  primaryKey({ columns: [table.missionId, table.userId] }),
  index("guild_signups_user").on(table.userId),
]);

export const companions = sqliteTable("guild_companions", {
  userId: text("user_id").notNull().references(() => characters.userId),
  id: text("id").notNull(),
  name: text("name").notNull(),
  rank: text("rank", { enum: ranks }).notNull(),
}, table => [primaryKey({ columns: [table.userId, table.id] })]);

export const vaultItems = sqliteTable("guild_vault_items", {
  userId: text("user_id").notNull(),
  id: text("id").notNull(),
  name: text("name").notNull(),
  quantity: integer("quantity").notNull(),
  note: text("note").notNull(),
  version: integer("version").notNull().default(1),
}, table => [primaryKey({ columns: [table.userId, table.id] })]);

export * from "./records-schema";
export * from "./tools-schema";

export * from "./role-schema";
export * from "./mission-schema";
export * from "./gold-schema";
