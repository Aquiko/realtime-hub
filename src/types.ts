import type { Kysely } from 'kysely'
import type { AppConfig } from './config.js'
import type { ConnectionManager } from './core/connection-manager.js'
import type { DB } from './db/types.js'
import type { AuthUser } from './lib/tokens.js'

declare module 'fastify' {
  interface FastifyInstance {
    db: Kysely<DB>
    config: AppConfig
    connections: ConnectionManager
  }

  interface FastifyRequest {
    user?: AuthUser
  }
}
