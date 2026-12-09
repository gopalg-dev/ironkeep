import { describe, expect, it } from '@jest/globals'

import type { Exercise, Plan, Workout } from '@/lib/types'
import { liftFacts } from './lift-facts'

const now = new Date('2026-10-31T18:00:00Z')

function line(name: string, extra: Partial<Exercise> = {}): Exercise {
  return { id: name, name, sets: 3, repMin: 8, repMax: 12, muscle: 'back', loadType: 'weight', ...extra }
}

function plan(...exercises: Exercise[][]): Plan {
  return {
    days: exercises.map((list, i) => ({ id: `d${i}`, name: `Day ${i}`, type: 'pull', exercises: list })),
    updatedAt: now.toISOString(),
  }
}

function session(days: number, name: string, reps: number[], weight = 60): Workout {
  const date = new Date(now.getTime() - days * 86400000).toISOString()
  return {
    id: `${days}-${name}`,
    dayId: 'd0',
    dayName: 'Day 0',
    dayType: 'pull',
    startedAt: date,
    finishedAt: date,
    status: 'done',
    entries: [
      {
        exerciseId: name,
        name,
        muscle: 'back',
        loadType: 'weight',
        repMin: 8,
        repMax: 12,
        sets: [...reps.map((r) => ({ weight, reps: r, done: true })), { done: false }],
      },
    ],
  }
}

describe('liftFacts', () => {
  it('has nothing to say about a lift never planned or logged', () => {
    expect(liftFacts('Barbell Row', plan([]), [], 'kg', now)).toEqual({ notes: [], alternates: [], records: [] })
  })

  it('gathers the notes and alternates from every plan day the lift is on, once each', () => {
    const p = plan(
      [line('Barbell Row', { note: 'Strap up', alternates: ['Dumbbell Row', 'Pendlay Row'] })],
      [line('barbell  row', { note: ' Strap up ', alternates: ['Dumbbell Row', 'T-Bar Row', 'Barbell Row'] })],
      [line('Pull-ups', { note: 'Not this one' })],
    )
    const facts = liftFacts('Barbell Row', p, [], 'kg', now)
    expect(facts.notes).toEqual(['Strap up'])
    expect(facts.alternates).toEqual(['Dumbbell Row', 'Pendlay Row', 'T-Bar Row'])
  })

  it('reads the newest session with sets done as last time, whatever the plan says', () => {
    const workouts = [session(2, 'Barbell Row', [10, 9, 8]), session(9, 'Barbell Row', [8, 8, 8], 55)]
    const [record] = liftFacts('Barbell Row', plan([]), workouts, 'kg', now).records
    expect(record?.last).toBe('Last time 60 kg × 10, 9, 8.')
    expect(record?.lift.weeks.length).toBeGreaterThan(0)
  })

  it('skips a session where the lift was on the day but nothing was done', () => {
    const workouts = [session(1, 'Barbell Row', []), session(5, 'Barbell Row', [12, 11])]
    expect(liftFacts('Barbell Row', plan([]), workouts, 'kg', now).records[0]?.last).toBe('Last time 60 kg × 12, 11.')
  })

  it("keeps other lifts' sessions out", () => {
    expect(liftFacts('Barbell Row', plan([]), [session(1, 'Pull-ups', [8])], 'kg', now).records).toEqual([])
  })
})
