import type { AppConfig } from '../../config.js'
import { BullQueueAdapter } from './bull.js'
import { InMemoryQueue } from './in-memory.js'
import type { Queue } from './queue.js'

export type { Queue, QueueJob } from './queue.js'
export { InMemoryQueue } from './in-memory.js'
export { BullQueueAdapter } from './bull.js'

export function createQueue(config: AppConfig): Queue {
  if (config.REDIS_URL) return new BullQueueAdapter(config.REDIS_URL)
  return new InMemoryQueue()
}
