import type { LiftBest, LoadType, LoggedSet, Units } from '../types'
import type { PastEntry } from './facts'
import { doneOf, topOf } from './set-score'
import { fmtWeight } from './units'

/**
 * A lift's best earlier sessions, shown beside "Last time" so one light session does not hide a better one. Like is
 * compared with like: reps at one weight, never a one-rep-max estimate across weights, which is unreliable at high reps.
 */

/** The reps (or seconds) of a session's done sets, in the order performed; only those at `weight` when one is given. */
function valuesOf(entry: PastEntry['entry'], loadType: LoadType, weight?: number): number[] {
  return doneOf(entry)
    .filter((s) => weight === undefined || (s.weight ?? 0) === weight)
    .map((s) => (loadType === 'time' ? s.seconds : s.reps) ?? 0)
    .filter((v) => v > 0)
}

/** The strongest `targetSets` sets added up, so extra sets do not make a session better. */
function scoreOf(values: number[], targetSets: number): number {
  return [...values]
    .sort((a, b) => b - a)
    .slice(0, targetSets)
    .reduce((n, v) => n + v, 0)
}

/** The session that scores highest and above `floor`; `sessions` run newest first, so a tie stays with the newest. */
function strongest(sessions: PastEntry[], loadType: LoadType, targetSets: number, floor: number, weight?: number) {
  let best: { values: number[]; at: string } | undefined
  let top = floor
  for (const { entry, at } of sessions) {
    const values = valuesOf(entry, loadType, weight)
    const score = scoreOf(values, targetSets)
    if (score <= top) continue
    top = score
    best = { values, at }
  }
  return best
}

const heavierThan = (weight: number) => (s: LoggedSet) => (s.weight ?? 0) > weight && (s.reps ?? 0) > 0

/**
 * What a lift did better than last time, from all its sessions, newest first. A weight lift: the best session at last
 * time's top weight, and the best one at the heaviest weight when that is heavier. Bodyweight and timed work: the best
 * session. Empty when last time is the best, or there is no history.
 */
export function liftBests(loadType: LoadType, targetSets: number, history: PastEntry[]): LiftBest[] {
  const [last, ...earlier] = history.filter((h) => doneOf(h.entry).length > 0)
  if (!last) return []
  const weight = loadType === 'weight' ? topOf(doneOf(last.entry)) : undefined
  const floor = scoreOf(valuesOf(last.entry, loadType, weight), targetSets)
  const same = strongest(earlier, loadType, targetSets, floor, weight)
  if (weight === undefined) return same ? [{ kind: 'overall', ...same }] : []

  const heavier = earlier.flatMap((h) => doneOf(h.entry).filter(heavierThan(weight)))
  const heaviest = heavier.length > 0 ? topOf(heavier) : undefined
  const heavy = heaviest !== undefined ? strongest(earlier, loadType, targetSets, 0, heaviest) : undefined
  return [
    ...(same ? [{ kind: 'at-weight' as const, weight, ...same }] : []),
    ...(heavy ? [{ kind: 'heaviest' as const, weight: heaviest, ...heavy }] : []),
  ]
}

/** A best in words, without its date: "Best at 7.5 kg" and "20, 20, 20". */
export function bestText(best: LiftBest, loadType: LoadType, units: Units): { label: string; value: string } {
  const values = `${best.values.join(', ')}${loadType === 'time' ? ' s' : ''}`
  if (best.kind === 'at-weight') return { label: `Best at ${fmtWeight(best.weight, units)}`, value: values }
  if (best.kind === 'heaviest') return { label: 'Heaviest', value: `${fmtWeight(best.weight, units)} × ${values}` }
  return { label: 'Best', value: values }
}
