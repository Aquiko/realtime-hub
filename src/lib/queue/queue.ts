export interface QueueJob {
  id: string
  type: string
  payload: any
}

/**
 * A minimal job-queue abstraction so the same worker code runs against
 * an in-process queue (dev/test) or BullMQ/Redis (production).
 */
export interface Queue {
  enqueue(type: string, payload: unknown): Promise<string>
  process(type: string, handler: (job: QueueJob) => Promise<void>): Promise<void>
  /** Resolves once queued jobs have been drained. Test-only convenience. */
  waitUntilIdle(): Promise<void>
  close(): Promise<void>
}
