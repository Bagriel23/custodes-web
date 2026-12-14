import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";

// The administration seat uses a fixed entry ID so its invitation is consumed once.
export const guildMasterRoles = sqliteTable("guild_master_roles", {
  userId: text("user_id").primaryKey(),
  entryId: text("entry_id").notNull().unique(),
  name: text("name").notNull(),
  role: text("role", {enum:["pending","master","admin"]}).notNull(),
}, table => [index("guild_master_roles_by_role").on(table.role)]);
