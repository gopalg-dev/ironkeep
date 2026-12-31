import { afterEach, beforeEach, expect, it } from '@jest/globals'
import { exportBackup, restoreBackup } from '@/db/backup'
import { setDbForTests } from '@/db/handle'
import * as repo from '@/db/repo'
import { openTestDb } from '@/db/test-db'
import { changeUnits } from '@/db/units'
import type { Workout } from '@/lib/types'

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

const AT = '2026-10-01T08:00:00.000Z'
const session: Workout = {
  id: 'w1',
  dayId: 'pull-a',
  dayName: 'Pull A',
  dayType: 'pull',
  startedAt: AT,
  finishedAt: AT,
  status: 'done',
  entries: [
    {
      exerciseId: 'row',
      name: 'Barbell Row',
      muscle: 'back',
      loadType: 'weight',
      bar: 20,
      repMin: 5,
      repMax: 8,
      sets: [{ weight: 100, reps: 5, done: true }, { weight: 62.5, reps: 5, done: true }, { done: false }],
    },
  ],
}
const logs = (count = 1) => ({
  workouts: Array.from({ length: count }, (_, i) => ({ ...session, id: `w${i}` })),
  bodyweights: [{ id: 'b1', date: AT, day: '2026-10-01', weight: 72.5 }],
  measurements: [{ id: 'm1', date: AT, day: '2026-10-01', waist: 80 }],
})
const now = new Date(AT)

it('converts everything logged and the gym, and comes back the same', async () => {
  await repo.saveSettings({ units: 'kg', setupDone: true, plate: 1.25, bar: 20, bodyweight: 72.5 })
  await repo.applySplit('ppl6')
  const lift = (await repo.getPlan()).days[0].exercises[0]
  await repo.updateExercise((await repo.getPlan()).days[0].id, lift.id, { bar: 15 })
  await repo.importLogs(logs(200))
  const before = await exportBackup(now)

  await changeUnits('lb')
  const after = await exportBackup(now)
  expect(after.settings).toMatchObject({ units: 'lb', plate: 2.5, bar: 45, bodyweight: 159.84 })
  expect(after.workouts).toHaveLength(200)
  for (const w of after.workouts) {
    expect(w.entries[0].sets.map((s) => s.weight)).toEqual([220.46, 137.79, undefined])
    expect(w.entries[0].bar).toBe(45)
  }
  expect(after.bodyweights[0].weight).toBe(159.84)
  expect(after.measurements[0]).toMatchObject({ waist: 31.496 })
  expect(after.plans[0].days[0].exercises[0].bar).toBe(35)
  await changeUnits('lb')
  expect(await exportBackup(now)).toEqual(after)

  await changeUnits('kg')
  expect(await exportBackup(now)).toEqual(before)
})

it('converts once when it is picked twice at the same moment', async () => {
  await repo.importLogs(logs())
  await Promise.all([changeUnits('lb'), changeUnits('lb')])
  expect((await exportBackup(now)).bodyweights[0].weight).toBe(159.84)
})

it('takes what a phone holds along when a backup sets its unit before setup', async () => {
  await repo.saveSettings({ units: 'lb', setupDone: true })
  await repo.applySplit('ppl6')
  const plansOnly = await exportBackup(now)
  await repo.startFresh()
  await repo.importLogs(logs())
  await restoreBackup(plansOnly, ['plans'])
  const after = await exportBackup(now)
  expect(after.settings.units).toBe('lb')
  expect(after.bodyweights[0].weight).toBe(159.84)
})
