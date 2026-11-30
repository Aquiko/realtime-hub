import type { FastifyInstance } from 'fastify'
import { login } from './service.js'

export function registerAuthRoutes(app: FastifyInstance): void {
  app.post(
    '/auth/login',
    {
      schema: {
        body: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email', minLength: 3, maxLength: 254 },
            password: { type: 'string', minLength: 1, maxLength: 128 },
          },
        },
      },
    },
    async (req) => {
      return login(app, req.body as Parameters<typeof login>[1])
    },
  )
}
