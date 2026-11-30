import { loadConfig } from '../config.js'
import { createDb, migrateToLatest } from './database.js'

async function main(): Promise<void> {
  const config = loadConfig()
  const { db, destroy } = createDb(config)
  try {
    await migrateToLatest(db)
    // eslint-disable-next-line no-console
    console.log('Migrations are up to date.')
  } finally {
    await destroy()
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err)
  process.exitCode = 1
})
