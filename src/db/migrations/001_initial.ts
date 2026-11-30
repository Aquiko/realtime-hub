import { sql, type Kysely } from 'kysely'
import type { Migration } from 'kysely/migration'

export const initialMigration: Migration = {
  async up(db: Kysely<any>): Promise<void> {
    await db.schema
      .createTable('users')
      .addColumn('id', 'uuid', (col) => col.primaryKey())
      .addColumn('email', 'text', (col) => col.notNull().unique())
      .addColumn('password_hash', 'text', (col) => col.notNull())
      .addColumn('name', 'text', (col) => col.notNull())
      .addColumn('created_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
      .execute()

    await db.schema
      .createTable('notifications')
      .addColumn('id', 'uuid', (col) => col.primaryKey())
      .addColumn('user_id', 'uuid', (col) => col.notNull().references('users.id').onDelete('cascade'))
      .addColumn('type', 'text', (col) => col.notNull())
      .addColumn('payload', 'text', (col) => col.notNull())
      .addColumn('read_at', 'timestamptz')
      .addColumn('created_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
      .execute()

    await db.schema
      .createTable('outbox_events')
      .addColumn('id', 'uuid', (col) => col.primaryKey())
      .addColumn('event_type', 'text', (col) => col.notNull())
      .addColumn('payload', 'text', (col) => col.notNull())
      .addColumn('created_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
      .addColumn('published_at', 'timestamptz')
      .execute()

    await db.schema
      .createIndex('idx_notifications_user_id_created_at')
      .on('notifications')
      .columns(['user_id', 'created_at'])
      .execute()

    await db.schema
      .createIndex('idx_outbox_events_unpublished')
      .on('outbox_events')
      .columns(['published_at', 'created_at'])
      .execute()
  },

  async down(db: Kysely<any>): Promise<void> {
    await db.schema.dropTable('outbox_events').execute()
    await db.schema.dropTable('notifications').execute()
    await db.schema.dropTable('users').execute()
  },
}
