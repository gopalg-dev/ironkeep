import type { DayType, Exercise, LiftBest, Plan, Workout } from '../types'
import { liftBests } from './bests'
import type { PastEntry } from './facts'
import { groupedWorkouts, liftIdentity } from './lift-identity'
import { maintainedLifts } from './lift-intent'
import { effectiveSets, finished, type WeeklyPoint, weeklyStrength } from './stats'
import { liftTrend, type Trend } from './trend'

export type Lift = Pick<Exercise, 'id' | 'name' | 'loadType' | 'intent'> & { type: DayType }
export interface LiftData {
  key: string
  ex: Lift
  weeks: WeeklyPoint[]
  /** Earlier sessions that beat the last one (see `liftBests`). Empty when the last one is the best. */
  bests: LiftBest[]
}

/** Every finished session of each lift, newest first. */
function sessionsByLift(grouped: Workout[]): Map<string, PastEntry[]> {
  const out = new Map<string, PastEntry[]>()
  for (const w of finished(grouped).reverse()) {
    for (const entry of w.entries) {
      if (effectiveSets(entry).length === 0) continue
      out.set(entry.exerciseId, [...(out.get(entry.exerciseId) ?? []), { entry, at: w.finishedAt }])
    }
  }
  return out
}

/** One history and one status per named lift/mode, across plan days, imports and retired IDs. */
export function liftsFrom(plan: Plan, workouts: Workout[]): LiftData[] {
  const planned: Lift[] = plan.days.flatMap((d) => d.exercises.map((e) => ({ ...e, type: d.type })))
  const keyFirst: Lift[] = plan.days.flatMap((d) => {
    const first = d.exercises[0]
    return first ? [{ ...first, type: d.type }] : []
  })
  const logged: Lift[] = workouts.flatMap((w) =>
    w.entries.map((e) => ({ id: e.exerciseId, name: e.name, loadType: e.loadType, type: w.dayType })),
  )
  const grouped = groupedWorkouts(workouts)
  const sessions = sessionsByLift(grouped)
  const plannedSets = new Map<string, number>()
  for (const ex of plan.days.flatMap((d) => d.exercises)) {
    const identity = liftIdentity(ex)
    plannedSets.set(identity, Math.max(ex.sets, plannedSets.get(identity) ?? 0))
  }
  const maintained = maintainedLifts(plan)
  const seen = new Set<string>()
  const lifts: LiftData[] = []
  for (const ex of [...keyFirst, ...planned, ...logged]) {
    const identity = liftIdentity(ex)
    if (seen.has(identity)) continue
    seen.add(identity)
    const weeks = weeklyStrength(grouped, identity)
    if (weeks.length === 0) continue
    const history = sessions.get(identity) ?? []
    // A lift off the plan has no set count of its own: its last session's stands in.
    const sets = plannedSets.get(identity) ?? (history[0] ? effectiveSets(history[0].entry).length : 0)
    lifts.push({
      key: identity,
      ex: { ...ex, intent: maintained.has(identity) ? 'maintain' : 'progress' },
      weeks,
      bests: liftBests(ex.loadType, sets, history),
    })
  }
  return lifts
}

/** Each identity receives exactly one bucket; the counts therefore partition the All list. */
export function trendsOf(lifts: LiftData[], now: Date): { byLift: Map<string, Trend>; counts: Map<Trend, number> } {
  const byLift = new Map(lifts.map((l) => [l.key, liftTrend(l.weeks, now)]))
  const counts = new Map<Trend, number>()
  for (const trend of byLift.values()) counts.set(trend, (counts.get(trend) ?? 0) + 1)
  return { byLift, counts }
}
