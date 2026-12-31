import { expect, it } from '@jest/globals'
import { ACTIVITY_MUSCLES } from '@/lib/body-figures'
import { LIBRARY } from '@/lib/library-data'
import { MAX_EXERCISES_PER_DAY, type PlanDay } from '@/lib/types'
import { dayAvailability, musclePlan } from './muscle-plan'

function lift(name: string) {
  const match = LIBRARY.find((item) => item.name === name)
  if (!match) throw new Error(name)
  return match
}

const bench = lift('Barbell Bench Press')
const bridge = lift('Glute Bridge')
const day: PlanDay = { id: 'push', name: 'Push', type: 'push', exercises: [bench] }

it('distinguishes planned direct and indirect exercises independently of logged sessions', () => {
  const chest = musclePlan([day], 'chest')
  expect(chest.direct).toBe(1)
  expect(chest.library.direct).toContain(bench)
  const triceps = musclePlan([day], 'triceps')
  expect(triceps.direct).toBe(0)
  expect(triceps.indirect).toBe(1)
  expect(triceps.library.indirect).toContain(bench)
  expect(triceps.current[0].day.name).toBe('Push')
})

it('matches detailed anatomy and retains the assigned group for a custom exercise', () => {
  const exercises = [bridge, { ...bridge, name: 'My curl' }]
  expect(musclePlan([{ ...day, exercises }], 'glutes').direct).toBe(1)
  const hamstrings = musclePlan([{ ...day, exercises }], 'hamstrings')
  expect(hamstrings.direct).toBe(1)
  expect(hamstrings.indirect).toBe(1)
  for (const muscle of ACTIVITY_MUSCLES) {
    const { direct, indirect } = musclePlan([], muscle).library
    expect(direct.length + indirect.length).toBeGreaterThan(0)
    expect(direct.some((e) => indirect.includes(e))).toBe(false)
  }
})

it('excludes duplicate and full days without changing the plan', () => {
  expect(dayAvailability(day, bench)).toBe('Already on this day')
  expect(dayAvailability(day, bridge)).toBeNull()
  expect(dayAvailability({ ...day, exercises: Array(MAX_EXERCISES_PER_DAY).fill(bench) }, bridge)).toBe('Day full')
  expect(day.exercises).toEqual([bench])
})
