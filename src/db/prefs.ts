import { eq } from 'drizzle-orm'
import { getDb } from './handle'
import { prefs } from './schema'

/** A pref the phone keeps outside the training log: the mail address, the backup folder. */
export async function getPref(key: string): Promise<string | null> {
  const db = await getDb()
  const rows = await db.select().from(prefs).where(eq(prefs.key, key)).limit(1)
  return rows[0]?.value ?? null
}

export async function setPref(key: string, value: string | null): Promise<void> {
  const db = await getDb()
  if (value === null) await db.delete(prefs).where(eq(prefs.key, key))
  else await db.insert(prefs).values({ key, value }).onConflictDoUpdate({ target: prefs.key, set: { value } })
}
