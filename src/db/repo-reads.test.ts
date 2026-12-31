import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { must } from '@/lib/must'
import type { LoggedSet, Workout, WorkoutEntry } from '@/lib/types'
import { setDbForTests } from './handle'
import * as repo from './repo'
import { openTestDb } from './test-db'

// What each screen asks the database for: how many reads, and that nothing a screen shows is left behind by one.

let database: ReturnType<typeof openTestDb>

/** A Thursday in the middle of a month: no report to announce. */
const QUIET = new Date(2026, 5, 18, 12)
/** The Monday before it: last week's report is on Today. */
const REPORT_DAY = new Date(2026, 5, 15, 12)
const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * 86_400_000).toISOString()

const reads = (table: string) => database.sent.filter((s) => s.sql.startsWith('select') && s.sql.includes(`"${table}"`))
const inserts = () => database.sent.filter((s) => s.sql.startsWith('insert')).length
const clear = () => database.sent.splice(0)

const lift = (exerciseId: string, sets: LoggedSet[], more: Partial<WorkoutEntry> = {}): WorkoutEntry => ({
  exerciseId,
  name: exerciseId,
  muscle: 'quads',
  loadType: 'weight',
  repMin: 6,
  repMax: 10,
  sets,
  ...more,
})
const done = (weight: number, ...reps: number[]): LoggedSet[] => reps.map((r) => ({ weight, reps: r, done: true }))

let made = 0
const session = (finishedAt: string, entries: WorkoutEntry[], more: Partial<Workout> = {}): Workout => ({
  id: `s${++made}`,
  dayId: 'legs-a',
  dayName: 'Legs A',
  dayType: 'legs',
  startedAt: finishedAt,
  finishedAt,
  status: 'done',
  entries,
  ...more,
})
const log = (workouts: Workout[]) => repo.importLogs({ workouts, bodyweights: [], measurements: [] })

beforeEach(async () => {
  jest.useFakeTimers({ now: QUIET, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout'] })
  database = openTestDb()
  setDbForTests(database.db)
  await repo.getPlan()
  clear()
})
afterEach(() => {
  jest.useRealTimers()
  setDbForTests(undefined)
  database.close()
})

describe('how much a screen reads', () => {
  it('reads the settings and the plan once for every screen', async () => {
    for (const screen of [repo.getTodayData, repo.getPickDayData, repo.getStatsData, repo.getYearData]) {
      clear()
      await screen()
      expect([reads('settings').length, reads('plans').length]).toEqual([1, 1])
    }
  })

  it('reads the history of a day once, and only the sessions that hold its lifts', async () => {
    await log([
      session(daysBefore(QUIET, 200), [lift('barbell-squat', done(80, 8))]),
      session(daysBefore(QUIET, 201), [lift('bench-press', done(60, 8))]),
      session(daysBefore(QUIET, 202), [lift('leg-curl', done(30, 8))]),
    ])
    clear()
    const { entries } = await repo.startWorkout('legs-a')
    expect(entries.length).toBeGreaterThan(3)
    // The lifts' whole history, and the last 90 days for the set ramp (empty here).
    expect(reads('workouts').map((r) => r.rows)).toEqual([2, 0])
    // A session from before the hints followed every day is brought up with one read as well.
    database.execute("UPDATE workouts SET history_revision = 0 WHERE status = 'in_progress'")
    clear()
    await repo.getActiveWorkout()
    expect(reads('workouts').map((r) => r.rows)).toEqual([1, 2])
  })

  it('leaves the sessions before the year alone on Today, but for the days a report is announced', async () => {
    await log([session(daysBefore(QUIET, 500), [lift('barbell-squat', done(80, 8))])])
    clear()
    await repo.getTodayData()
    // The session in progress, the last finished one, the year.
    expect(reads('workouts')).toHaveLength(3)
    jest.setSystemTime(REPORT_DAY)
    clear()
    await repo.getTodayData()
    expect(reads('workouts')).toHaveLength(4)
  })

  it('writes an import in batches, every row with its own values', async () => {
    const workouts = Array.from({ length: 170 }, (_, i) =>
      session(daysBefore(QUIET, i + 1), [lift('barbell-squat', done(i + 1, 5))], i % 2 ? { note: `n${i}` } : {}),
    )
    const day = (i: number) => daysBefore(QUIET, i + 1).slice(0, 10)
    const bodyweights = workouts.map((w, i) => ({ id: `b${i}`, date: w.startedAt, day: day(i), weight: 60 + i / 10 }))
    const measurements = [
      { id: 'm1', date: daysBefore(QUIET, 1), day: day(0), arm: 35 },
      { id: 'm2', date: daysBefore(QUIET, 2), day: day(1), waist: 80 },
    ]
    clear()
    await repo.importLogs({ workouts, bodyweights, measurements })
    expect(inserts()).toBe(3 + 3 + 1)
    const have = await repo.getExportData()
    expect(have.workouts).toEqual(workouts)
    expect(have.bodyweights).toEqual([...bodyweights].reverse())
    expect(have.measurements).toEqual([...measurements].reverse())
    // One row that cannot be stored takes the whole import with it.
    const fresh = { ...must(workouts[0], 'a session'), id: 'fresh' }
    await expect(log([fresh, must(workouts[3], 'a session')])).rejects.toThrow()
    expect((await repo.getExportData()).workouts).toHaveLength(170)
  })
})

describe('what a trimmed read must still carry', () => {
  it('counts a best from before the year against last week in the report on Today', async () => {
    jest.setSystemTime(REPORT_DAY)
    await log([
      session(daysBefore(REPORT_DAY, 4), [lift('barbell-squat', done(100, 8))]),
      session(daysBefore(REPORT_DAY, 30), [lift('barbell-squat', done(80, 8))]),
    ])
    const card = async () => (await repo.getTodayData()).alerts.find((a) => a.kind === 'review')?.detail
    expect(await card()).toContain('1 new best')
    await log([session(daysBefore(REPORT_DAY, 700), [lift('barbell-squat', done(140, 8))])])
    expect(await card()).toContain('0 new bests')
  })

  it('never takes a lift named in the text of another for the lift itself', async () => {
    await log([
      session(daysBefore(QUIET, 3), [lift('leg-curl', done(30, 8), { name: 'barbell-squat' })]),
      session(daysBefore(QUIET, 5), [
        lift('barbell-squat', [{ reps: 40, done: true }], { loadType: 'bodyweight' }),
        lift('barbell-squat', done(80, 7)),
      ]),
    ])
    const { entries } = await repo.startWorkout('legs-a')
    const squat = entries.find((e) => e.exerciseId === 'barbell-squat')
    expect(squat?.hint).toBe('Last time 80 kg × 7.')
  })

  it("judges a finished session on its own lifts from every year, and counts the week's others", async () => {
    await repo.importLogs({
      workouts: [
        session(daysBefore(QUIET, 2), [lift('bench-press', done(50, 8))]),
        session(daysBefore(QUIET, 9), [lift('barbell-squat', done(95, 6))]),
        // 20 reps at 60 kg score under 10 at 90 kg: each session is scored at the weigh-in of its time.
        session(daysBefore(QUIET, 800), [
          lift('hanging-leg-raise', [{ reps: 20, done: true }], { loadType: 'bodyweight' }),
          lift('barbell-squat', done(140, 6)),
        ]),
      ],
      bodyweights: [
        { id: 'b1', date: daysBefore(QUIET, 900), day: '2023-12-31', weight: 60 },
        { id: 'b2', date: daysBefore(QUIET, 10), day: '2026-06-08', weight: 90 },
      ],
      measurements: [],
    })
    const { finishedAt: _end, ...active } = session(daysBefore(QUIET, 0.05), [
      lift('barbell-squat', done(100, 6)),
      lift('hanging-leg-raise', [{ reps: 10, done: true }], { loadType: 'bodyweight' }),
    ])
    await log([{ ...active, status: 'in_progress' }])
    clear()
    const { summary } = await repo.finishWorkout(active.id)
    expect(summary?.week.done).toBe(2)
    expect(summary?.lines.map(({ exerciseId, pr, change }) => ({ exerciseId, pr, change }))).toEqual([
      { exerciseId: 'barbell-squat', pr: false, change: '+5 kg' },
      { exerciseId: 'hanging-leg-raise', pr: true, change: undefined },
    ])
    // The session itself, then every earlier one, once.
    expect(reads('workouts').map((r) => r.rows)).toEqual([1, 3])
  })

  it("gives the sheet of days and a lift's page what Today and Stats would", async () => {
    await repo.logBodyweight(72)
    await log([
      session(daysBefore(QUIET, 3), [lift('barbell-squat', done(80, 8))]),
      session(daysBefore(QUIET, 500), [lift('barbell-squat', done(90, 8))]),
    ])
    await repo.skipDay('push-a')
    await repo.startWorkout('legs-a')
    const { settings, plan, active, nextDayId, recent } = await repo.getTodayData()
    expect(await repo.getPickDayData()).toEqual({ settings, plan, active, nextDayId, recent })
    expect(recent).toHaveLength(1)
    const stats = await repo.getStatsData()
    expect(await repo.getYearData()).toEqual({ settings: stats.settings, plan: stats.plan, workouts: stats.workouts })
  })

  it('counts the days of each plan without reading them', async () => {
    await repo.applySplit('ul4')
    expect((await repo.planSlots()).sort((a, b) => a.days - b.days)).toEqual([
      { split: 'ul4', days: 4 },
      { split: 'ppl6', days: 6 },
    ])
  })
})

it('shows the newest weigh-ins on Stats once there are more than it draws', async () => {
  const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i, 12)).toISOString()
  const bodyweights = Array.from({ length: 130 }, (_, i) => ({
    id: `b${i}`,
    date: day(i),
    day: day(i).slice(0, 10),
    weight: 70 + i / 10,
  }))
  await repo.importLogs({ workouts: [], bodyweights, measurements: [] })
  const shown = (await repo.getStatsData()).bodyweights
  expect(shown).toHaveLength(120)
  expect(shown.at(-1)?.id).toBe('b129')
})
