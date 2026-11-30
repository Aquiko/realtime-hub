import type { Generated } from 'kysely'

export interface UserTable {
  id: string
  email: string
  passwordHash: string
  name: string
  createdAt: Generated<Date>
}

export interface NotificationTable {
  id: string
  userId: string
  type: string
  /** JSON-serialized payload. */
  payload: string
  readAt: Generated<Date | null>
  createdAt: Generated<Date>
}

export interface OutboxEventTable {
  id: string
  eventType: string
  /** JSON-serialized event payload. */
  payload: string
  createdAt: Generated<Date>
  publishedAt: Generated<Date | null>
}

export interface DB {
  users: UserTable
  notifications: NotificationTable
  outbox_events: OutboxEventTable
}
