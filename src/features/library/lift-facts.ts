import { lastTimeLine } from '@/lib/logic/facts'
import { type LiftData, liftsFrom, trendsOf } from '@/lib/logic/lift-groups'
import { liftIdentity, liftNameKey } from '@/lib/logic/lift-identity'
import type { Trend } from '@/lib/logic/trend'
import type { Plan, Units, Workout } from '@/lib/types'

/** One way a lift was logged (with weight, reps or time): its record and its newest session. */
export interface LiftRecord {
  lift: LiftData
  trend: Trend
  /** "Last time 60 kg × 8, 8, 7." */
  last: string
}

/** What the user's own data says about a lift, for its page in the library. */
export interface LiftFacts {
  /** The notes the user wrote on this lift in the plan, once each. */
  notes: string[]
  /** Its alternates on the plan, in the plan's order, once each. */
  alternates: string[]
  /** Its record, one per way it was logged; none before its first session. */
  records: LiftRecord[]
}

const once = (items: string[]): string[] => [...new Set(items)]

/**
 * A lift's notes and alternates from the plan, and its record from the sessions (newest first): the same lift by
 * name on any plan day, as Stats groups it.
 */
export function liftFacts(name: string, plan: Plan, workouts: Workout[], units: Units, now: Date): LiftFacts {
  const key = liftNameKey(name)
  const lines = plan.days.flatMap((d) => d.exercises).filter((e) => liftNameKey(e.name) === key)
  const notes = once(lines.flatMap((e) => (e.note?.trim() ? [e.note.trim()] : [])))
  const alternates = once(lines.flatMap((e) => e.alternates ?? [])).filter((a) => liftNameKey(a) !== key)
  const lifts = liftsFrom(plan, workouts).filter((l) => liftNameKey(l.ex.name) === key)
  const { byLift } = trendsOf(lifts, now)
  const records = lifts.flatMap((lift) => {
    const done = workouts
      .flatMap((w) => w.entries.filter((e) => liftIdentity(e) === lift.key))
      .map((e) => e.sets.filter((s) => s.done))
      .find((sets) => sets.length > 0)
    return done
      ? [{ lift, trend: byLift.get(lift.key) ?? 'new', last: lastTimeLine(lift.ex.loadType, done, units) }]
      : []
  })
  return { notes, alternates, records }
}
