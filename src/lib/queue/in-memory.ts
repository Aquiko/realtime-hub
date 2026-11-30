import { newId } from '../ids.js'
import type { Queue, QueueJob } from './queue.js'

/** Single-process FIFO queue for dev/test. */
export class InMemoryQueue implements Queue {
  private readonly handlers = new Map<string, (job: QueueJob) => Promise<void>>()
  private readonly pending: QueueJob[] = []
  private draining = false

  async enqueue(type: string, payload: unknown): Promise<string> {
    const job: QueueJob = { id: newId(), type, payload }
    this.pending.push(job)
    void this.drain()
    return job.id
  }

  async process(type: string, handler: (job: QueueJob) => Promise<void>): Promise<void> {
    this.handlers.set(type, handler)
  }

  private async drain(): Promise<void> {
    if (this.draining) return
    this.draining = true
    try {
      while (this.pending.length > 0) {
        const job = this.pending.shift()!
        const handler = this.handlers.get(job.type)
        if (!handler) continue
        try {
          await handler(job)
        } catch (err) {
          // eslint-disable-next-line no-console
          console.error('[queue] handler failed', job.type, err)
        }
      }
    } finally {
      this.draining = false
      if (this.pending.length > 0) void this.drain()
    }
  }

  async waitUntilIdle(): Promise<void> {
    while (this.draining || this.pending.length > 0) {
      await new Promise((resolve) => setTimeout(resolve, 5))
    }
  }

  async close(): Promise<void> {}
}
