import { BAR_OPTIONS, STEP_OPTIONS } from './logic/progression'
import type { Settings, Units } from './types'

/*
 * Logs hold bare numbers: weights in the unit Settings names, tape in cm beside kg and in inches beside lb. These
 * functions write a log over into the other unit. The web app and the Android app hold the same copy of this file.
 */

const LB_IN_KG = 2.2046226218
const CM_IN_INCH = 2.54
/** A bar this close to one the other unit has is that bar: a 20 kg bar is a 45 lb bar, not a 44.09 lb one. */
const SAME_BAR = 2
/** The heaviest bar a lift may have, in either unit. */
const BAR_MAX = 50

const hundredths = (n: number) => Math.round(n * 100) / 100

/** Plates in lb add up to a multiple of this. A weight a hundredth off one was logged in lb: 134.99 is 135. */
const LB_PLATES = 2.5

export function convertWeight(n: number, to: Units): number {
  if (to === 'kg') return hundredths(n / LB_IN_KG)
  const exact = hundredths(n * LB_IN_KG)
  const loaded = Math.round(exact / LB_PLATES) * LB_PLATES
  return Math.abs(exact - loaded) < 0.011 ? loaded : exact
}
/** One decimal more than a weight: an inch is large. A size a hair off a hundredth of a cm was logged in cm. */
export function convertLength(n: number, to: Units): number {
  const exact = Math.round((to === 'lb' ? n / CM_IN_INCH : n * CM_IN_INCH) * 1000) / 1000
  if (to === 'lb') return exact
  return Math.abs(exact - hundredths(exact)) < 0.0015 ? hundredths(exact) : exact
}

/** The bar the other unit's gym has in its place. 0, the plates only, stays 0; one past the limit is left unsaid. */
export function convertBar(bar: number, to: Units): number | undefined {
  if (bar === 0) return 0
  const exact = convertWeight(bar, to)
  const known = BAR_OPTIONS[to].find((b) => Math.abs(b - exact) <= SAME_BAR)
  return known ?? (exact <= BAR_MAX ? exact : undefined)
}

const weighed = <T extends { weight?: number }>(row: T, to: Units): T =>
  row.weight === undefined ? row : { ...row, weight: convertWeight(row.weight, to) }

interface EntryWeights {
  bar?: number
  hint?: string
  prefill?: { weight?: number }[]
  bests?: { weight?: number }[]
  sets: { weight?: number }[]
}

export function convertWorkout<T extends { entries: EntryWeights[] }>(workout: T, to: Units): T {
  return {
    ...workout,
    entries: workout.entries.map((entry) => {
      // The hint is a sentence with weights in it, about a session still open. It goes; the numbers stay.
      const { hint: _hint, ...kept } = entry
      return {
        ...kept,
        ...(entry.bar === undefined ? {} : { bar: convertBar(entry.bar, to) }),
        ...(entry.prefill ? { prefill: entry.prefill.map((s) => weighed(s, to)) } : {}),
        ...(entry.bests ? { bests: entry.bests.map((s) => weighed(s, to)) } : {}),
        sets: entry.sets.map((s) => weighed(s, to)),
      }
    }),
  }
}

export const convertWeighIn = <T extends { weight: number }>(log: T, to: Units): T => weighed(log, to)

export function convertTape<T extends { arm?: number; chest?: number; waist?: number }>(log: T, to: Units): T {
  const out = { ...log }
  for (const site of ['arm', 'chest', 'waist'] as const) {
    const value = log[site]
    if (value !== undefined) out[site] = convertLength(value, to)
  }
  return out
}

export function convertPlan<T extends { days: { exercises: { bar?: number | null }[] }[] }>(plan: T, to: Units): T {
  return {
    ...plan,
    days: plan.days.map((day) => ({
      ...day,
      exercises: day.exercises.map((e) => (typeof e.bar === 'number' ? { ...e, bar: convertBar(e.bar, to) } : e)),
    })),
  }
}

type GymSettings = Pick<Settings, 'units' | 'plate' | 'dumbbellStep' | 'stackStep' | 'bar' | 'bodyweight'>

/** The settings that are numbers in a unit. A step or a bar becomes the one in its place in the other unit's gym. */
export function convertGym(own: GymSettings, to: Units): GymSettings {
  const twin = (options: Record<Units, number[]>, value: number | undefined) =>
    value === undefined ? undefined : options[to][options[own.units].indexOf(value)]
  return {
    units: to,
    plate: twin(STEP_OPTIONS.plates, own.plate),
    dumbbellStep: twin(STEP_OPTIONS.dumbbell, own.dumbbellStep),
    stackStep: twin(STEP_OPTIONS.stack, own.stackStep),
    bar: own.bar === 0 ? 0 : twin(BAR_OPTIONS, own.bar),
    bodyweight: own.bodyweight === undefined ? undefined : convertWeight(own.bodyweight, to),
  }
}
