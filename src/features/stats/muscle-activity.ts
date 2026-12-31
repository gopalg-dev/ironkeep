import { ACTIVITY_MUSCLES, type ActivityMuscle } from '@/lib/body-figures'
import { findLibraryByName, nameKey } from '@/lib/library'
import { LIBRARY } from '@/lib/library-data'
import { liftIdentity } from '@/lib/logic/lift-identity'
import { addDays, dayKey, effectiveSets, finished, keyTime, MUSCLE_LABEL, startOfWeek } from '@/lib/logic/stats'
import type { Workout, WorkoutEntry } from '@/lib/types'

export const RANGES = ['7', '30', '90', 'plan'] as const
export type ActivityRange = (typeof RANGES)[number]
export const LABEL: Record<ActivityMuscle, string> = {
  ...MUSCLE_LABEL,
  glutes: 'Glutes',
  forearms: 'Forearms',
  traps: 'Traps',
  'lower back': 'Lower back',
  lats: 'Lats',
  adductors: 'Adductors',
}

function region(tag: string): ActivityMuscle | undefined {
  if (tag === 'middle back') return 'back'
  if (tag === 'abdominals') return 'abs'
  if (tag === 'quadriceps') return 'quads'
  return ACTIVITY_MUSCLES.find((m) => m === tag)
}

// The bundled weighted variants have no separate library rows. Keep their planned
// primary group and use the base movement for supporting muscles only.
const weightedVariants = new Map([
  ['weighteddips', 'Dips'],
  ['weightedpushups', 'Push-ups'],
])

export function regions(entry: Pick<WorkoutEntry, 'name' | 'muscle' | 'loadType'>) {
  const name = entry.name.normalize('NFKC')
  const known = findLibraryByName(LIBRARY, name)
  const variant = !known && entry.loadType === 'weight' ? weightedVariants.get(nameKey(name)) : undefined
  const tags =
    known?.loadType === entry.loadType
      ? known.muscles
      : variant
        ? [entry.muscle, ...(findLibraryByName(LIBRARY, variant)?.muscles ?? [])]
        : []
  const primary = region(tags[0] ?? '') ?? entry.muscle
  const secondary = new Set<ActivityMuscle>()
  for (const tag of tags.slice(1)) {
    const m = region(tag)
    if (m && m !== primary) secondary.add(m)
  }
  return { primary, secondary }
}

export function activityWindow(end: string, range: ActivityRange) {
  const at = new Date(keyTime(end))
  const start = range === 'plan' ? startOfWeek(at) : addDays(at, 1 - Number(range))
  return { start: dayKey(start), end }
}

export interface ActivityRow {
  muscle: ActivityMuscle
  done: number
  indirect: number
  last?: string
  lastIndirect?: string
}
export interface Contribution {
  id: string
  name: string
  done: number
  indirect: number
}
export interface MuscleSession extends Contribution {
  at: string
}

export function muscleActivity(workouts: Workout[], end: string, range: ActivityRange, selected?: ActivityMuscle) {
  const { start } = activityWindow(end, range)
  const rows = new Map<ActivityMuscle, ActivityRow>()
  for (const muscle of ACTIVITY_MUSCLES) rows.set(muscle, { muscle, done: 0, indirect: 0 })
  const monday = startOfWeek(new Date(keyTime(end)))
  const weeks = Array.from({ length: 8 }, (_, i) => ({
    start: dayKey(addDays(monday, 7 * (i - 7))),
    done: 0,
    indirect: 0,
  }))
  const byWeek = new Map(weeks.map((w) => [w.start, w]))
  const lifts = new Map<string, Contribution>()
  const sessions: MuscleSession[] = []
  const days = new Set<string>()
  const indirectDays = new Set<string>()
  let firstWeek: string | undefined
  let total = 0
  let sessionCount = 0
  for (const w of finished(workouts)) {
    const date = dayKey(w.finishedAt)
    if (date > end) break
    const inRange = date >= start
    const session = { id: w.id, name: w.dayName, at: w.finishedAt, done: 0, indirect: 0 }
    let logged = 0
    for (const entry of w.entries) {
      const count = effectiveSets(entry).length
      if (!count) continue
      firstWeek ??= dayKey(startOfWeek(new Date(w.finishedAt)))
      const { primary, secondary } = regions(entry)
      const row = rows.get(primary)
      if (!row) continue
      row.last = w.finishedAt
      if (inRange) {
        row.done += count
        logged += count
      }
      for (const m of secondary) {
        const related = rows.get(m)
        if (related) {
          related.lastIndirect = w.finishedAt
          if (inRange) related.indirect += count / 2
        }
      }
      if (!selected || (selected !== primary && !secondary.has(selected))) continue
      const direct = selected === primary
      const week = byWeek.get(dayKey(startOfWeek(new Date(w.finishedAt))))
      if (week) {
        if (direct) week.done += count
        else week.indirect += count / 2
      }
      if (!inRange) continue
      const id = liftIdentity(entry)
      const lift = lifts.get(id) ?? { id, name: entry.name, done: 0, indirect: 0 }
      if (direct) {
        session.done += count
        lift.done += count
        days.add(date)
      } else {
        indirectDays.add(date)
        session.indirect += count / 2
        lift.indirect += count / 2
      }
      lifts.set(id, lift)
    }
    if (logged) {
      total += logged
      sessionCount++
    }
    if (session.done || session.indirect) sessions.push(session)
  }
  return {
    start,
    end,
    total,
    sessionCount,
    rows: [...rows.values()].sort((a, b) => b.done - a.done || b.indirect - a.indirect),
    selected: selected ? rows.get(selected) : undefined,
    weeks: weeks.filter((w) => firstWeek && w.start >= firstWeek),
    days,
    indirectDays,
    lifts: [...lifts.values()].sort((a, b) => b.done - a.done || b.indirect - a.indirect),
    sessions: sessions.reverse(),
  }
}
export type Activity = ReturnType<typeof muscleActivity>
