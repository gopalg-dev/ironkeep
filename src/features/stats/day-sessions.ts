import { shortDate, timeOfDay } from '@/lib/format'
import { activeMinutes } from '@/lib/logic/session-time'
import { addDays, dayKey, effectiveSets, type FinishedWorkout, finished, noon } from '@/lib/logic/stats'
import type { Workout } from '@/lib/types'

/** The calendar groups by the local finish date; keep every session, including repeated plan days. */
export function sessionsOnDay(workouts: Workout[], date: string): FinishedWorkout[] {
  return finished(workouts)
    .filter((w) => dayKey(w.finishedAt) === date)
    .reverse()
}

/** The sessions of the week that starts on this Monday, in the order they were done. */
export function sessionsOfWeek(workouts: Workout[], monday: string): FinishedWorkout[] {
  const end = dayKey(addDays(new Date(noon(monday)), 7))
  return finished(workouts).filter((w) => dayKey(w.finishedAt) >= monday && dayKey(w.finishedAt) < end)
}

/** "18 sets · 70 min": the size of a session, its minutes left out when they say nothing. */
function sizeOf(workout: FinishedWorkout): string[] {
  const sets = workout.entries.reduce((count, entry) => count + effectiveSets(entry).length, 0)
  const minutes = activeMinutes(workout, new Date(workout.finishedAt))
  return [`${sets} ${sets === 1 ? 'set' : 'sets'}`, ...(minutes > 0 && minutes < 300 ? [`${minutes} min`] : [])]
}

/** Distinguishes two workouts with the same name without repeating the date in the dialog title. */
export const sessionChoiceLine = (workout: FinishedWorkout): string =>
  [timeOfDay(workout.startedAt), ...sizeOf(workout)].join(' · ')

/** A session in its week's list: the day it was done and its size. */
export const sessionWeekLine = (workout: FinishedWorkout): string =>
  [shortDate(workout.finishedAt), ...sizeOf(workout)].join(' · ')
