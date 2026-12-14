import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const guildToolDrafts = sqliteTable("guild_tool_drafts", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  kind: text("kind", { enum: ["regra", "criacao"] }).notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  version: integer("version").notNull(),
  updatedAt: text("updated_at").notNull(),
}, table => [index("guild_tool_drafts_owner").on(table.ownerId, table.kind, table.updatedAt)]);

export const guildToolReports = sqliteTable("guild_tool_reports", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  kind: text("kind", { enum: ["bug", "sugestao"] }).notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  createdAt: text("created_at").notNull(),
}, table => [index("guild_tool_reports_owner").on(table.ownerId, table.createdAt)]);
