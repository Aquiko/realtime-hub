import type { FastifyInstance } from 'fastify'
import { buildApp, type BuiltApp } from '../src/app.js'
import { loadConfig } from '../src/config.js'
import { createDb, migrateToLatest } from '../src/db/database.js'
import { InMemoryQueue } from '../src/lib/queue/index.js'
import { seedUsers } from '../src/seed.js'

export interface TestCtx extends BuiltApp {
  destroy: () => Promise<void>
}

export async function buildTestApp(): Promise<TestCtx> {
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    JWT_SECRET: 'test-secret-0123456789abcdef0123456789abcdef',
  })
  const { db, destroy } = createDb(config)
  await migrateToLatest(db)
  await seedUsers(db)
  const queue = new InMemoryQueue()
  const built = await buildApp({ db, config, queue })
  return { ...built, destroy }
}

export interface LoginResult {
  accessToken: string
  user: { id: string; email: string }
}

export async function login(
  app: FastifyInstance,
  email: string,
  password = 'password123',
): Promise<LoginResult> {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { email, password },
  })
  return res.json() as LoginResult
}

export function bearer(token: string): string {
  return `Bearer ${token}`
}

export interface StubSocket {
  readyState: number
  sent: string[]
  send(data: string): void
  close(): void
}

export function stubSocket(): StubSocket {
  const socket: StubSocket = {
    readyState: 1,
    sent: [],
    send(data: string) {
      socket.sent.push(data)
    },
    close() {},
  }
  return socket
}
