import { afterEach, beforeEach, describe, expect, it } from '@jest/globals'
import { exportBackup, restoreBackup } from '@/db/backup'
import { setDbForTests } from '@/db/handle'
import * as repo from '@/db/repo'
import { openTestDb } from '@/db/test-db'

let closeDb: () => void = () => {}
beforeEach(() => {
  const { db, close } = openTestDb()
  setDbForTests(db)
  closeDb = close
})
afterEach(() => {
  setDbForTests(undefined)
  closeDb()
})

describe('training intent persistence', () => {
  it('rejects a stale extra-set offer after switching to maintenance', async () => {
    for (let i = 0; i < 2; i++) {
      const workout = await repo.startWorkout('legs-a')
      await repo.saveEntrySets(
        workout.id,
        'leg-press',
        Array.from({ length: 3 }, () => ({ weight: 100, reps: 12, done: true })),
      )
      await repo.finishWorkout(workout.id, { effort: 2 })
    }
    const active = await repo.startWorkout('legs-a')
    expect(active.entries.find((e) => e.exerciseId === 'leg-press')?.rampOffer).toBe(true)
    await repo.updateExercise('legs-a', 'leg-press', { intent: 'maintain' })
    await expect(repo.acceptRamp(active.id, 'leg-press')).rejects.toThrow('Maintain')
    const synced = await repo.syncSession()
    const entry = synced.workout.entries.find((e) => e.exerciseId === 'leg-press')
    expect(entry?.rampOffer).toBeUndefined()
    expect(entry?.sets).toHaveLength(3)
    await repo.updateExercise('legs-a', 'leg-press', { intent: 'progress' })
    expect((await repo.syncSession()).workout.entries.find((e) => e.exerciseId === 'leg-press')?.rampOffer).toBe(true)
  })
  it('persists intent across matching lifts and syncs it without changing logged sets or ranges', async () => {
    await repo.addExercise('legs-b', {
      name: 'Leg Press',
      muscle: 'quads',
      loadType: 'weight',
      sets: 3,
      repMin: 8,
      repMax: 12,
    })
    const original = await repo.getPlan()
    const active = await repo.startWorkout('legs-a')
    const logged = [{ weight: 100, reps: 12, done: true }, { done: false }, { done: false }]
    await repo.saveEntrySets(active.id, 'leg-press', logged)
    await repo.updateExercise('legs-b', 'leg-press', { intent: 'maintain' })
    const saved = await repo.getPlan()
    const presses = saved.days.flatMap((d) => d.exercises).filter((e) => e.id === 'leg-press')
    expect(presses.length).toBeGreaterThan(1)
    expect(presses.every((e) => e.intent === 'maintain')).toBe(true)
    const synced = await repo.syncSession()
    expect(synced.workout.entries.find((e) => e.exerciseId === 'leg-press')).toMatchObject({
      intent: 'maintain',
      sets: logged,
    })
    expect(saved.days.map((d) => d.exercises.map((e) => [e.repMin, e.repMax, e.sets]))).toEqual(
      original.days.map((d) => d.exercises.map((e) => [e.repMin, e.repMax, e.sets])),
    )
    await repo.updateExercise('legs-a', 'leg-press', { intent: 'progress' })
    const again = await repo.syncSession()
    expect(again.workout.entries.find((e) => e.exerciseId === 'leg-press')).toMatchObject({
      intent: 'progress',
      sets: logged,
    })
    expect(
      (await repo.getPlan()).days
        .flatMap((d) => d.exercises)
        .filter((e) => e.id === 'leg-press')
        .every((e) => e.intent === 'progress'),
    ).toBe(true)
  })

  it('round trips intent through SQLite backup and restore without losing active sets', async () => {
    await repo.saveSettings({ setupDone: true })
    await repo.updateExercise('push-a', 'barbell-bench-press', { intent: 'maintain' })
    const workout = await repo.startWorkout('push-a')
    await repo.saveEntrySets(workout.id, 'barbell-bench-press', [{ weight: 60, reps: 8, done: true }])
    const backup = await exportBackup()
    await repo.startFresh()
    await restoreBackup(backup)
    expect(await exportBackup(new Date(backup.exportedAt))).toEqual(backup)
    const active = await repo.getActiveWorkout()
    expect(active?.entries.find((e) => e.exerciseId === 'barbell-bench-press')).toMatchObject({
      intent: 'maintain',
      sets: [{ weight: 60, reps: 8, done: true }],
    })
  })
})
