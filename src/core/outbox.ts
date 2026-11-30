import type { Kysely } from 'kysely'
import type { DB } from '../db/types.js'
import type { Queue } from '../lib/queue/queue.js'

/**
 * Transactional outbox relay: business code writes an event to `outbox_events`
 * in the same DB transaction as its state change; this relay then publishes
 * unpublished events to the queue and marks them published.
 *
 * `FOR UPDATE ... SKIP LOCKED` lets multiple relay instances poll safely
 * without double-publishing.
 */
export class OutboxRelay {
  private timer: NodeJS.Timeout | undefined

  constructor(
    private readonly db: Kysely<DB>,
    private readonly queue: Queue,
    private readonly batchSize = 50,
  ) {}

  async relayOnce(): Promise<number> {
    return this.db.transaction().execute(async (trx) => {
      const events = await trx
        .selectFrom('outbox_events')
        .selectAll()
        .where('publishedAt', 'is', null)
        .orderBy('createdAt', 'asc')
        .limit(this.batchSize)
        .forUpdate()
        .skipLocked()
        .execute()

      for (const event of events) {
        await this.queue.enqueue(event.eventType, JSON.parse(event.payload))
        await trx
          .updateTable('outbox_events')
          .set({ publishedAt: new Date() })
          .where('id', '=', event.id)
          .execute()
      }

      return events.length
    })
  }

  start(intervalMs: number): void {
    if (this.timer) return
    this.timer = setInterval(() => {
      void this.relayOnce().catch((err) => {
        // eslint-disable-next-line no-console
        console.error('[outbox] relay failed', err)
      })
    }, intervalMs)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = undefined
  }
}
