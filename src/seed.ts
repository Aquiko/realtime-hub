import type { Kysely } from 'kysely'
import type { DB } from './db/types.js'
import { newId } from './lib/ids.js'
import { hashPassword } from './lib/password.js'

export const DEMO_USERS = [
  { email: 'alice@example.com', password: 'password123', name: 'Alice' },
  { email: 'bob@example.com', password: 'password123', name: 'Bob' },
] as const

export async function seedUsers(db: Kysely<DB>): Promise<void> {
  const existing = await db.selectFrom('users').select('id').executeTakeFirst()
  if (existing) return

  await db
    .insertInto('users')
    .values(
      await Promise.all(
        DEMO_USERS.map(async (u) => ({
          id: newId(),
          email: u.email,
          passwordHash: await hashPassword(u.password),
          name: u.name,
        })),
      ),
    )
    .execute()
}
