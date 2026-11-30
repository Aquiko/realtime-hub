import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { bearer, buildTestApp, login, type TestCtx } from './helpers.js'

/** Wraps a WebSocket with a message queue to avoid losing early frames. */
function collect(ws: WebSocket) {
  const buffer: string[] = []
  const waiters: Array<(m: string) => void> = []
  ws.onmessage = (ev) => {
    const m = ev.data as string
    const w = waiters.shift()
    if (w) w(m)
    else buffer.push(m)
  }
  const next = (timeoutMs = 5000): Promise<string> => {
    if (buffer.length > 0) return Promise.resolve(buffer.shift()!)
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('timeout waiting for ws message')), timeoutMs)
      waiters.push((m) => {
        clearTimeout(t)
        resolve(m)
      })
    })
  }
  return { next }
}

describe('websocket end-to-end', () => {
  let ctx: TestCtx
  let base: string

  beforeEach(async () => {
    ctx = await buildTestApp()
    await ctx.app.listen({ host: '127.0.0.1', port: 0 })
    const addr = ctx.app.server.address() as { port: number }
    base = `ws://127.0.0.1:${addr.port}`
  })

  afterEach(async () => {
    await ctx.app.close()
    await ctx.destroy()
  })

  it('pushes a notification to a connected client in real time', async () => {
    const bob = await login(ctx.app, 'bob@example.com')
    const alice = await login(ctx.app, 'alice@example.com')

    const ws = new WebSocket(`${base}/ws?token=${bob.accessToken}`)
    const messages = collect(ws)

    await new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve()
      ws.onerror = (e) => reject(e)
    })

    // Server sends a handshake confirmation.
    expect(JSON.parse(await messages.next()).type).toBe('connected')

    // Trigger a notification for bob; the relay + worker deliver it over WS.
    await ctx.app.inject({
      method: 'POST',
      url: '/notifications',
      headers: { authorization: bearer(alice.accessToken) },
      payload: { userId: bob.user.id, type: 'mention', payload: { text: 'real-time!' } },
    })
    await ctx.relay.relayOnce()
    await ctx.queue.waitUntilIdle()

    const msg = JSON.parse(await messages.next())
    expect(msg.type).toBe('notification')
    expect(msg.data.type).toBe('mention')

    ws.close()
  })

  it('rejects an unauthenticated websocket connection', async () => {
    const ws = new WebSocket(`${base}/ws`)
    const err = await new Promise<Error>((resolve) => {
      ws.onerror = () => resolve(new Error('connection failed'))
      // A 401 during handshake means onerror fires without onopen.
    })
    expect(err).toBeInstanceOf(Error)
    ws.close()
  })
})
