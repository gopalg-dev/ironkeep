import type { LoggedSet, WorkoutEntry } from '../types'

/*
 * What a set is logged as when it is ticked: its own numbers, else the set's target from earlier
 * sessions, else the nearest earlier set of this session, else the rep range. Pure, shared by the
 * session's logger and the session editor.
 */

type Prefilled = Pick<WorkoutEntry, 'prefill'>
type Key = 'weight' | 'reps' | 'seconds'

/**
 * The nearest earlier set's value, its own or else its target, so a blank set can borrow from it. A set added past
 * last time's count has no target of its own; it takes what the set before it stands for, not the floor, even before
 * any set is logged.
 */
function lastFilled(entry: Prefilled, sets: LoggedSet[], index: number, key: Key): number | undefined {
  for (let i = index - 1; i >= 0; i--) {
    const v = sets[i]?.[key] ?? entry.prefill?.[i]?.[key]
    if (v !== undefined) return v
  }
  return undefined
}

/**
 * What a blank field stands for: the set's own target from earlier sessions, else the nearest earlier
 * set in this session (`lastFilled`). Undefined when neither is known.
 */
export function prefillFor(entry: Prefilled, sets: LoggedSet[], index: number, key: Key): number | undefined {
  return entry.prefill?.[index]?.[key] ?? lastFilled(entry, sets, index, key)
}

/** The weight a set would be logged at: its own, else its target. Undefined when none is above zero. */
export function weightFor(entry: Prefilled, sets: LoggedSet[], index: number): number | undefined {
  const w = sets[index]?.weight ?? prefillFor(entry, sets, index, 'weight')
  return w !== undefined && w > 0 ? w : undefined
}

/** Whether a set can be marked done: a weight set needs a weight above zero, the others always can. */
export function canComplete(
  entry: Pick<WorkoutEntry, 'loadType'> & Prefilled,
  sets: LoggedSet[],
  index: number,
): boolean {
  return entry.loadType !== 'weight' || weightFor(entry, sets, index) !== undefined
}

/**
 * Marks a set done, filling blanks from the set's target, the nearest earlier set, or the rep range;
 * marks a done set not done again. A weight set with no weight stays as it is.
 */
export function completeSet(
  entry: Pick<WorkoutEntry, 'loadType' | 'repMin'> & Prefilled,
  sets: LoggedSet[],
  index: number,
): LoggedSet[] {
  const at = sets[index]
  if (!at) return sets
  if (!at.done && !canComplete(entry, sets, index)) return sets
  return sets.map((s, i) => {
    if (i !== index) return s
    const done = !s.done
    if (!done) return { ...s, done }
    if (entry.loadType === 'time') {
      return { ...s, seconds: s.seconds ?? prefillFor(entry, sets, index, 'seconds') ?? entry.repMin, done }
    }
    const reps = s.reps ?? prefillFor(entry, sets, index, 'reps') ?? entry.repMin
    if (entry.loadType === 'weight') return { ...s, weight: weightFor(entry, sets, index), reps, done }
    return { ...s, reps, done }
  })
}

/** The set being worked: the first one not done, or none once every set is. */
export function currentSet(sets: LoggedSet[]): number | undefined {
  const i = sets.findIndex((s) => !s.done)
  return i === -1 ? undefined : i
}

/** What the pad shows for a set: its own number, else its target, else the floor given. */
export function shownValue(
  entry: Prefilled,
  sets: LoggedSet[],
  index: number,
  key: Key,
  floor: number,
): { value: number; own: boolean } {
  const own = sets[index]?.[key]
  if (own !== undefined) return { value: own, own: true }
  return { value: prefillFor(entry, sets, index, key) ?? floor, own: false }
}

/** One set as zen's strip shows it: its reps (seconds for a timed lift), its weight, and whether both are its own. */
export interface SetSummary {
  count: number
  weight?: number
  own: boolean
}

/**
 * Every set of a lift as zen's strip shows it, each as the pad would, and whether the weight differs between the
 * sets (a ramp or a back-off), the only time the strip spells the weight out.
 */
export function setSummaries(
  entry: Pick<WorkoutEntry, 'loadType' | 'repMin'> & Prefilled,
  sets: LoggedSet[],
): { sets: SetSummary[]; weightVaries: boolean } {
  const key = entry.loadType === 'time' ? 'seconds' : 'reps'
  const summaries = sets.map((_, i): SetSummary => {
    const count = shownValue(entry, sets, i, key, entry.repMin)
    if (entry.loadType !== 'weight') return { count: count.value, own: count.own }
    const weight = shownValue(entry, sets, i, 'weight', 0)
    return { count: count.value, weight: weight.value, own: count.own && weight.own }
  })
  return { sets: summaries, weightVaries: new Set(summaries.map((s) => s.weight)).size > 1 }
}

/**
 * The fewest and the most sets one lift holds, in the plan and in a session. Ten takes the highest-volume programs in
 * use (German Volume Training is ten sets of ten); past it a tap is a slip, not a plan, and every set stays in view.
 * Sets already logged past it (an older session, an imported plan) are kept: only adding stops.
 */
export const MIN_SETS = 1
export const MAX_SETS = 10

/** Whether a lift in a session can take one more set. */
export const canAddSet = (sets: readonly unknown[]): boolean => sets.length < MAX_SETS

/** The most set tiles a row holds before the sets share rows. */
export const ONE_ROW = 6
/** The most tiles in each row once they share. */
const PER_ROW = 5

/**
 * A lift's sets laid out as rows of tiles: one row up to six, then split evenly over as few rows of up to five as hold
 * them all (seven sets are four and three, ten are five and five), so every set is in view.
 */
export function setRows<T>(items: readonly T[]): T[][] {
  if (items.length === 0) return []
  const per = Math.ceil(items.length / (items.length <= ONE_ROW ? 1 : Math.ceil(items.length / PER_ROW)))
  const rows: T[][] = []
  for (let at = 0; at < items.length; at += per) rows.push(items.slice(at, at + per))
  return rows
}
