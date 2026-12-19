import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';
export const games = sqliteTable('games', {userId:text('user_id').primaryKey(),state:text('state').notNull(),revision:integer('revision').notNull().default(0),updatedAt:text('updated_at').notNull()});

export const mpProfiles=sqliteTable('mp_profiles',{
 userId:text('user_id').primaryKey(),publicId:text('public_id').notNull(),name:text('name').notNull(),online:integer('online').notNull().default(0),lastSeen:integer('last_seen').notNull().default(0),cx:integer('cx').notNull().default(0),cz:integer('cz').notNull().default(0),lastAction:integer('last_action').notNull().default(0),lastChat:integer('last_chat').notNull().default(0)
},t=>[uniqueIndex('mp_public_id').on(t.publicId),index('mp_nearby').on(t.online,t.cx,t.cz,t.lastSeen)]);
export const mpEdges=sqliteTable('mp_edges',{id:text('id').primaryKey(),actor:text('actor').notNull(),target:text('target').notNull(),kind:text('kind').notNull(),status:text('status').notNull()},t=>[index('mp_edge_actor').on(t.actor),index('mp_edge_target').on(t.target)]);
export const mpMessages=sqliteTable('mp_messages',{id:integer('id').primaryKey({autoIncrement:true}),author:text('author').notNull(),district:text('district').notNull(),body:text('body').notNull(),createdAt:integer('created_at').notNull(),hidden:integer('hidden').notNull().default(0)},t=>[index('mp_chat_district').on(t.district,t.createdAt)]);
export const mpReports=sqliteTable('mp_reports',{id:text('id').primaryKey(),reporter:text('reporter').notNull(),target:text('target').notNull(),messageId:integer('message_id'),reason:text('reason').notNull(),createdAt:integer('created_at').notNull(),status:text('status').notNull().default('received')});
export const mpSessions=sqliteTable('mp_sessions',{id:text('id').primaryKey(),host:text('host').notNull(),guest:text('guest'),kind:text('kind').notNull(),place:text('place').notNull(),status:text('status').notNull(),expiresAt:integer('expires_at').notNull(),version:integer('version').notNull().default(0),payload:text('payload'),createdAt:integer('created_at').notNull()},t=>[index('mp_session_host').on(t.host,t.status),index('mp_session_guest').on(t.guest,t.status)]);
export const mpListings=sqliteTable('mp_listings',{id:text('id').primaryKey(),seller:text('seller').notNull(),buyer:text('buyer'),place:text('place').notNull(),price:integer('price').notNull(),status:text('status').notNull(),version:integer('version').notNull().default(0),createdAt:integer('created_at').notNull()},t=>[index('mp_market_status').on(t.status,t.createdAt)]);
export const mpReceipts=sqliteTable('mp_receipts',{id:text('id').primaryKey(),kind:text('kind').notNull(),createdAt:integer('created_at').notNull()});

// Challenge progression is isolated from regular life saves and shared-city trades.
export const challengeSaves = sqliteTable('challenge_saves', {
 userId: text('user_id').primaryKey(), state: text('state').notNull(),
 revision: integer('revision').notNull().default(0), updatedAt: text('updated_at').notNull()
});
