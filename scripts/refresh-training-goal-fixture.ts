import { unzipBackup, zipBackup } from '../src/lib/backup-zip'

// Only the bundled synthetic Maestro fixture is rewritten; no app database is accessed.
const file = new URL('../.maestro/fixtures/training-goal.zip', import.meta.url)
const fixture = unzipBackup(await Bun.file(file).bytes())
if (!fixture) throw new Error('The fixture is not a backup')
const now = new Date(Date.now() - 5 * 60_000)
const offset = now.getTime() - new Date(fixture.exportedAt).getTime()
const shift = (at: string) => new Date(new Date(at).getTime() + offset).toISOString()
const updated = {
  ...fixture,
  exportedAt: now.toISOString(),
  plans: fixture.plans.map((plan) => ({ ...plan, updatedAt: shift(plan.updatedAt) })),
  workouts: fixture.workouts.map((workout) => ({
    ...workout,
    startedAt: shift(workout.startedAt),
    ...(workout.finishedAt ? { finishedAt: shift(workout.finishedAt) } : {}),
  })),
}
await Bun.write(file, zipBackup(updated))
console.log('Refreshed the synthetic training-goal fixture dates.')
