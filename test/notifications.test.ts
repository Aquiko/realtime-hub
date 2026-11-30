import type { FastifyInstance } from 'fastify'
import { sql } from 'kysely'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { bearer, buildTestApp, login, stubSocket, type TestCtx } from './helpers.js'

describe('notifications (outbox -> queue -> worker)', () => {
  let ctx: TestCtx
  let app: FastifyInstance

  beforeEach(async () => {
    ctx = await buildTestApp()
    app = ctx.app
  })

  afterEach(async () => {
    await app.close()
    await ctx.destroy()
  })

  it('delivers a notification over the outbox->queue->worker pipeline', async () => {
    const alice = await login(app, 'alice@example.com')
    const bob = await login(app, 'bob@example.com')

    const socket = stubSocket()
    app.connections.add(bob.user.id, socket)

    const res = await app.inject({
      method: 'POST',
      url: '/notifications',
      headers: { authorization: bearer(alice.accessToken) },
      payload: { userId: bob.user.id, type: 'mention', payload: { text: 'hi bob' } },
    })
    expect(res.statusCode).toBe(201)

    // The notification and its outbox event were committed together.
    const { count } = await app.db
      .selectFrom('outbox_events')
      .select(sql<number>`count(*)::int`.as('count'))
      .where('publishedAt', 'is', null)
      .executeTakeFirstOrThrow()
    expect(Number(count)).toBe(1)

    // Relay publishes to the queue, worker fans out to the live socket.
    expect(await ctx.relay.relayOnce()).toBe(1)
    await ctx.queue.waitUntilIdle()

    expect(socket.sent).toHaveLength(1)
    const msg = JSON.parse(socket.sent[0]!)
    expect(msg.type).toBe('notification')
    expect(msg.data.type).toBe('mention')
  })

  it('stores the notification even when the user is offline (REST fetchable)', async () => {
    const alice = await login(app, 'alice@example.com')
    const bob = await login(app, 'bob@example.com')

    await app.inject({
      method: 'POST',
      url: '/notifications',
      headers: { authorization: bearer(alice.accessToken) },
      payload: { userId: bob.user.id, type: 'dm', payload: { text: 'offline' } },
    })

    // bob has no live socket, but the notification is persisted.
    const list = await app.inject({
      method: 'GET',
      url: '/notifications',
      headers: { authorization: bearer(bob.accessToken) },
    })
    expect(list.statusCode).toBe(200)
    const body = list.json()
    expect(body.total).toBe(1)
    expect(body.items[0].type).toBe('dm')
  })

  it('marks a notification as read', async () => {
    const alice = await login(app, 'alice@example.com')
    const bob = await login(app, 'bob@example.com')

    const created = await app.inject({
      method: 'POST',
      url: '/notifications',
      headers: { authorization: bearer(alice.accessToken) },
      payload: { userId: bob.user.id, type: 'dm', payload: {} },
    })
    const id = created.json().id as string

    const read = await app.inject({
      method: 'POST',
      url: `/notifications/${id}/read`,
      headers: { authorization: bearer(bob.accessToken) },
    })
    expect(read.statusCode).toBe(204)

    const list = await app.inject({
      method: 'GET',
      url: '/notifications',
      headers: { authorization: bearer(bob.accessToken) },
    })
    expect(list.json().items[0].readAt).not.toBeNull()
  })

  it('requires authentication', async () => {
    const res = await app.inject({ method: 'POST', url: '/notifications', payload: { userId: 'x', type: 'dm' } })
    expect(res.statusCode).toBe(401)
  })
})
