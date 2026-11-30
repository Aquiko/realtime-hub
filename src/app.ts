import cors from '@fastify/cors'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import websocket from '@fastify/websocket'
import Fastify, { type FastifyInstance } from 'fastify'
import type { Kysely } from 'kysely'
import type { AppConfig } from './config.js'
import { ConnectionManager } from './core/connection-manager.js'
import { OutboxRelay } from './core/outbox.js'
import { registerWorkers } from './core/worker.js'
import type { DB } from './db/types.js'
import { AppError } from './lib/errors.js'
import { createQueue, type Queue } from './lib/queue/index.js'
import { registerAuthRoutes } from './modules/auth/routes.js'
import { registerNotificationRoutes } from './modules/notifications/routes.js'
import { registerWsRoute } from './modules/ws/route.js'
import './types.js'

export interface AppDeps {
  db: Kysely<DB>
  config: AppConfig
  queue?: Queue
}

export interface BuiltApp {
  app: FastifyInstance
  queue: Queue
  relay: OutboxRelay
}

export async function buildApp(deps: AppDeps): Promise<BuiltApp> {
  const { db, config } = deps
  const queue = deps.queue ?? createQueue(config)
  const connections = new ConnectionManager()
  const relay = new OutboxRelay(db, queue)

  const logger =
    config.NODE_ENV === 'development'
      ? { level: config.LOG_LEVEL, transport: { target: 'pino-pretty' } }
      : { level: config.LOG_LEVEL }

  const app = Fastify({ logger })

  app.decorate('db', db)
  app.decorate('config', config)
  app.decorate('connections', connections)

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Realtime Hub',
        description:
          'Real-time notification service: WebSocket push, message queue, and transactional outbox for reliable event delivery.',
        version: '1.0.0',
      },
    },
  })
  await app.register(swaggerUi, { routePrefix: '/docs' })
  await app.register(cors, { origin: true })
  await app.register(websocket)

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AppError) {
      return reply
        .status(err.statusCode)
        .send({ error: { code: err.code, message: err.message } })
    }
    if ((err as { validation?: unknown }).validation) {
      return reply
        .status(400)
        .send({ error: { code: 'VALIDATION_ERROR', message: (err as Error).message } })
    }
    req.log.error({ err }, 'unhandled error')
    return reply
      .status(500)
      .send({ error: { code: 'INTERNAL', message: 'Internal server error' } })
  })

  app.get('/health', async () => ({ status: 'ok', uptime: process.uptime() }))

  registerAuthRoutes(app)
  registerNotificationRoutes(app)
  registerWsRoute(app, connections)

  await registerWorkers(queue, connections)

  return { app, queue, relay }
}
