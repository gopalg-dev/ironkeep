import { parseBackup } from '../src/lib/backup'

// Only the bundled synthetic Maestro fixture is rewritten; no app database is accessed.
const file = new URL('../.maestro/fixtures/training-goal.json', import.meta.url)
const fixture = parseBackup(await Bun.file(file).text())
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
const text = `${JSON.stringify(updated, null, 2)}\n`
parseBackup(text)
await Bun.write(file, text)
console.log('Refreshed the synthetic training-goal fixture dates.')
