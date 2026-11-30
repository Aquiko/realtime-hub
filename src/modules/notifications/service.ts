import type { FastifyInstance } from 'fastify'
import { sql } from 'kysely'
import { newId } from '../../lib/ids.js'
import { Errors } from '../../lib/errors.js'

export interface CreateNotificationInput {
  userId: string
  type: string
  payload: unknown
}

export interface NotificationPage {
  items: Array<{
    id: string
    type: string
    payload: unknown
    readAt: Date | null
    createdAt: Date
  }>
  total: number
  page: number
  pageSize: number
}

/**
 * Writes the notification AND its outbox event in one transaction — the
 * "transactional outbox" guarantee: if the notification commits, the event
 * is committed too, so no notification can be lost before publishing.
 */
export async function createNotification(
  app: FastifyInstance,
  input: CreateNotificationInput,
): Promise<{ id: string }> {
  const notificationId = newId()
  const eventPayload = {
    notificationId,
    userId: input.userId,
    type: input.type,
    payload: input.payload,
  }

  await app.db.transaction().execute(async (trx) => {
    await trx
      .insertInto('notifications')
      .values({
        id: notificationId,
        userId: input.userId,
        type: input.type,
        payload: JSON.stringify(input.payload),
      })
      .execute()
    await trx
      .insertInto('outbox_events')
      .values({ id: newId(), eventType: 'notification.created', payload: JSON.stringify(eventPayload) })
      .execute()
  })

  return { id: notificationId }
}

export async function listNotifications(
  app: FastifyInstance,
  userId: string,
  page: number,
  pageSize: number,
): Promise<NotificationPage> {
  const rows = await app.db
    .selectFrom('notifications')
    .select(['id', 'type', 'payload', 'readAt', 'createdAt'])
    .where('userId', '=', userId)
    .orderBy('createdAt', 'desc')
    .offset((page - 1) * pageSize)
    .limit(pageSize)
    .execute()

  const { count } = await app.db
    .selectFrom('notifications')
    .select(sql<number>`count(*)::int`.as('count'))
    .where('userId', '=', userId)
    .executeTakeFirstOrThrow()

  return {
    items: rows.map((r) => ({ ...r, payload: JSON.parse(r.payload) as unknown })),
    total: Number(count),
    page,
    pageSize,
  }
}

export async function markRead(
  app: FastifyInstance,
  notificationId: string,
  userId: string,
): Promise<void> {
  const result = await app.db
    .updateTable('notifications')
    .set({ readAt: new Date() })
    .where('id', '=', notificationId)
    .where('userId', '=', userId)
    .where('readAt', 'is', null)
    .executeTakeFirst()
  if (result.numUpdatedRows === 0n) throw Errors.notFound('Notification')
}
