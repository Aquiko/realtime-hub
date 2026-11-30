import type { FastifyInstance } from 'fastify'
import type { ConnectionManager } from '../../core/connection-manager.js'
import { authenticate, authenticateWs } from '../../plugins/auth.js'

export function registerWsRoute(app: FastifyInstance, connections: ConnectionManager): void {
  app.get('/ws', { websocket: true, preHandler: [authenticateWs] }, (socket, req) => {
    const userId = req.user!.id
    connections.add(userId, socket)
    socket.send(JSON.stringify({ type: 'connected', data: { userId } }))

    socket.on('close', () => connections.remove(userId, socket))
    socket.on('error', () => connections.remove(userId, socket))

    socket.on('message', (raw: Buffer | string) => {
      const text = raw.toString()
      if (text === 'ping') socket.send(JSON.stringify({ type: 'pong' }))
    })
  })

  app.get(
    '/presence',
    { preHandler: [authenticate] },
    async () => ({ online: connections.presence() }),
  )
}
