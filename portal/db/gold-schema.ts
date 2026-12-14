import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const goldTransfers = sqliteTable('guild_gold_transfers', {
  ownerId: text('owner_id').notNull(),
  id: text('id').notNull(),
  fromId: text('from_id').notNull(),
  toId: text('to_id').notNull(),
  fromName: text('from_name').notNull(),
  toName: text('to_name').notNull(),
  amount: integer('amount').notNull(),
  createdAt: integer('created_at').notNull(),
}, table => [
  primaryKey({ columns: [table.ownerId, table.id] }),
  check('guild_gold_positive', sql`${table.amount} > 0`),
  check('guild_gold_distinct', sql`${table.fromId} <> ${table.toId}`),
  index('guild_gold_from').on(table.ownerId, table.fromId),
  index('guild_gold_to').on(table.ownerId, table.toId),
  index('guild_gold_history').on(table.ownerId, table.createdAt, table.id),
]);
