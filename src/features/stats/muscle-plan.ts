import type { ActivityMuscle } from '@/lib/body-figures'
import type { LibraryExercise } from '@/lib/library'
import { LIBRARY } from '@/lib/library-data'
import { liftIdentity } from '@/lib/logic/lift-identity'
import { plannedSetsFor } from '@/lib/logic/stats'
import { MAX_EXERCISES_PER_DAY, type PlanDay, type TrainingAge } from '@/lib/types'
import { regions } from './muscle-activity'

export function plannedActivity(days: PlanDay[], age: TrainingAge) {
  const sets: Partial<Record<ActivityMuscle, number>> = {}
  for (const day of days) {
    for (const exercise of day.exercises) {
      const { primary } = regions(exercise)
      sets[primary] = (sets[primary] ?? 0) + plannedSetsFor(exercise.sets, age)
    }
  }
  return sets
}

export function musclePlan(days: PlanDay[], muscle: ActivityMuscle) {
  const current = days.flatMap((day) =>
    day.exercises.flatMap((exercise) => {
      const { primary, secondary } = regions(exercise)
      if (primary !== muscle && !secondary.has(muscle)) return []
      return [{ day, exercise, direct: primary === muscle }]
    }),
  )
  const direct = current.filter((row) => row.direct).length
  const library: { direct: LibraryExercise[]; indirect: LibraryExercise[] } = { direct: [], indirect: [] }
  for (const exercise of LIBRARY) {
    const { primary, secondary } = regions(exercise)
    if (primary === muscle) library.direct.push(exercise)
    else if (secondary.has(muscle)) library.indirect.push(exercise)
  }
  return { current, direct, indirect: current.length - direct, library }
}

export function dayAvailability(day: PlanDay, exercise: LibraryExercise) {
  if (day.exercises.some((e) => liftIdentity(e) === liftIdentity(exercise))) return 'Already on this day'
  if (day.exercises.length >= MAX_EXERCISES_PER_DAY) return 'Day full'
  return null
}
