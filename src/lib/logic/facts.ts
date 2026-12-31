import type { Exercise, LiftBest, LoadType, LoggedSet, SetTarget, Units, WorkoutEntry } from '../types'
import { liftBests } from './bests'
import { incrementFor, type Loading, plateBase, type Steps, stepKind } from './progression'
import { doneOf, topOf } from './set-score'
import { fmtWeight } from './units'

/**
 * What a lift shows when a session starts: what was done last time, and plain facts about its last sessions. Never a
 * target. The weight and the reps are the lifter's call; the app only says what happened.
 */

/** One earlier session of an exercise, newest first in a history, with how that session felt. */
export interface PastEntry {
  entry: Pick<WorkoutEntry, 'repMin' | 'repMax' | 'sets'>
  /** When the session was finished, as an ISO instant. */
  at: string
  /** 1 easy, 2 ok, 3 hard, 4 too much. */
  effort?: number
}

export interface LiftStart {
  /** Blank sets, one per planned set. Nothing is logged until the user marks a set done. */
  sets: LoggedSet[]
  /** What each set starts from, by index: last time's set. Shown as placeholders; logged when a set is ticked as is. */
  prefill?: SetTarget[]
  /** "Last time 60 kg × 8, 8, 7." and a fact or two. */
  hint?: string
  /** The best earlier sessions, when they beat last time. */
  bests?: LiftBest[]
}

/** The newest sessions the facts in a hint read: enough to say "same weight for 6 sessions". */
export const FACT_SESSIONS = 6
/** Sessions at one weight before the run is worth a line. */
export const SAME_WEIGHT_SESSIONS = 3
/** Sessions in a row of a bodyweight lift with every set under the range before its alternate is named. */
export const UNDER_SESSIONS = 3
/** A step over this share of the load is named at the top of the range: 10%, the top of the ACSM's band. */
const BIG_STEP = 0.1

/** Last time's sets, one per planned set; sets past the last one done repeat it. */
function carried(done: LoggedSet[], n: number): SetTarget[] {
  return Array.from({ length: n }, (_, i) => {
    const s = done[Math.min(i, done.length - 1)]
    return {
      ...(s.weight !== undefined ? { weight: s.weight } : {}),
      ...(s.reps !== undefined ? { reps: s.reps } : {}),
      ...(s.seconds !== undefined ? { seconds: s.seconds } : {}),
    }
  })
}

/**
 * Last time's set at `index`, as the prefill holds it, for a set added once the session has started (the +1 set):
 * the set done at that place last time, or the last one done when last time had fewer. Undefined on a first session.
 */
export function lastTimeSet(history: Pick<PastEntry, 'entry'>[], index: number): SetTarget | undefined {
  const done = history.map((h) => doneOf(h.entry)).find((d) => d.length > 0)
  return done ? carried(done, index + 1)[index] : undefined
}

const totalReps = (d: LoggedSet[]) => d.reduce((n, s) => n + (s.reps ?? 0), 0)

/**
 * A lift's sets done in one session, as its hint opens: "Last time 60 kg × 8, 8, 7." for one weight across the sets,
 * "Last time 10 × 12, 12.5 × 10, 15 kg × 8." for a pyramid, "Last time 8, 7, 6." for reps, "Last time 30, 30 s."
 */
export function lastTimeLine(loadType: LoadType, done: LoggedSet[], units: Units): string {
  if (loadType === 'weight') {
    const top = topOf(done)
    return done.every((s) => (s.weight ?? 0) === top)
      ? `Last time ${fmtWeight(top, units)} × ${done.map((s) => s.reps ?? 0).join(', ')}.`
      : `Last time ${done
          .map((s, i) => `${fmtWeight(s.weight, i === done.length - 1 ? units : undefined)} × ${s.reps ?? 0}`)
          .join(', ')}.`
  }
  if (loadType === 'bodyweight') return `Last time ${done.map((s) => s.reps ?? 0).join(', ')}.`
  return `Last time ${done.map((s) => s.seconds ?? 0).join(', ')} s.`
}

/**
 * How a lift starts today, from all its sessions (newest first): last time's sets to start from, the bests that beat
 * it, and facts from the last `FACT_SESSIONS`. Weight lifts say whether every set reached the top of the range (with the size of the next step when it is over a tenth of
 * the load), how many sessions in a row sat at one weight and whether the reps climbed there, and a session rated too
 * much. A lift's first session starts blank: nothing is put in a set the user did not do.
 */
export function liftStart(
  exercise: Pick<Exercise, 'repMin' | 'repMax' | 'loadType'> &
    Partial<Pick<Exercise, 'alternates' | 'muscle' | 'intent' | 'bar'>>,
  targetSets: number,
  history: PastEntry[],
  units: Units,
  /** What the lift is done on, the gym's smallest steps and what the user's barbell weights hold (see `barOf`). */
  gym: Loading & { steps?: Steps; bar?: number } = {},
): LiftStart {
  const sets: LoggedSet[] = Array.from({ length: targetSets }, () => ({ done: false }))
  const past = history.filter((h) => doneOf(h.entry).length > 0).slice(0, FACT_SESSIONS)
  const last = past[0]
  if (!last) return { sets }
  const done = doneOf(last.entry)
  const prefill = carried(done, targetSets)
  const better = liftBests(exercise.loadType, targetSets, history)
  const bests = better.length > 0 ? { bests: better } : {}
  const sameRange = (entry: PastEntry['entry']) => entry.repMin === exercise.repMin && entry.repMax === exercise.repMax
  const allAtTop = (key: 'reps' | 'seconds') =>
    sameRange(last.entry) && done.length >= targetSets && done.every((s) => (s[key] ?? 0) >= exercise.repMax)
  const tooMuch = last.effort === 4 ? ' Rated too much.' : ''

  if (exercise.loadType === 'weight') {
    const top = topOf(done)
    const lastLine = lastTimeLine('weight', done, units)
    let fact = ''
    if (allAtTop('reps')) {
      fact = ' Top of the range on every set.'
      const inc = incrementFor(units, gym.equipment, gym.steps, gym.plateLoaded)
      // A share of the load only when the load is whole: plates logged without their bar or sled would overstate it.
      const whole =
        stepKind(gym.equipment, gym.plateLoaded) !== 'plates' || (plateBase(exercise, gym, gym.bar) ?? 0) > 0
      if (exercise.intent !== 'maintain' && whole && top > 0 && inc > top * BIG_STEP) {
        fact += ` The next step, ${fmtWeight(top + inc, units)}, is ${Math.round((inc / top) * 100)}% more.`
      }
    } else {
      // The run of sessions at this weight, newest first, and whether the reps climbed along it.
      let run = 0
      while (run < past.length && topOf(doneOf(past[run].entry)) === top) run++
      if (run >= SAME_WEIGHT_SESSIONS) {
        const climbing = totalReps(done) > totalReps(doneOf(past[run - 1].entry))
        const n = `${run}${run === FACT_SESSIONS ? '+' : ''}`
        fact = climbing ? ` Same weight for ${n} sessions, reps climbing.` : ` Same weight for ${n} sessions.`
      }
    }
    return { sets, prefill, hint: `${lastLine}${fact}${tooMuch}`, ...bests }
  }

  if (exercise.loadType === 'bodyweight') {
    let fact = allAtTop('reps') ? ' Top of the range on every set.' : ''
    // Three sessions with every set under the range; the plan may hold an easier way to the same muscle.
    const under =
      past.length >= UNDER_SESSIONS &&
      past
        .slice(0, UNDER_SESSIONS)
        .every((h) => sameRange(h.entry) && doneOf(h.entry).every((s) => (s.reps ?? 0) < exercise.repMin))
    if (under) {
      const alternate = exercise.alternates?.[0]
      fact = ` Under ${exercise.repMin} for ${UNDER_SESSIONS} sessions.${alternate ? ` ${alternate} is its alternate on Plan.` : ''}`
    }
    return { sets, prefill, hint: `${lastTimeLine('bodyweight', done, units)}${fact}${tooMuch}`, ...bests }
  }

  const fact = allAtTop('seconds') ? ' Top of the range on every set.' : ''
  return { sets, prefill, hint: `${lastTimeLine('time', done, units)}${fact}${tooMuch}`, ...bests }
}
