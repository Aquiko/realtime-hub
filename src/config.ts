import 'dotenv/config'
import { z } from 'zod'

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production'] as const).default('development'),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3001),
  LOG_LEVEL: z.string().min(1).default('info'),

  DATABASE_URL: z.string().min(1).optional(),
  PGLITE_DATA_DIR: z.string().min(1).optional(),

  // Queue. Empty -> in-process queue (dev/test). Set -> BullMQ on Redis (prod).
  REDIS_URL: z.string().min(1).optional(),
  OUTBOX_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(500),

  JWT_SECRET: z.string().min(16).default('dev-only-secret-do-not-use-in-prod'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
})

export type AppConfig = z.infer<typeof EnvSchema>

const DEV_SECRET = 'dev-only-secret-do-not-use-in-prod'

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(env)
  if (!parsed.success) {
    // eslint-disable-next-line no-console
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors)
    throw new Error('Invalid environment configuration')
  }
  const config = parsed.data
  if (config.NODE_ENV === 'production' && config.JWT_SECRET === DEV_SECRET) {
    throw new Error('JWT_SECRET must be set to a real secret in production')
  }
  return config
}
