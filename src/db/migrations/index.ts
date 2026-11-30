import type { Migration } from 'kysely/migration'
import { initialMigration } from './001_initial.js'

export const migrations: Record<string, Migration> = {
  '001_initial': initialMigration,
}
