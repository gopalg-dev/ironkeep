import { and, count, eq, isNotNull, ne } from 'drizzle-orm'
import { backupSchema, parseBackup, settingsSchema } from '@/lib/backup'
import { RESTORE_PARTS, type RestorePart, restorePlan } from '@/lib/restore-parts'
import type { BodyweightLog, MeasurementLog, PlanDay, Settings, Workout } from '@/lib/types'
import { inBatches } from './batches'
import { getDb, withTransaction } from './handle'
import { bodyweights, measurements, plans, prefs, settings, workouts } from './schema'
import { convertLogs } from './units'

/*
 * The backup envelope (requirements 7.3): everything the phone holds, from every table, so that a
 * restore on another phone gives the same database. Settings, every plan slot, every session
 * (one in progress included), the weigh-ins, the tape, and the phone's own preferences.
 */

export const BACKUP_APP = 'ironkeep'
export const BACKUP_VERSION = 1

export interface PlanSlot {
  split: string
  days: PlanDay[]
  updatedAt: string
}

export interface Backup {
  app: typeof BACKUP_APP
  version: typeof BACKUP_VERSION
  exportedAt: string
  settings: Partial<Settings>
  plans: PlanSlot[]
  workouts: Workout[]
  bodyweights: BodyweightLog[]
  measurements: MeasurementLog[]
  prefs: Record<string, string>
}

/** The settings row's id, as the repository keeps it. */
const SETTINGS_ROW = 1

const drop = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o)) as T

/** Everything, as one object. */
export async function exportBackup(now = new Date()): Promise<Backup> {
  const db = await getDb()
  const [s, ps, ws, bs, ms, pr] = await Promise.all([
    db.select().from(settings).limit(1),
    db.select().from(plans),
    db.select().from(workouts),
    db.select().from(bodyweights),
    db.select().from(measurements),
    db.select().from(prefs),
  ])
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    settings: s[0]?.value ?? {},
    plans: ps.map((p) => ({ split: p.split, days: p.days, updatedAt: p.updatedAt })),
    workouts: ws.map((w) =>
      drop({
        id: w.id,
        dayId: w.dayId,
        dayName: w.dayName,
        dayType: w.dayType,
        startedAt: w.startedAt,
        ...(w.finishedAt ? { finishedAt: w.finishedAt } : {}),
        ...(w.pausedAt ? { pausedAt: w.pausedAt } : {}),
        ...(w.pausedMs != null ? { pausedMs: w.pausedMs } : {}),
        status: w.status,
        entries: w.entries,
        ...(w.effort != null ? { effort: w.effort } : {}),
        ...(w.note ? { note: w.note } : {}),
      }),
    ),
    bodyweights: bs.map((b) => ({ id: b.id, date: b.date, day: b.day, weight: b.weight })),
    measurements: ms.map((m) => ({
      id: m.id,
      date: m.date,
      day: m.day,
      ...(m.arm != null ? { arm: m.arm } : {}),
      ...(m.chest != null ? { chest: m.chest } : {}),
      ...(m.waist != null ? { waist: m.waist } : {}),
    })),
    // Native action receipts are local and must never revive old controls after restore.
    prefs: Object.fromEntries(pr.filter((p) => p.key !== SESSION_CONTROLS).map((p) => [p.key, p.value])),
  }
}

/** Whether a parsed file is a backup of this app. */
export function isBackup(value: unknown): value is Backup {
  return backupSchema.safeParse(value).success
}

/** Native action receipts, local to this phone: never in a backup. */
const SESSION_CONTROLS = 'session-controls'

/**
 * Replaces the picked parts with the backup's, in one transaction: all of it lands, or none of it. A part left out
 * stays as it is, and what comes in is converted to the unit of what stays.
 */
export async function restoreBackup(input: unknown, parts: readonly RestorePart[] = RESTORE_PARTS): Promise<void> {
  const backup = parseBackup(JSON.stringify(input))
  const db = await getDb()
  await withTransaction(async () => {
    const [mine] = await db.select().from(settings).limit(1)
    const own = settingsSchema.parse(mine?.value ?? {})
    const b = restorePlan(own, backup, parts)
    // Before setup the phone takes the backup's unit, and what it already holds goes along.
    if (parts.length < RESTORE_PARTS.length && b.settings.units !== own.units) await convertLogs(db, b.settings.units)
    await db.delete(settings)
    await db.insert(settings).values({ id: SETTINGS_ROW, value: b.settings })
    if (parts.includes('plans')) {
      await db.delete(plans)
      await inBatches(b.plans, (batch) => db.insert(plans).values(batch))
    }
    if (parts.includes('sessions')) {
      await db.delete(workouts)
      // The controls of a session go with it.
      await db.delete(prefs).where(eq(prefs.key, SESSION_CONTROLS))
      await inBatches(b.workouts, (batch) =>
        db.insert(workouts).values(
          batch.map((w) => ({
            id: w.id,
            dayId: w.dayId,
            dayName: w.dayName,
            dayType: w.dayType,
            startedAt: w.startedAt,
            finishedAt: w.finishedAt ?? null,
            pausedAt: w.pausedAt ?? null,
            pausedMs: w.pausedMs ?? null,
            status: w.status,
            effort: w.effort ?? null,
            note: w.note ?? null,
            entries: w.entries,
          })),
        ),
      )
    }
    if (parts.includes('body')) {
      await db.delete(bodyweights)
      await db.delete(measurements)
      await inBatches(b.bodyweights, (batch) =>
        db
          .insert(bodyweights)
          .values(batch.map((l) => ({ id: l.id, date: l.date, day: l.day ?? l.date.slice(0, 10), weight: l.weight }))),
      )
      await inBatches(b.measurements, (batch) =>
        db.insert(measurements).values(
          batch.map((m) => ({
            id: m.id,
            date: m.date,
            day: m.day ?? m.date.slice(0, 10),
            arm: m.arm ?? null,
            chest: m.chest ?? null,
            waist: m.waist ?? null,
          })),
        ),
      )
    }
    if (parts.includes('settings')) {
      await db.delete(prefs).where(ne(prefs.key, SESSION_CONTROLS))
      const kept = Object.entries(b.prefs).filter(([key]) => key !== SESSION_CONTROLS)
      await inBatches(kept, (batch) => db.insert(prefs).values(batch.map(([key, value]) => ({ key, value }))))
    }
  })
}

export interface DataCounts {
  sessions: number
  sets: number
  /** Months from the first finished session to now, at least one once there is a session. */
  months: number
  weighIns: number
  tapeDays: number
}

async function rowCount(table: typeof workouts | typeof bodyweights | typeof measurements): Promise<number> {
  const db = await getDb()
  const [row] = await db.select({ n: count() }).from(table)
  return row?.n ?? 0
}

/** Whether anything is logged on the phone. */
export async function hasLogs(): Promise<boolean> {
  const counts = await Promise.all([rowCount(workouts), rowCount(bodyweights), rowCount(measurements)])
  return counts.some((n) => n > 0)
}

/** What the phone holds, for the Your data page. */
export async function dataCounts(now = new Date()): Promise<DataCounts> {
  const db = await getDb()
  const [done, weighIns, tapeDays] = await Promise.all([
    db
      .select({ finishedAt: workouts.finishedAt, entries: workouts.entries })
      .from(workouts)
      .where(and(eq(workouts.status, 'done'), isNotNull(workouts.finishedAt))),
    rowCount(bodyweights),
    rowCount(measurements),
  ])
  const sets = done.reduce((n, w) => n + w.entries.reduce((k, e) => k + e.sets.filter((s) => s.done).length, 0), 0)
  const first = done.map((w) => new Date(w.finishedAt as string).getTime()).sort((a, b) => a - b)[0]
  const months = first === undefined ? 0 : Math.max(1, Math.round((now.getTime() - first) / (30.44 * 86_400_000)))
  return { sessions: done.length, sets, months, weighIns, tapeDays }
}
