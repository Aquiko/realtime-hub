import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../plugins/auth.js'
import {
  createNotification,
  listNotifications,
  markRead,
  type CreateNotificationInput,
} from './service.js'

export function registerNotificationRoutes(app: FastifyInstance): void {
  app.post(
    '/notifications',
    {
      preHandler: [authenticate],
      schema: {
        body: {
          type: 'object',
          required: ['userId', 'type'],
          properties: {
            userId: { type: 'string', minLength: 1 },
            type: { type: 'string', minLength: 1, maxLength: 100 },
            payload: { type: 'object', additionalProperties: true },
          },
        },
      },
    },
    async (req, reply) => {
      const body = req.body as { userId: string; type: string; payload?: unknown }
      const result = await createNotification(app, {
        userId: body.userId,
        type: body.type,
        payload: body.payload ?? {},
      } satisfies CreateNotificationInput)
      return reply.status(201).send(result)
    },
  )

  app.get(
    '/notifications',
    {
      preHandler: [authenticate],
      schema: {
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        },
      },
    },
    async (req) => {
      const q = req.query as { page?: number; pageSize?: number }
      return listNotifications(app, req.user!.id, q.page ?? 1, q.pageSize ?? 20)
    },
  )

  app.post(
    '/notifications/:id/read',
    {
      preHandler: [authenticate],
      schema: {
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', minLength: 1 } },
        },
      },
    },
    async (req, reply) => {
      const { id } = req.params as { id: string }
      await markRead(app, id, req.user!.id)
      return reply.status(204).send()
    },
  )
}
