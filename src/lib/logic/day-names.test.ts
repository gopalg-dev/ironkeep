import { describe, expect, it } from '@jest/globals'

import type { Workout } from '../types'
import { sessionNamesByDay } from './day-names'

const session = (id: string, dayName: string, hour: number, status: Workout['status'] = 'done'): Workout => ({
  id,
  dayId: id,
  dayName,
  dayType: 'pull',
  startedAt: new Date(2026, 9, 23, hour, 0).toISOString(),
  finishedAt: new Date(2026, 9, 23, hour, 45).toISOString(),
  status,
  entries: [],
})

describe('session names by day', () => {
  it('names each day by its finished sessions, oldest first', () => {
    const names = sessionNamesByDay([session('b', 'Legs A', 18), session('a', 'Pull A', 6)])
    expect(names.get('2026-10-23')).toEqual(['Pull A', 'Legs A'])
  })

  it('leaves out a session still in progress and days without one', () => {
    const names = sessionNamesByDay([session('a', 'Push A', 7, 'in_progress')])
    expect(names.get('2026-10-23')).toBeUndefined()
    expect(names.size).toBe(0)
  })
})
