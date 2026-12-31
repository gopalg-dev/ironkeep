import type { Backup } from './backup'
import { convertPlan, convertTape, convertWeighIn, convertWeight, convertWorkout } from './convert-units'
import type { Units } from './types'

/*
 * A backup in four parts, each restored or left alone. The web app and the Android app hold the same copy of this
 * file, so a choice means the same on both.
 */

export const RESTORE_PARTS = ['plans', 'sessions', 'body', 'settings'] as const
export type RestorePart = (typeof RESTORE_PARTS)[number]

type Settings = Backup['settings']
type OwnUnits = Pick<Settings, 'units' | 'setupDone'>

/** Settings that say where the lifter is in the plans, or on the scale: they go with that part, not with Settings. */
const PLAN_KEYS = ['split', 'schedule', 'rolledPast'] as const
const BODY_KEYS = ['bodyweight', 'nudges'] as const
/** The unit, and what is written in it: the plates, the racks and the bar of the lifter's gym. */
const GYM_KEYS = ['units', 'plate', 'dumbbellStep', 'stackStep', 'sameStep', 'bar'] as const

export const PART_LABEL: Record<RestorePart, string> = {
  plans: 'Plans',
  sessions: 'Sessions',
  body: 'Weigh-ins and measurements',
  settings: 'Settings',
}

const count = (n: number, one: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : `${one}s`}`

/** What each part of a backup holds. */
export function partFacts(backup: Backup): Record<RestorePart, string> {
  const done = backup.workouts.filter((w) => w.status === 'done').length
  const running = backup.workouts.length - done
  return {
    plans: count(backup.plans.length, 'plan'),
    sessions: `${count(done, 'session')}${running ? ', 1 in progress' : ''}`,
    body: `${count(backup.bodyweights.length, 'weigh-in')}, ${count(backup.measurements.length, 'measurement')}`,
    settings: 'Units, weight steps, goal and the rest',
  }
}

/**
 * The unit after a restore. With everything taken it is the backup's, as it is before setup, when nothing is logged
 * yet. Else it stays, since what is left alone is written in it, and the backup's numbers are converted.
 */
export function unitsAfter(own: OwnUnits, backup: Backup, parts: readonly RestorePart[]): Units {
  return !own.setupDone || RESTORE_PARTS.every((p) => parts.includes(p)) ? backup.settings.units : own.units
}

/** What a restore of `parts` does to the unit, or null when both sides have the same one. */
export function unitsNote(
  own: OwnUnits,
  backup: Backup,
  parts: readonly RestorePart[],
  owner: 'account' | 'phone',
): string | null {
  const from = backup.settings.units
  if (own.units === from || parts.length === 0) return null
  const to = unitsAfter(own, backup, parts)
  if (to === from) return `This ${owner} changes to ${from}.`
  return `This ${owner} stays in ${to}. The backup is in ${from}, so its weights and tape sizes are converted.`
}

/** What to write for `parts`: the settings merged with what is there, the rest in the unit those settings name. */
export function restorePlan(own: Settings, backup: Backup, parts: readonly RestorePart[]): Backup {
  if (parts.length === 0) throw new Error('Pick at least one part to restore.')
  const to = unitsAfter(own, backup, parts)
  const from = to === backup.settings.units ? backup : inUnits(backup, to)
  return { ...from, settings: settingsAfter(own, from.settings, parts) }
}

function inUnits(backup: Backup, to: Units): Backup {
  const { bodyweight } = backup.settings
  return {
    ...backup,
    settings: {
      ...backup.settings,
      bodyweight: bodyweight === undefined ? undefined : convertWeight(bodyweight, to),
    },
    plans: backup.plans.map((p) => convertPlan(p, to)),
    workouts: backup.workouts.map((w) => convertWorkout(w, to)),
    bodyweights: backup.bodyweights.map((b) => convertWeighIn(b, to)),
    measurements: backup.measurements.map((m) => convertTape(m, to)),
  }
}

/** The settings after a restore of `parts`: all of the backup's when every part is taken. */
function settingsAfter(own: Settings, backup: Settings, parts: readonly RestorePart[]): Settings {
  const takes = (part: RestorePart) => parts.includes(part)
  if (RESTORE_PARTS.every(takes)) return backup
  // Before setup the unit is the backup's, whichever part is taken; after it, the plates are only of use in their unit.
  const gym = !own.setupDone || (takes('settings') && own.units === backup.units) ? backup : own
  const joined = [own.joinedAt, takes('sessions') ? backup.joinedAt : undefined].filter((at) => at !== undefined).sort()
  return {
    ...(takes('settings') ? backup : own),
    ...pick(gym, GYM_KEYS),
    ...pick(takes('plans') ? backup : own, PLAN_KEYS),
    ...pick(takes('body') ? backup : own, BODY_KEYS),
    // The calendar opens at the first day of either history.
    joinedAt: joined[0],
    // A plan has to be picked too before setup is over.
    setupDone: own.setupDone || (takes('settings') && takes('plans') && backup.setupDone),
  }
}

/** The named settings, an unset one too, so that it takes the place of a set one. */
function pick<K extends keyof Settings>(from: Settings, keys: readonly K[]): Pick<Settings, K> {
  return Object.fromEntries(keys.map((key) => [key, from[key]])) as Pick<Settings, K>
}
