import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from '@jest/globals'
import { type Backup, backupSchema, parseBackup, settingsSchema } from './backup'
import { convertBar, convertGym, convertLength, convertWeight } from './convert-units'
import { partFacts, RESTORE_PARTS, restorePlan, unitsAfter, unitsNote } from './restore-parts'

const file = parseBackup(readFileSync(join(__dirname, '../db/__fixtures__/web-backup.json'), 'utf8'))
const AT = '2026-06-01T08:00:00.000Z'
const mine = settingsSchema.parse({
  units: 'kg',
  setupDone: true,
  split: 'ppl6',
  plate: 1.25,
  bar: 15,
  bodyweight: 70,
  joinedAt: AT,
  rolledPast: { dayId: 'pull-a', at: AT },
})
const theirs = settingsSchema.parse({
  units: 'kg',
  setupDone: true,
  trainingAge: 'under1',
  split: 'fb3',
  schedule: 'weekday',
  plate: 5,
  bodyweight: 80,
  goal: 'gain',
  joinedAt: '2026-01-05T08:00:00.000Z',
})

/** A backup with one of every number that has a unit. */
const backupIn = (units: 'kg' | 'lb'): Backup => ({
  ...file,
  settings: { ...theirs, units, split: file.plans[0].split },
  plans: file.plans.slice(0, 1).map((p) => ({
    ...p,
    days: p.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, bar: units === 'kg' ? 20 : 45 })) })),
  })),
  workouts: file.workouts.slice(0, 1).map((w) => ({
    ...w,
    entries: w.entries.slice(0, 1).map((e) => ({
      ...e,
      bar: units === 'kg' ? 20 : 45,
      hint: `Last time 100 ${units}`,
      prefill: [{ weight: 100, reps: 5, seconds: undefined }],
      sets: [{ weight: 100, reps: 5, seconds: undefined, left: undefined, done: true }],
    })),
  })),
  bodyweights: [{ id: 'b', date: AT, day: undefined, weight: 100 }],
  measurements: [{ id: 'm', date: AT, day: undefined, arm: 10, chest: undefined, waist: 40 }],
})
const settingsOf = (own: Backup['settings'], backup: Backup['settings'], parts: Parameters<typeof restorePlan>[2]) =>
  restorePlan(own, { ...file, settings: backup }, parts).settings

describe('restoring part of a backup', () => {
  it('takes the settings whole when every part is taken', () => {
    expect(settingsOf(mine, theirs, RESTORE_PARTS)).toEqual(theirs)
  })

  it('takes which plan is on, and the place in it, with the plans', () => {
    const want = { ...mine, split: 'fb3', schedule: 'weekday', rolledPast: undefined }
    expect(settingsOf(mine, theirs, ['plans'])).toEqual(want)
  })

  it('keeps its own plan, scale and first day when only the settings come', () => {
    const after = settingsOf(mine, theirs, ['settings'])
    expect(after).toMatchObject({ trainingAge: 'under1', goal: 'gain', plate: 5, split: 'ppl6', bodyweight: 70 })
    expect(after.schedule).toBeUndefined()
    expect(after.joinedAt).toBe(AT)
  })

  it('opens the calendar at the first day of either history', () => {
    expect(settingsOf(mine, theirs, ['sessions'])).toEqual({ ...mine, joinedAt: theirs.joinedAt })
    expect(settingsOf(theirs, mine, ['sessions']).joinedAt).toBe(theirs.joinedAt)
    expect(settingsOf(mine, theirs, ['body'])).toEqual({ ...mine, bodyweight: 80 })
  })

  it('leaves setup to run until both the settings and a plan are there', () => {
    const fresh = { ...mine, setupDone: false }
    expect(settingsOf(fresh, theirs, ['sessions', 'settings']).setupDone).toBe(false)
    expect(settingsOf(fresh, theirs, ['plans', 'settings']).setupDone).toBe(true)
  })

  it('needs a part', () => {
    expect(() => restorePlan(mine, file, [])).toThrow('at least one')
  })

  it('says what each part holds', () => {
    expect(partFacts(backupIn('kg'))).toMatchObject({ plans: '1 plan', body: '1 weigh-in, 1 measurement' })
  })
})

describe('a backup in the other unit', () => {
  it.each([
    { from: 'kg', to: 'lb', weight: 220.46, bar: 45, arm: 3.937 },
    { from: 'lb', to: 'kg', weight: 45.36, bar: 20, arm: 25.4 },
  ] as const)('is converted from $from to $to when part of it is taken', ({ from, to, weight, bar, arm }) => {
    const own = { ...mine, units: to }
    const after = restorePlan(own, backupIn(from), ['plans', 'sessions', 'body'])
    expect(after.settings.units).toBe(to)
    const [entry] = after.workouts[0].entries
    expect(entry.sets[0]).toMatchObject({ weight, reps: 5 })
    expect(entry.prefill?.[0].weight).toBe(weight)
    expect(entry.bar).toBe(bar)
    expect(entry.hint).toBeUndefined()
    expect(after.plans[0].days[0].exercises[0].bar).toBe(bar)
    expect(after.bodyweights[0].weight).toBe(weight)
    expect(after.measurements[0]).toMatchObject({ arm })
    expect(after.measurements[0].chest).toBeUndefined()
    expect(after.settings.bodyweight).toBe(convertWeight(80, to))
    // Still a backup the app can read and write.
    expect(backupSchema.safeParse(after).success).toBe(true)
  })

  it('keeps the unit, plates and bar of the gym when the settings come without the rest', () => {
    const after = settingsOf(mine, { ...theirs, units: 'lb', bar: 45 }, ['settings'])
    expect(after).toMatchObject({ units: 'kg', plate: 1.25, bar: 15, goal: 'gain' })
  })

  it('is left as it is when everything is taken, or before setup', () => {
    expect(restorePlan(mine, backupIn('lb'), RESTORE_PARTS)).toEqual(backupIn('lb'))
    const fresh = restorePlan({ ...mine, setupDone: false }, backupIn('lb'), ['sessions'])
    expect(fresh.settings).toMatchObject({ units: 'lb', plate: 5, setupDone: false })
    expect(fresh.workouts).toEqual(backupIn('lb').workouts)
  })

  it('says what happens to the unit', () => {
    expect(unitsNote(mine, backupIn('kg'), ['sessions'], 'account')).toBeNull()
    expect(unitsNote(mine, backupIn('lb'), ['sessions'], 'account')).toContain('stays in kg')
    expect(unitsNote(mine, backupIn('lb'), RESTORE_PARTS, 'phone')).toBe('This phone changes to lb.')
    expect(unitsAfter(mine, backupIn('lb'), ['settings'])).toBe('kg')
  })
})

describe('one number in the other unit', () => {
  it('comes back the same after a trip there and back', () => {
    for (let kg = 0; kg <= 300; kg += 1.25) expect(convertWeight(convertWeight(kg, 'lb'), 'kg')).toBeCloseTo(kg, 1)
    for (let lb = 0; lb <= 600; lb += 2.5) expect(convertWeight(convertWeight(lb, 'kg'), 'lb')).toBeCloseTo(lb, 1)
    for (let i = 0; i <= 2000; i++) {
      expect(convertLength(convertLength(i / 10, 'lb'), 'kg')).toBe(i / 10)
      expect(convertLength(convertLength(i / 4, 'kg'), 'lb')).toBe(i / 4)
      expect(convertLength(convertLength(i / 10, 'kg'), 'lb')).toBe(i / 10)
    }
  })

  it('brings every weight in lb plates back exactly', () => {
    for (let lb = 0; lb <= 1000; lb += 2.5) expect(convertWeight(convertWeight(lb, 'kg'), 'lb')).toBe(lb)
  })

  it('moves steps and bars to their twin, and back', () => {
    const gym = { units: 'kg', plate: 1.25, dumbbellStep: 2, stackStep: 10, bar: 10, bodyweight: 70 } as const
    const lb = convertGym(gym, 'lb')
    expect(lb).toEqual({ units: 'lb', plate: 2.5, dumbbellStep: 2.5, stackStep: 15, bar: 15, bodyweight: 154.32 })
    expect(convertGym(lb, 'kg')).toEqual(gym)
    expect(convertGym({ units: 'kg', bar: 0 }, 'lb').bar).toBe(0)
  })

  it('gives the bar the other gym has', () => {
    expect([20, 15, 0, 10, 25].map((b) => convertBar(b, 'lb'))).toEqual([45, 35, 0, 22.05, undefined])
    expect([45, 35, 0].map((b) => convertBar(b, 'kg'))).toEqual([20, 15, 0])
  })
})
