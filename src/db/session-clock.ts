import { z } from 'zod'
import type { LoggedSet, Workout } from '@/lib/types'
import { getPref, setPref } from './backup'

// Stored with the active workout, separately from the native notification's short-lived receipts.
const KEY = 'session-clock'
const instant = z.number().int().nonnegative()
const times = z.record(z.string(), instant)
const clockSchema = z.object({
  workout: z.string(),
  activity: instant,
  times,
  pauses: z.array(z.tuple([instant, instant])),
})
const receiptSchema = z.object({ workout: z.string(), times })
type Clock = z.infer<typeof clockSchema>

async function read(key: string): Promise<unknown> {
  const value = await getPref(key)
  if (!value) return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

async function clock(w: Workout): Promise<Clock> {
  const result = clockSchema.safeParse(await read(KEY))
  return result.success && result.data.workout === w.id
    ? result.data
    : { workout: w.id, activity: Date.parse(w.startedAt), times: {}, pauses: [] }
}

export async function sessionTiming(w: Workout, now: number) {
  const data = await clock(w)
  const native = receiptSchema.safeParse(await read('session-controls'))
  const receipts = native.success && native.data.workout === w.id ? native.data.times : {}
  const start = Date.parse(w.startedAt)
  let lastSet: number | undefined
  for (const entry of w.entries) {
    entry.sets.forEach((set, i) => {
      if (!set.done) return
      const key = `${entry.exerciseId}:${i}`
      const time = data.times[key] ?? receipts[key]
      if (time !== undefined && time >= start && time <= now && (lastSet === undefined || time > lastSet))
        lastSet = time
    })
  }
  const activity = Math.max(
    start,
    lastSet ?? 0,
    data.activity <= now ? data.activity : 0,
    w.pausedAt ? Date.parse(w.pausedAt) : 0,
  )
  return { activity, lastSet, pauses: data.pauses }
}

/** Caller holds the same transaction as the workout edit. A number change never re-dates a checked set. */
export async function recordActivity(
  w: Workout,
  now: number,
  change?: { exerciseId: string; sets: LoggedSet[] },
  resume = false,
) {
  const data = await clock(w)
  if (change) {
    const before = w.entries.find((e) => e.exerciseId === change.exerciseId)?.sets ?? []
    for (let i = 0; i < Math.max(before.length, change.sets.length); i++) {
      const key = `${change.exerciseId}:${i}`
      if (!change.sets[i]?.done) delete data.times[key]
      else if (!before[i]?.done) data.times[key] = now
    }
  }
  if (resume && w.pausedAt) data.pauses.push([Date.parse(w.pausedAt), now])
  data.activity = now
  await setPref(KEY, JSON.stringify(data))
}

export const clearSessionClock = () => setPref(KEY, null)
