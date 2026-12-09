import { z } from 'zod'
import type { Equipment } from '../library'
import type { Exercise, Settings, Units } from '../types'

/**
 * The kinds of weight a gym steps by: bar plates (barbells and plate-loaded machines), the dumbbell
 * rack, and the pin-loaded stack of cables and most machines.
 */
export const STEP_KINDS = ['plates', 'dumbbell', 'stack'] as const
export type StepKind = (typeof STEP_KINDS)[number]
/** The smallest step of each kind, in the user's units. */
export type Steps = Record<StepKind, number>

/** The smallest steps a gym might have, per kind and unit. */
export const STEP_OPTIONS: Record<StepKind, Record<Units, number[]>> = {
  plates: { kg: [1.25, 2.5, 5], lb: [2.5, 5, 10] },
  dumbbell: { kg: [2, 2.5, 5], lb: [2.5, 5, 10] },
  stack: { kg: [2.5, 5, 10], lb: [5, 10, 15] },
}
/** The common case, and what an unset setting reads as. */
const DEFAULT_STEP: Record<StepKind, Record<Units, number>> = {
  plates: { kg: 2.5, lb: 2.5 },
  dumbbell: { kg: 2.5, lb: 5 },
  stack: { kg: 2.5, lb: 5 },
}

/** The empty bars a gym might have: technique, women's and men's Olympic bars. */
export const BAR_OPTIONS: Record<Units, number[]> = { kg: [10, 15, 20], lb: [15, 35, 45] }

type StepSettings = Pick<Settings, 'units' | 'plate' | 'dumbbellStep' | 'stackStep' | 'sameStep'>

/**
 * What the user's barbell weights hold: 0, the plates only; one of the bars in this unit, that bar and the plates; or
 * undefined, not said. Nothing is assumed: many lifters do not know their gym's bar, and many log the plates alone.
 */
export function barOf(settings: Pick<Settings, 'units' | 'bar'>): number | undefined {
  const bar = settings.bar
  return bar === 0 || (bar !== undefined && BAR_OPTIONS[settings.units].includes(bar)) ? bar : undefined
}

/**
 * The steps in force: each setting when it is one of its kind's options in this unit, else the common
 * one. "Same for all" puts the plate on every kind.
 */
export function stepsOf(settings: StepSettings): Steps {
  const read = (kind: StepKind, value: number | undefined) =>
    value !== undefined && STEP_OPTIONS[kind][settings.units].includes(value)
      ? value
      : DEFAULT_STEP[kind][settings.units]
  const plates = read('plates', settings.plate)
  if (settings.sameStep) return { plates, dumbbell: plates, stack: plates }
  return { plates, dumbbell: read('dumbbell', settings.dumbbellStep), stack: read('stack', settings.stackStep) }
}

/**
 * Which kind of weight a lift steps by. Kettlebells come in fixed sizes like dumbbells. A lift the library does not
 * know steps like a stack.
 */
export function stepKind(equipment?: Equipment, plateLoaded?: boolean): StepKind {
  if (equipment === 'barbell' || plateLoaded) return 'plates'
  if (equipment === 'dumbbell' || equipment === 'kettlebell') return 'dumbbell'
  return 'stack'
}

/** The step a lift goes up by. Bar plates go on in pairs, one each side, so twice the smallest. */
export function incrementFor(
  units: Units,
  equipment?: Equipment,
  steps: Steps = stepsOf({ units }),
  plateLoaded?: boolean,
): number {
  const kind = stepKind(equipment, plateLoaded)
  return kind === 'plates' ? 2 * steps.plates : steps[kind]
}

/** Curls and triceps work go on an EZ or fixed bar, lighter than the Olympic one: the gym's bar is not theirs. */
const LIGHT_BAR_MUSCLES = new Set(['biceps', 'triceps'])

/** The heaviest bar a lift can be given: past any real bar, short of a slip of the thumb. */
export const BAR_MAX: Record<Units, number> = { kg: 50, lb: 110 }

/** What a lift is loaded on, as the library says: the equipment, a plate-loaded machine, plates on one sleeve. */
export interface Loading {
  equipment?: Equipment
  plateLoaded?: boolean
  oneSleeve?: boolean
}

/**
 * What a plate-loaded lift's logged weight holds besides its plates, or undefined when that is not known, so its plates
 * cannot be told. A plate-loaded machine and a lift on one sleeve (a T-bar row) count plates only. A barbell lift's own
 * bar comes first (0, plates only); without one it is the user's barbell weights (see `barOf`), the gym's bar only for
 * lifts on the Olympic bar: curls and triceps work go on another bar, so for them only "plates only" carries over.
 */
export function plateBase(
  lift: Pick<Exercise, 'loadType'> & Partial<Pick<Exercise, 'bar' | 'muscle'>>,
  loading: Loading,
  gymBar: number | undefined,
): number | undefined {
  if (lift.loadType !== 'weight' || stepKind(loading.equipment, loading.plateLoaded) !== 'plates') return undefined
  if (loading.plateLoaded || loading.oneSleeve) return 0
  if (lift.bar !== undefined) return lift.bar
  if (gymBar === 0 || LIGHT_BAR_MUSCLES.has(lift.muscle ?? '')) return gymBar === 0 ? 0 : undefined
  return gymBar
}

const barEntry = (units: Units) =>
  z
    .string()
    .trim()
    .transform((s) => s.replace(',', '.'))
    .pipe(z.union([z.literal(''), z.string().transform(Number).pipe(z.number().nonnegative().max(BAR_MAX[units]))]))

/**
 * A lift's bar as typed in its editor: blank follows the user's barbell weights (`bar` undefined), 0 is plates only;
 * anything but a weight up to `BAR_MAX` fails.
 */
export function readBar(text: string, units: Units): { ok: true; bar: number | undefined } | { ok: false } {
  const read = barEntry(units).safeParse(text)
  if (!read.success) return { ok: false }
  return { ok: true, bar: read.data === '' ? undefined : read.data }
}

/** Rest between sets, in seconds. Big lifts get 2-3 min, small ones 60-90 s. */
export function restSecondsFor(exercise: Pick<Exercise, 'repMax' | 'loadType' | 'muscle'>): number {
  if (exercise.loadType === 'time') return 60
  if (exercise.repMax <= 10) return 150
  return 90
}
