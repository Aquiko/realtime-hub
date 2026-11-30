import type { FastifyReply, FastifyRequest } from 'fastify'
import { Errors } from '../lib/errors.js'
import { verifyAccessToken } from '../lib/tokens.js'

/** preHandler: verifies `Authorization: Bearer <token>` (REST). */
export async function authenticate(req: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) throw Errors.unauthorized()
  const token = header.slice('Bearer '.length).trim()
  if (!token) throw Errors.unauthorized()

  const user = await verifyAccessToken(token, req.server.config.JWT_SECRET)
  if (!user) throw Errors.unauthorized()
  req.user = user
}

/**
 * WebSocket handshake auth: browsers cannot set an `Authorization` header on
 * `new WebSocket()`, so we also accept `?token=` in the query string.
 */
export async function authenticateWs(req: FastifyRequest, _reply: FastifyReply): Promise<void> {
  let token: string | undefined
  const header = req.headers.authorization
  if (header?.startsWith('Bearer ')) {
    token = header.slice('Bearer '.length).trim()
  } else {
    token = (req.query as { token?: string })?.token
  }
  if (!token) throw Errors.unauthorized()

  const user = await verifyAccessToken(token, req.server.config.JWT_SECRET)
  if (!user) throw Errors.unauthorized()
  req.user = user
}
