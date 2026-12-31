import { describe, expect, it } from '@jest/globals'
import { dateNear } from '@/lib/format'
import { bestText, liftBests } from '@/lib/logic/bests'
import { liftStart, type PastEntry } from '@/lib/logic/facts'
import type { LiftBest, LoadType, LoggedSet, WorkoutEntry } from '@/lib/types'

const on = (month: number, day: number) => new Date(2026, month - 1, day, 12).toISOString()

function past(at: string, sets: LoggedSet[], loadType: LoadType = 'weight'): PastEntry {
  const entry: WorkoutEntry = {
    exerciseId: 'x',
    name: 'x',
    muscle: 'shoulders',
    loadType,
    repMin: 12,
    repMax: 15,
    sets,
  }
  return { at, entry }
}

const lifted = (at: string, weight: number, reps: number[]) =>
  past(
    at,
    reps.map((r) => ({ weight, reps: r, done: true })),
  )
const bodyweight = (at: string, reps: number[]) =>
  past(
    at,
    reps.map((r) => ({ reps: r, done: true })),
    'bodyweight',
  )
const held = (at: string, seconds: number[]) =>
  past(
    at,
    seconds.map((s) => ({ seconds: s, done: true })),
    'time',
  )

const lines = (bests: LiftBest[], loadType: LoadType = 'weight') =>
  bests.map((b) => {
    const { label, value } = bestText(b, loadType, 'kg')
    return `${label}: ${value} · ${dateNear(b.at, new Date(2026, 11, 31))}`
  })

/** Lateral Raise as logged, newest first. */
const raises = [
  lifted(on(12, 30), 7.5, [13, 13]),
  lifted(on(12, 25), 7.5, [13, 11, 10]),
  lifted(on(12, 22), 7.5, [13]),
  lifted(on(12, 18), 7.5, [15, 13, 12]),
  lifted(on(12, 15), 7.5, [15]),
  lifted(on(12, 11), 7.5, [10, 10, 10]),
  lifted(on(12, 8), 10, [12, 12, 12]),
  lifted(on(12, 4), 7.5, [20, 20, 20]),
  lifted(on(12, 1), 7.5, [20, 20, 19]),
]

describe('liftBests, weight lifts', () => {
  it('keeps the better sessions behind a light one in view, older than the last six included', () => {
    expect(lines(liftBests('weight', 3, raises))).toEqual([
      'Best at 7.5 kg: 20, 20, 20 · Dec 4',
      'Heaviest: 10 kg × 12, 12, 12 · Dec 8',
    ])
  })

  it('comes with the start of the lift, beside an unchanged hint and prefill', () => {
    const shape = { repMin: 12, repMax: 15, loadType: 'weight', muscle: 'shoulders' } as const
    const start = liftStart(shape, 3, raises, 'kg')
    expect(start.bests).toEqual(liftBests('weight', 3, raises))
    expect(start.hint).toBe('Last time 7.5 kg × 13, 13. Same weight for 6+ sessions.')
    expect(start.prefill).toEqual(Array.from({ length: 3 }, () => ({ weight: 7.5, reps: 13 })))
  })

  it('gives a tie to the newest session', () => {
    const history = [
      lifted(on(12, 9), 50, [8, 8]),
      lifted(on(12, 6), 50, [9, 10, 11]),
      lifted(on(12, 3), 50, [10, 10, 10]),
      lifted(on(12, 2), 60, [5, 5]),
      lifted(on(12, 1), 60, [6, 4]),
    ]
    expect(lines(liftBests('weight', 3, history))).toEqual([
      'Best at 50 kg: 9, 10, 11 · Dec 6',
      'Heaviest: 60 kg × 5, 5 · Dec 2',
    ])
  })

  it('says nothing when last time is the best or as good, or there is no history', () => {
    expect(liftBests('weight', 3, [])).toEqual([])
    expect(liftBests('weight', 3, [raises[7]])).toEqual([])
    expect(liftBests('weight', 3, [lifted(on(12, 9), 50, [8, 8, 8]), lifted(on(12, 1), 50, [8, 8, 8])])).toEqual([])
    expect(liftBests('weight', 3, [lifted(on(12, 9), 50, [8, 8, 8]), lifted(on(12, 1), 45, [15, 15, 15])])).toEqual([])
  })

  it('reads only the sets at the weight when a session mixed weights', () => {
    const mixed = (at: string, sets: [number, number][]) =>
      past(
        at,
        sets.map(([weight, reps]) => ({ weight, reps, done: true })),
      )
    const history = [
      mixed(on(12, 9), [
        [40, 20],
        [50, 6],
      ]),
      mixed(on(12, 5), [
        [40, 15],
        [50, 8],
        [60, 4],
        [50, 7],
      ]),
    ]
    expect(lines(liftBests('weight', 3, history))).toEqual([
      'Best at 50 kg: 8, 7 · Dec 5',
      'Heaviest: 60 kg × 4 · Dec 5',
    ])
  })

  it('scores the strongest planned number of sets, so more sets are not better by themselves', () => {
    const last = lifted(on(12, 9), 50, [10, 10])
    expect(liftBests('weight', 2, [last, lifted(on(12, 1), 50, [9, 9, 9, 9])])).toEqual([])
    // Fewer sets than planned count for what they are.
    expect(lines(liftBests('weight', 3, [last, lifted(on(12, 1), 50, [21])]))).toEqual(['Best at 50 kg: 21 · Dec 1'])
  })

  it('ignores sets that were not done', () => {
    const undone = (weight: number) =>
      past(on(12, 5), [
        { weight, reps: 30, done: false },
        { weight: 50, reps: 5, done: true },
      ])
    const last = lifted(on(12, 9), 50, [8])
    expect(liftBests('weight', 3, [last, undone(50), undone(90)])).toEqual([])
    // A newest session with nothing done is not last time.
    const blank = past(on(12, 10), [{ weight: 50, reps: 8, done: false }])
    expect(liftBests('weight', 3, [blank, last])).toEqual([])
    // Nor is a set of no reps a heaviest one.
    expect(liftBests('weight', 3, [last, lifted(on(12, 1), 90, [0])])).toEqual([])
  })
})

describe('liftBests, bodyweight and timed work', () => {
  it('shows the one best session', () => {
    const reps = [bodyweight(on(12, 9), [8, 8]), bodyweight(on(12, 5), [12, 12, 12]), bodyweight(on(12, 1), [12])]
    expect(lines(liftBests('bodyweight', 3, reps), 'bodyweight')).toEqual(['Best: 12, 12, 12 · Dec 5'])
    const holds = [held(on(12, 9), [40, 30]), held(on(12, 5), [60, 45])]
    expect(lines(liftBests('time', 2, holds), 'time')).toEqual(['Best: 60, 45 s · Dec 5'])
    expect(liftBests('bodyweight', 3, reps.slice(1))).toEqual([])
  })
})

describe('dateNear', () => {
  it('names the year only when it is another one', () => {
    expect(dateNear(new Date(2025, 11, 4, 12).toISOString(), new Date(2026, 0, 2))).toBe('Dec 4, 2025')
  })
})
