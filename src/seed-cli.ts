import { loadConfig } from './config.js'
import { createDb, migrateToLatest } from './db/database.js'
import { seedUsers } from './seed.js'

async function main(): Promise<void> {
  const config = loadConfig()
  const { db, destroy } = createDb(config)
  try {
    await migrateToLatest(db)
    await seedUsers(db)
    // eslint-disable-next-line no-console
    console.log('Seeded demo users: alice@example.com / bob@example.com (password123)')
  } finally {
    await destroy()
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err)
  process.exitCode = 1
})
