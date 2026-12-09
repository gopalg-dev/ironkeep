import type { Workout } from '../types'
import { dayKey, finished } from './stats'

/**
 * Each local day's finished sessions by name, oldest first (the order of a calendar day's colours), for what a
 * calendar day says to a screen reader. Not in the web app, whose calendars are read by their dates alone.
 */
export function sessionNamesByDay(workouts: Workout[]): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const w of finished(workouts)) {
    const key = dayKey(w.finishedAt)
    out.set(key, [...(out.get(key) ?? []), w.dayName])
  }
  return out
}
