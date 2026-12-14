import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const guildRecords = sqliteTable('guild_records', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  authorName: text('author_name').notNull(),
  characterId: text('character_id'),
  characterName: text('character_name'),
  kind: text('kind', { enum: ['feed', 'album', 'diarios', 'memes'] }).notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  imageId: text('image_id'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, table => [
  index('guild_records_image').on(table.imageId),
  index('guild_records_recent').on(table.createdAt, table.id),
  index('guild_records_kind').on(table.kind, table.createdAt, table.id),
  index('guild_records_owner').on(table.ownerId, table.createdAt, table.id),
]);
