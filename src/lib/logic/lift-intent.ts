import type { Exercise, LoadType, Plan, PlanDay } from '../types'
import { liftIdentity } from './lift-identity'

/** Legacy and mixed imports remain progression-oriented until every matching plan line says maintain. */
export function maintainedLifts(plan: Plan): Set<string> {
  const lifts = plan.days.flatMap((day) => day.exercises)
  const progressing = new Set(lifts.filter((ex) => ex.intent !== 'maintain').map(liftIdentity))
  return new Set(lifts.filter((ex) => ex.intent === 'maintain' && !progressing.has(liftIdentity(ex))).map(liftIdentity))
}

/**
 * The line whose goal and bar a line being edited shows until they are changed there: the line itself while it stays
 * the same lift (name and load type), else that lift on another day. A lift added or renamed to one already in the plan
 * so takes the goal and bar it has there, and saving it changes nothing on those days (see `withEditedDay`).
 */
export function sameLiftAs(
  lift: { name: string; loadType: LoadType },
  line: Exercise | null,
  others: readonly Exercise[],
): Exercise | undefined {
  const key = liftIdentity(lift)
  return line && liftIdentity(line) === key ? line : others.find((e) => liftIdentity(e) === key)
}

/**
 * Apply a day edit, carrying what the user explicitly changed on a lift to the same lift (matching name and load type)
 * on the plan's other days: its training goal, and its empty bar (the same lift is done on the same bar). A bar cleared
 * on one line clears it on the others; a renamed or swapped lift brings no bar of its own, so it clears none.
 */
export function withEditedDay(plan: Plan, day: PlanDay): Plan {
  const previous = plan.days.find((d) => d.id === day.id)
  if (!previous) throw new Error('Day not found')
  const intents = new Map<string, Exercise['intent']>()
  const bars = new Map<string, number | undefined>()
  for (const ex of day.exercises) {
    const old = previous.exercises.find((e) => e.id === ex.id)
    const same = old !== undefined && liftIdentity(old) === liftIdentity(ex)
    if (ex.intent !== undefined && (!same || old?.intent !== ex.intent)) intents.set(liftIdentity(ex), ex.intent)
    if (same ? old?.bar !== ex.bar : ex.bar !== undefined) bars.set(liftIdentity(ex), ex.bar)
  }
  return {
    ...plan,
    days: plan.days.map((d) => {
      const next = d.id === day.id ? day : d
      return {
        ...next,
        exercises: next.exercises.map((ex) => {
          const key = liftIdentity(ex)
          let out = ex
          const intent = intents.get(key)
          if (intent) out = { ...out, intent }
          if (bars.has(key)) {
            const { bar: _old, ...rest } = out
            const bar = bars.get(key)
            out = bar === undefined ? rest : { ...rest, bar }
          }
          return out
        }),
      }
    }),
  }
}
