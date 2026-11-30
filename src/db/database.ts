import { PGlite } from '@electric-sql/pglite'
import { CamelCasePlugin, Kysely, PGliteDialect, PostgresDialect } from 'kysely'
import { Migrator, type MigrationProvider } from 'kysely/migration'
import { Pool } from 'pg'
import type { AppConfig } from '../config.js'
import { migrations } from './migrations/index.js'
import type { DB } from './types.js'

const provider: MigrationProvider = {
  async getMigrations() {
    return migrations
  },
}

export interface Database {
  db: Kysely<DB>
  destroy: () => Promise<void>
}

export function createDb(config: AppConfig): Database {
  if (config.DATABASE_URL) {
    const pool = new Pool({ connectionString: config.DATABASE_URL, max: 10 })
    const db = new Kysely<DB>({
      dialect: new PostgresDialect({ pool }),
      plugins: [new CamelCasePlugin()],
    })
    return { db, destroy: () => pool.end() }
  }

  const pglite = config.PGLITE_DATA_DIR ? new PGlite(config.PGLITE_DATA_DIR) : new PGlite()
  const db = new Kysely<DB>({
    dialect: new PGliteDialect({ pglite }),
    plugins: [new CamelCasePlugin()],
  })
  return { db, destroy: () => pglite.close() }
}

export async function migrateToLatest(db: Kysely<any>): Promise<void> {
  const migrator = new Migrator({ db, provider })
  const { error, results } = await migrator.migrateToLatest()
  if (error) throw error
  for (const result of results ?? []) {
    if (result.status === 'Error') {
      throw new Error(`Migration "${result.migrationName}" failed`)
    }
  }
}
