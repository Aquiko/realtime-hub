import type { FastifyInstance } from 'fastify'
import { Errors } from '../../lib/errors.js'
import { verifyPassword } from '../../lib/password.js'
import { signAccessToken } from '../../lib/tokens.js'

export interface LoginInput {
  email: string
  password: string
}

export interface LoginResult {
  accessToken: string
  user: { id: string; email: string; name: string }
}

export async function login(app: FastifyInstance, input: LoginInput): Promise<LoginResult> {
  const email = input.email.trim().toLowerCase()
  const user = await app.db
    .selectFrom('users')
    .selectAll()
    .where('email', '=', email)
    .executeTakeFirst()
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw Errors.invalidCredentials()
  }

  const accessToken = await signAccessToken(
    { id: user.id, email: user.email },
    app.config.JWT_SECRET,
    app.config.ACCESS_TOKEN_TTL_SECONDS,
  )
  return { accessToken, user: { id: user.id, email: user.email, name: user.name } }
}
