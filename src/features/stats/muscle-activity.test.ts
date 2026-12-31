import { describe, expect, it } from '@jest/globals'
import { ACTIVITY_MUSCLES } from '@/lib/body-figures'
import { findLibraryByName } from '@/lib/library'
import { LIBRARY } from '@/lib/library-data'
import { dayKey } from '@/lib/logic/stats'
import { SEED_DAYS } from '@/lib/seed-plan'
import { BUNDLED_SPLITS } from '@/lib/splits'
import type { Workout, WorkoutEntry } from '@/lib/types'
import { activityWindow, muscleActivity, regions } from './muscle-activity'
import { musclePlan, plannedActivity } from './muscle-plan'

function entry(changes: Partial<WorkoutEntry> = {}): WorkoutEntry {
  return {
    exerciseId: 'press',
    name: 'Barbell Bench Press',
    loadType: 'weight',
    muscle: 'chest',
    repMin: 6,
    repMax: 10,
    sets: [
      { done: true, reps: 8, weight: 40 },
      { done: true, reps: 0 },
      { done: false, reps: 8 },
    ],
    ...changes,
  }
}
function workout(date: string, entries = [entry()], id = date): Workout {
  const at = new Date(`${date}T19:00:00`).toISOString()
  return {
    id,
    dayId: 'push-a',
    dayType: 'push',
    dayName: 'Push A',
    status: 'done',
    startedAt: at,
    finishedAt: at,
    entries,
  }
}

describe('muscle activity', () => {
  it('counts local dates inclusively over rolling and calendar windows', () => {
    expect(activityWindow('2026-01-05', '7').start).toBe('2025-12-30')
    expect(activityWindow('2026-01-05', '30').start).toBe('2025-12-07')
    expect(activityWindow('2026-01-05', '90').start).toBe('2025-10-08')
    expect(activityWindow('2026-01-05', 'plan').start).toBe('2026-01-05')
  })
  it('keeps working sets and estimated indirect sets separate without multiplying totals', () => {
    const logs = [
      workout('2026-01-04'),
      workout('2026-01-05'),
      workout('2026-01-06'),
      { ...workout('2026-01-03'), status: 'in_progress' as const },
    ]
    const a = muscleActivity(logs, '2026-01-05', '7', 'chest')
    expect(a.total).toBe(2)
    expect(a.sessionCount).toBe(2)
    expect(a.rows.reduce((n, r) => n + r.done, 0)).toBe(2)
    expect(a.lifts).toMatchObject([{ done: 2, indirect: 0 }])
    expect(a.weeks.map((w) => w.done)).toEqual([1, 1])
    expect(a.selected?.last && dayKey(a.selected.last)).toBe('2026-01-05')
    expect(a.sessions.map((s) => s.id)).toEqual(['2026-01-05', '2026-01-04'])
    const b = muscleActivity(logs, '2026-01-05', '7', 'triceps')
    expect(b.selected).toMatchObject({ done: 0, indirect: 1 })
    expect(b.selected?.last).toBeUndefined()
    expect(b.selected?.lastIndirect && dayKey(b.selected.lastIndirect)).toBe('2026-01-05')
    expect(b.weeks.map((w) => w.indirect)).toEqual([0.5, 0.5])
    expect(b.days.size).toBe(0)
    expect([...b.indirectDays]).toEqual(['2026-01-04', '2026-01-05'])
  })
  it('uses the first catalogue muscle in every period including the weekly plan', () => {
    const logs = [
      workout('2026-01-03', [entry({ name: 'Glute Bridge', loadType: 'bodyweight', muscle: 'hamstrings' })]),
    ]
    expect(muscleActivity(logs, '2026-01-03', '7', 'glutes').selected?.done).toBe(1)
    expect(muscleActivity(logs, '2026-01-03', '7', 'hamstrings').selected?.indirect).toBe(0.5)
    expect(muscleActivity(logs, '2026-01-03', 'plan', 'glutes').selected?.done).toBe(1)
  })
  it('retains older last dates outside the period and does not count future data or empty sessions', () => {
    const old = workout('2023-09-22')
    const logs = [old, workout('2026-01-05', []), workout('2026-01-06')]
    const a = muscleActivity(logs, '2026-01-05', '90', 'chest')
    expect(a.selected?.last).toBe(old.finishedAt)
    expect(a.sessionCount).toBe(0)
    expect(a.weeks).toHaveLength(8)
    expect(a.lifts).toEqual([])
    expect(a.days.size).toBe(0)
    expect(muscleActivity([], '2026-01-05', '90', 'chest').weeks).toHaveLength(0)
  })
  it('groups aliases across sessions and separates custom logging modes on the same date', () => {
    const date = '2026-01-05'
    const logs = [
      workout(date, [entry({ name: 'Custom lift' })], 'a'),
      workout(
        date,
        [
          entry({ name: 'Custom Lift', exerciseId: 'alias' }),
          entry({ name: 'Custom lift', loadType: 'time', sets: [{ done: true, seconds: 30 }] }),
        ],
        'b',
      ),
    ]
    const a = muscleActivity(logs, date, '7', 'chest')
    expect(a.lifts.map((l) => l.done)).toEqual([2, 1])
    expect(a.days.size).toBe(1)
    expect(a.sessions).toHaveLength(2)
    expect(a.weeks).toHaveLength(1)
    expect(a.selected?.done).toBe(3)
  })
})

it('counts old and current deadlifts saved under hamstrings against lower back in every view', () => {
  const lift = entry({ name: 'Conventional Deadlift', muscle: 'hamstrings' })
  const logs = [workout('2026-01-01', [lift]), workout('2026-01-12', [lift])]
  for (const range of ['7', '30', '90', 'plan'] as const) {
    const count = range === '7' || range === 'plan' ? 1 : 2
    const activity = muscleActivity(logs, '2026-01-12', range, 'lower back')
    expect(activity.selected).toMatchObject({ done: count, last: logs[1].finishedAt })
    expect(activity.lifts).toMatchObject([{ name: lift.name, done: count }])
    expect(activity.sessions).toHaveLength(count)
    expect(activity.weeks.map((w) => w.done)).toEqual([1, 0, 1])
    expect(activity.rows.find((r) => r.muscle === 'hamstrings')).toMatchObject({ done: 0, indirect: count / 2 })
  }
  const coverage = musclePlan(SEED_DAYS, 'lower back')
  expect(coverage.current.find((r) => r.exercise.name === lift.name)?.direct).toBe(true)
  expect(coverage.library.direct.some((e) => e.name === lift.name)).toBe(true)
  expect(plannedActivity(SEED_DAYS, 'over1')['lower back']).toBeGreaterThan(0)
  expect(regions({ ...lift, loadType: 'time' })).toEqual({ primary: 'hamstrings', secondary: new Set() })
})

it('keeps every library target consistent in search, plan, and logged history', () => {
  const aliases = new Map([
    ['middle back', 'back'],
    ['quadriceps', 'quads'],
    ['abdominals', 'abs'],
  ])
  const date = '2026-01-12'
  const logs = LIBRARY.map((e) =>
    workout(
      date,
      [entry({ name: e.name, loadType: e.loadType, muscle: e.muscle, sets: [{ done: true, reps: 8, seconds: 30 }] })],
      e.id,
    ),
  )
  for (const muscle of ACTIVITY_MUSCLES) {
    const direct: string[] = []
    const indirect: string[] = []
    for (const e of LIBRARY) {
      const tags = e.muscles.map((t) => aliases.get(t) ?? t)
      if (tags[0] === muscle) direct.push(e.name)
      else if (tags.includes(muscle)) indirect.push(e.name)
    }
    const coverage = musclePlan([{ id: 'all', name: 'All', type: 'push', exercises: LIBRARY }], muscle)
    const activity = muscleActivity(logs, date, '7', muscle)
    expect(activity.total).toBe(LIBRARY.length)
    expect(activity.selected).toMatchObject({ done: direct.length, indirect: indirect.length / 2 })
    for (const key of ['direct', 'indirect'] as const) {
      const expected = key === 'direct' ? direct : indirect
      expect(coverage.library[key].map((e) => e.name)).toEqual(expected)
      expect(coverage.current.filter((r) => r.direct === (key === 'direct')).map((r) => r.exercise.name)).toEqual(
        expected,
      )
      expect(
        activity.lifts
          .filter((l) => (key === 'direct' ? l.done : l.indirect))
          .map((l) => l.name)
          .sort(),
      ).toEqual([...expected].sort())
    }
  }
})

it('checks every starter and bundled exercise against its catalogue movement or weighted variant', () => {
  for (const day of [...SEED_DAYS, ...BUNDLED_SPLITS.flatMap((split) => split.days)]) {
    for (const e of day.exercises) {
      const library = findLibraryByName(LIBRARY, e.name)
      if (library) {
        expect(e.loadType).toBe(library.loadType)
        expect(regions(e)).toEqual(regions(library))
      } else {
        expect(['Weighted Push-ups', 'Weighted Dips']).toContain(e.name)
        expect(regions(e)).toEqual({ primary: 'chest', secondary: new Set(['shoulders', 'triceps']) })
      }
    }
  }
})
