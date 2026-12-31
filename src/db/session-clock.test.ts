import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { activeMinutes, finishTiming, REVIEW_AFTER } from '@/lib/logic/session-time'
import { exportBackup, restoreBackup } from './backup'
import { setDbForTests } from './handle'
import { getPref, setPref } from './prefs'
import * as repo from './repo'
import { sessionTiming } from './session-clock'
import { openTestDb } from './test-db'

const start = Date.parse('2026-10-05T08:00:00Z')
const minute = 60000
const later = (m: number) => start + m * minute
let close: () => void
beforeEach(() => {
  const db = openTestDb()
  close = db.close
  setDbForTests(db.db)
  jest.useFakeTimers({ now: start })
})
afterEach(() => {
  jest.useRealTimers()
  setDbForTests(undefined)
  close()
})

describe('session recovery', () => {
  it('freezes at six hours since the last edit and uses the last still-checked set for an earlier finish', async () => {
    const w = await repo.startWorkout('pull-a')
    const first = { reps: 8, done: true }
    jest.setSystemTime(later(32))
    await repo.saveEntrySets(w.id, 'pull-ups', [first])
    jest.setSystemTime(later(35))
    await repo.saveEntrySets(w.id, 'pull-ups', [first, first])
    jest.setSystemTime(later(40))
    await repo.saveEntrySets(w.id, 'pull-ups', [{ ...first, reps: 9 }, { done: false }])
    expect(await repo.reviewSession(later(40) + REVIEW_AFTER - 1)).toBeNull()
    jest.setSystemTime(later(40) + REVIEW_AFTER)
    const next = await repo.reviewSession()
    expect(next?.lastSet).toBe(later(32))
    expect(next?.workout.pausedAt).toBe(new Date().toISOString())
    jest.setSystemTime(later(243 * 60))
    const second = await repo.reviewSession()
    expect(second?.workout.pausedAt).toBe(next?.workout.pausedAt)
    const result = await repo.finishWorkout(w.id, { endedAt: later(32), note: 'kept', effort: 2 })
    expect(result.minutes).toBe(32)
    const saved = await repo.getWorkout(w.id)
    expect(saved?.finishedAt).toBe(new Date(later(32)).toISOString())
    expect(saved?.entries).toEqual(next?.workout.entries)
    expect(saved?.note).toBe('kept')
    expect(saved?.pausedAt).toBeUndefined()
    expect(await getPref('session-clock')).toBeNull()
    expect(await repo.reviewSession()).toBeNull()
  })
  it('keeps an empty session open, resumes once, and starts a fresh inactivity window', async () => {
    const w = await repo.startWorkout('pull-a')
    jest.setSystemTime(later(400))
    expect((await repo.reviewSession())?.lastSet).toBeUndefined()
    jest.setSystemTime(later(409))
    expect((await repo.pauseWorkout(w.id, false)).pausedMs).toBe(9 * minute)
    expect(await repo.reviewSession()).toBeNull()
    expect((await repo.getActiveWorkout())?.id).toBe(w.id)
  })
  it('never fabricates the time of a legacy set, and uses only matching Android receipts', async () => {
    const w = await repo.startWorkout('pull-a')
    await repo.saveEntrySets(w.id, 'pull-ups', [{ reps: 8, done: true }])
    await setPref('session-clock', null)
    const active = await repo.getActiveWorkout()
    if (!active) throw Error('missing test session')
    jest.setSystemTime(later(410))
    await setPref('session-controls', JSON.stringify({ workout: 'other', times: { 'pull-ups:0': later(400) } }))
    expect((await sessionTiming(active, Date.now())).lastSet).toBeUndefined()
    await setPref(
      'session-controls',
      JSON.stringify({ workout: w.id, times: { 'pull-ups:0': later(10), 'pull-ups:1': later(405) } }),
    )
    expect((await repo.reviewSession())?.lastSet).toBe(later(10))
  })
  it('rejects impossible end times without losing the workout and keeps timing through backup', async () => {
    const w = await repo.startWorkout('pull-a')
    jest.setSystemTime(later(10))
    await repo.saveEntrySets(w.id, 'pull-ups', [{ reps: 8, done: true }])
    await expect(repo.finishWorkout(w.id, { endedAt: start - 1 })).rejects.toThrow()
    await expect(repo.finishWorkout(w.id, { endedAt: later(11) })).rejects.toThrow()
    const backup = await exportBackup()
    await repo.discardWorkout(w.id)
    await restoreBackup(backup)
    jest.setSystemTime(later(500))
    expect((await repo.reviewSession())?.lastSet).toBe(later(10))
  })
  it('counts only the elapsed part of pauses and corrects duration without moving calendar history', async () => {
    const w = await repo.startWorkout('pull-a')
    await repo.saveEntrySets(w.id, 'pull-ups', [{ reps: 8, done: true }])
    jest.setSystemTime(later(15))
    await repo.pauseWorkout(w.id, true)
    jest.setSystemTime(later(25))
    await repo.pauseWorkout(w.id, false)
    jest.setSystemTime(later(80))
    expect((await repo.finishWorkout(w.id, { endedAt: later(20) })).minutes).toBe(15)
    const original = await repo.getWorkout(w.id)
    await expect(repo.updateWorkoutSets(w.id, [], -1)).rejects.toThrow()
    const edit = await repo.updateWorkoutSets(w.id, [], 55)
    expect(edit.finishedAt).toBe(original?.finishedAt)
    expect(edit.entries).toEqual(original?.entries)
    expect(activeMinutes(edit, new Date())).toBe(55)
    expect(finishTiming(w, start, start).pausedMs).toBe(0)
  })
})
