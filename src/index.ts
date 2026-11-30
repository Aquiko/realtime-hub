import { buildApp } from './app.js'
import { loadConfig } from './config.js'
import { createDb, migrateToLatest } from './db/database.js'
import { seedUsers } from './seed.js'

async function main(): Promise<void> {
  const config = loadConfig()
  const { db, destroy } = createDb(config)

  let app: Awaited<ReturnType<typeof buildApp>> | undefined

  try {
    await migrateToLatest(db)
    if (config.NODE_ENV !== 'production') await seedUsers(db)

    app = await buildApp({ db, config })
    const { relay, queue } = app
    relay.start(config.OUTBOX_POLL_INTERVAL_MS)

    const shutdown = async (signal: string): Promise<void> => {
      app?.app.log.info({ signal }, 'shutting down')
      relay.stop()
      await app?.app.close()
      await queue.close()
      await destroy()
      process.exit(0)
    }
    process.on('SIGINT', () => void shutdown('SIGINT'))
    process.on('SIGTERM', () => void shutdown('SIGTERM'))

    await app.app.listen({ host: config.HOST, port: config.PORT })
  } catch (err) {
    if (app) {
      app.app.log.error(err)
    } else {
      // eslint-disable-next-line no-console
      console.error(err)
    }
    await destroy()
    process.exit(1)
  }
}

void main()
