import { sql } from 'drizzle-orm'
import { convertGym, convertPlan, convertTape, convertWeighIn, convertWorkout } from '@/lib/convert-units'
import type { Units } from '@/lib/types'
import { inBatches } from './batches'
import { type AppDb, getDb, withTransaction } from './handle'
import { getSettings, saveSettings } from './repo'
import { bodyweights, measurements, plans, workouts } from './schema'

/**
 * Switches the phone to the other unit and writes everything logged over into it: sets, bars, weigh-ins, tape and the
 * gym's steps. One transaction, so no log is ever left in the wrong unit. Does nothing when the phone is on it.
 */
export async function changeUnits(to: Units): Promise<void> {
  const db = await getDb()
  await withTransaction(async () => {
    const own = await getSettings()
    if (own.units === to) return
    await convertLogs(db, to)
    await saveSettings(convertGym(own, to))
  })
}

/** The logs and plans over into the other unit, inside the caller's transaction. */
export async function convertLogs(db: AppDb, to: Units): Promise<void> {
  const [ws, bs, ms, ps] = await Promise.all([
    db.select().from(workouts),
    db.select().from(bodyweights),
    db.select().from(measurements),
    db.select().from(plans),
  ])
  const sessions = ws.map((w) => ({
    ...convertWorkout(w, to),
    // An open session works its hints out again, in the new unit.
    historyRevision: w.status === 'in_progress' ? 0 : w.historyRevision,
  }))
  // Rows that are there already, so each insert is an update of a whole batch.
  await inBatches(sessions, (batch) =>
    db
      .insert(workouts)
      .values(batch)
      .onConflictDoUpdate({
        target: workouts.id,
        set: { entries: sql`excluded.entries`, historyRevision: sql`excluded.history_revision` },
      }),
  )
  await inBatches(
    bs.map((b) => convertWeighIn(b, to)),
    (batch) =>
      db
        .insert(bodyweights)
        .values(batch)
        .onConflictDoUpdate({ target: bodyweights.id, set: { weight: sql`excluded.weight` } }),
  )
  const tape = ms.map((m) => ({
    ...m,
    ...convertTape({ arm: m.arm ?? undefined, chest: m.chest ?? undefined, waist: m.waist ?? undefined }, to),
  }))
  await inBatches(tape, (batch) =>
    db
      .insert(measurements)
      .values(batch)
      .onConflictDoUpdate({
        target: measurements.id,
        set: { arm: sql`excluded.arm`, chest: sql`excluded.chest`, waist: sql`excluded.waist` },
      }),
  )
  await inBatches(
    ps.map((p) => convertPlan(p, to)),
    (batch) =>
      db
        .insert(plans)
        .values(batch)
        .onConflictDoUpdate({ target: plans.split, set: { days: sql`excluded.days` } }),
  )
}
