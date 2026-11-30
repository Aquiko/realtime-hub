import type { ConnectionManager } from './connection-manager.js'
import type { Queue } from '../lib/queue/queue.js'

interface NotificationCreatedPayload {
  notificationId: string
  userId: string
  type: string
  payload: unknown
}

/**
 * Registers queue consumers. The notification worker is the real-time fan-out
 * step: it receives the event from the queue and pushes it over the user's
 * live WebSocket connections (if any).
 */
export async function registerWorkers(
  queue: Queue,
  connections: ConnectionManager,
): Promise<void> {
  await queue.process('notification.created', async (job) => {
    const p = job.payload as NotificationCreatedPayload
    connections.pushToUser(p.userId, {
      type: 'notification',
      data: { id: p.notificationId, type: p.type, payload: p.payload },
    })
  })

  // Second job type demonstrating general background work (e.g. email).
  await queue.process('email.send', async (job) => {
    const p = job.payload as { email: string; subject: string }
    // In a real system this would call an email provider; here we just log.
    // eslint-disable-next-line no-console
    console.log(`[email.send] to=${p.email} subject=${p.subject}`)
  })
}
