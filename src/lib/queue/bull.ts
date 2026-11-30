import { Queue as BullQueue, Worker } from 'bullmq'
import type { Queue, QueueJob } from './queue.js'

/** BullMQ/Redis-backed queue for production. */
export class BullQueueAdapter implements Queue {
  private readonly connection: { host: string; port: number; password?: string }
  private readonly queue: BullQueue
  private readonly handlers = new Map<string, (job: QueueJob) => Promise<void>>()
  private worker: Worker | undefined

  constructor(url: string) {
    const u = new URL(url)
    this.connection = {
      host: u.hostname,
      port: Number(u.port || '6379'),
      password: u.password || undefined,
    }
    this.queue = new BullQueue('realtime-hub', { connection: this.connection })
  }

  async enqueue(type: string, payload: unknown): Promise<string> {
    const job = await this.queue.add(type, payload)
    return String(job.id)
  }

  async process(type: string, handler: (job: QueueJob) => Promise<void>): Promise<void> {
    this.handlers.set(type, handler)
    if (!this.worker) {
      this.worker = new Worker(
        'realtime-hub',
        async (job) => {
          const h = this.handlers.get(job.name)
          if (h) await h({ id: String(job.id), type: job.name, payload: job.data })
        },
        { connection: this.connection },
      )
    }
  }

  async waitUntilIdle(): Promise<void> {
    // BullMQ manages its own scheduling; nothing to drain here.
  }

  async close(): Promise<void> {
    await this.worker?.close()
    await this.queue.close()
  }
}
