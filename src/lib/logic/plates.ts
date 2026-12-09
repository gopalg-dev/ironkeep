import type { Units, WorkoutEntry } from '../types'
import { plateBase, type Steps } from './progression'
import { fmtWeight } from './units'

/** The plates a gym has, heaviest first. */
const PLATES: Record<Units, number[]> = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] }
/** Every plate is a whole number of these: the sums are worked in whole numbers. */
const PLATE_GRAIN = 0.25

export type PlateLoad =
  | { kind: 'plates'; perSide: number[] }
  | { kind: 'under' }
  | { kind: 'none' }
  | { kind: 'notLoadable' }

/**
 * The plates on each side (or on the one sleeve) that make a weight: `base` is what the weight holds besides them (see
 * `plateBase`), `smallest` the gym's smallest plate. The fewest plates, heaviest first; heaviest-first greed misses some
 * (30 lb a side from 10s, past a 25). `none` at the base itself, `under` below it, `notLoadable` when no plates make it.
 */
export function platesFor(weight: number, base: number, smallest: number, units: Units, sides: 1 | 2): PlateLoad {
  if (weight < base) return { kind: 'under' }
  if (weight === base) return { kind: 'none' }
  const grain = (w: number) => Math.round(w / PLATE_GRAIN)
  const target = (weight - base) / sides
  const goal = grain(target)
  const plates = PLATES[units].filter((p) => p >= smallest).map(grain)
  if (Math.abs(goal * PLATE_GRAIN - target) > 1e-9 || plates.length === 0) return { kind: 'notLoadable' }
  // fewest[n]: the fewest plates that sum to n grains.
  const fewest = new Array<number>(goal + 1).fill(Number.POSITIVE_INFINITY)
  fewest[0] = 0
  for (let n = 1; n <= goal; n++) {
    for (const p of plates) if (p <= n && fewest[n - p] + 1 < fewest[n]) fewest[n] = fewest[n - p] + 1
  }
  if (!Number.isFinite(fewest[goal])) return { kind: 'notLoadable' }
  const perSide: number[] = []
  for (let n = goal; n > 0; ) {
    const p = plates.find((q) => q <= n && fewest[n - q] === fewest[n] - 1)
    if (p === undefined) return { kind: 'notLoadable' }
    perSide.push(p * PLATE_GRAIN)
    n -= p
  }
  return { kind: 'plates', perSide }
}

/** A plate's weight as printed on it: 1.25, not rounded to 1.3. */
const plateText = (n: number) => String(Number(n.toFixed(2)))

/**
 * The line under a plate-loaded lift's weight while a set is worked: the plates on each side, heaviest first ("20 · 10 ·
 * 2.5 a side"), or on the sleeve of a T-bar row; under the bar, or no plates make it. Nothing at the bar or at 0, and
 * nothing when the lift is not plate-loaded or its logged weight's bar is not known (see `plateBase`).
 */
export function plateLine(
  entry: Pick<WorkoutEntry, 'loadType' | 'muscle' | 'equipment' | 'plateLoaded' | 'oneSleeve' | 'bar'>,
  weight: number,
  units: Units,
  steps: Pick<Steps, 'plates'>,
  gymBar: number | undefined,
): string | undefined {
  const base = plateBase(entry, entry, gymBar)
  if (base === undefined || weight <= 0) return undefined
  const sides = entry.oneSleeve ? 1 : 2
  const load = platesFor(weight, base, steps.plates, units, sides)
  switch (load.kind) {
    case 'plates':
      return `${load.perSide.map(plateText).join(' · ')} ${sides === 1 ? 'on the sleeve' : 'a side'}`
    case 'under':
      return `Under the ${fmtWeight(base, units)} bar`
    case 'notLoadable':
      return `Not loadable with ${plateText(steps.plates)} ${units} plates`
    case 'none':
      return undefined
  }
}
