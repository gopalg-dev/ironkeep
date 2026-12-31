import { describe, expect, it } from '@jest/globals'
import { stallAlerts } from '@/lib/logic/alerts'
import { addExerciseTo, updateExerciseIn } from '@/lib/logic/day-edit'
import { liftStart } from '@/lib/logic/facts'
import { liftsFrom, trendsOf } from '@/lib/logic/lift-groups'
import { liftIdentity } from '@/lib/logic/lift-identity'
import { maintainedLifts, sameLiftAs, withEditedDay } from '@/lib/logic/lift-intent'
import { parseRows, planToRows } from '@/lib/logic/plan-sheet'
import { buildReport, finishedPeriod } from '@/lib/logic/report'
import type { Exercise, Plan, Workout } from '@/lib/types'

const now = new Date('2026-10-12T18:00:00')
const bench: Exercise = {
  id: 'bench',
  name: 'Bench',
  loadType: 'weight',
  muscle: 'chest',
  sets: 3,
  repMin: 8,
  repMax: 10,
}
const plan: Plan = {
  updatedAt: '',
  days: [
    { id: 'a', name: 'Push A', type: 'push', exercises: [bench] },
    { id: 'b', name: 'Push B', type: 'push', exercises: [{ ...bench, id: 'other', name: ' BENCH ' }] },
  ],
}
function withIntent(intent: 'progress' | 'maintain') {
  return withEditedDay(plan, updateExerciseIn(plan.days[0], bench.id, { intent }))
}
function session(daysAgo: number, reps = 10): Workout {
  const date = new Date(now.getTime() - daysAgo * 86400000).toISOString()
  return {
    id: date,
    dayId: 'a',
    dayName: 'Push A',
    dayType: 'push',
    startedAt: date,
    finishedAt: date,
    status: 'done',
    effort: 4,
    entries: [
      {
        exerciseId: bench.id,
        name: bench.name,
        muscle: bench.muscle,
        loadType: bench.loadType,
        repMin: 8,
        repMax: 10,
        sets: Array.from({ length: 3 }, () => ({ done: true, weight: 10, reps })),
      },
    ],
  }
}

describe('training intent', () => {
  it('shares explicit choices by normalized name and load type, without mutating the original plan', () => {
    const next = withIntent('maintain')
    expect(next.days.flatMap((d) => d.exercises).every((e) => e.intent === 'maintain')).toBe(true)
    expect(maintainedLifts(next)).toEqual(new Set([liftIdentity(bench)]))
    expect(maintainedLifts(plan).size).toBe(0)
    expect(plan.days[0].exercises[0].intent).toBeUndefined()
    const mixed = structuredClone(next)
    mixed.days[1].exercises[0].intent = 'progress'
    expect(maintainedLifts(mixed).size).toBe(0)
    mixed.days[1].exercises[0].loadType = 'bodyweight'
    expect(maintainedLifts(mixed)).toEqual(new Set([liftIdentity(bench)]))
  })

  it('suppresses plateau attention while preserving measured declines and recovery signals', () => {
    const workouts = [40, 20, 13, 6].map((days) => session(days))
    const maintained = withIntent('maintain')
    expect(stallAlerts(workouts, now)).toHaveLength(1)
    expect(stallAlerts(workouts, now, maintainedLifts(maintained))).toEqual([])
    const period = finishedPeriod('week', now, now)
    const data = { settings: { trainingAge: 'over1' as const }, plan, workouts, bodyweights: [] }
    const progressing = buildReport(data, period)
    const holding = buildReport({ ...data, plan: maintained }, period)
    expect(progressing.attention.stuck).toContain('Bench')
    expect(holding.attention.stuck).toEqual([])
    expect(holding.attention.tooMuch).toBeGreaterThan(0)
    expect(holding.attention.deload).toBe(progressing.attention.deload)
    const declining = [...workouts.slice(0, -1), session(6, 5)]
    expect(buildReport({ ...data, plan: maintained, workouts: declining }, period).attention.slipping).toContain(
      'Bench',
    )
    const lifts = liftsFrom(maintained, declining)
    expect(lifts[0].ex.intent).toBe('maintain')
    expect(trendsOf(lifts, now).byLift.get(liftIdentity(bench))).toBe('slipping')
  })

  it('keeps prefill and effort facts but omits the next weight step when maintaining', () => {
    const history = [{ entry: session(1).entries[0], at: '2026-10-01T10:00:00.000Z', effort: 4 }]
    const progress = liftStart(bench, 3, history, 'kg', { equipment: 'barbell', bar: 20 })
    const maintain = liftStart({ ...bench, intent: 'maintain' }, 3, history, 'kg', { equipment: 'barbell', bar: 20 })
    expect(progress.hint).toContain('The next step')
    expect(maintain.hint).not.toContain('The next step')
    expect(maintain.hint).toContain('Rated too much')
    expect(maintain.prefill).toEqual(progress.prefill)
    expect(maintain.sets).toEqual(progress.sets)
  })

  it('round trips intent through plan spreadsheets and defaults older sheets to progress', () => {
    const restored = parseRows(planToRows(withIntent('maintain')))
    expect(restored.warnings).toEqual([])
    expect(restored.days.flatMap((d) => d.exercises).every((e) => e.intent === 'maintain')).toBe(true)
    const legacy = parseRows([{ Day: 'Push', Exercise: 'Bench', Sets: 3, Reps: '8-10' }])
    expect(legacy.days[0].exercises[0].intent).toBeUndefined()
    expect(
      parseRows([{ Day: 'Push', Exercise: 'Bench', Sets: 3, Reps: '8-10', 'Training goal': 'invalid' }]).warnings.some(
        (w) => w.message.includes('training goal'),
      ),
    ).toBe(true)
  })
})

describe('a lift’s empty bar', () => {
  it('follows the same lift to the plan’s other days, and so does clearing it', () => {
    const set = withEditedDay(plan, updateExerciseIn(plan.days[0], bench.id, { bar: 15 }))
    expect(set.days.map((d) => d.exercises[0]?.bar)).toEqual([15, 15])
    const cleared = withEditedDay(set, updateExerciseIn(set.days[0], bench.id, { bar: undefined }))
    expect(cleared.days.map((d) => d.exercises[0]?.bar)).toEqual([undefined, undefined])
  })

  it('leaves the other days alone when the bar did not change', () => {
    const own: Plan = {
      ...plan,
      days: [plan.days[0], { ...plan.days[1], exercises: [{ ...bench, id: 'other', name: ' BENCH ', bar: 20 }] }],
    }
    const out = withEditedDay(own, updateExerciseIn(own.days[0], bench.id, { sets: 4 }))
    expect(out.days[1]?.exercises[0]?.bar).toBe(20)
  })

  it('gives a line being edited the goal and bar of the same lift, its own while it stays that lift', () => {
    const kept = { ...bench, intent: 'maintain' as const, bar: 15 }
    const other = { ...bench, id: 'other', name: ' BENCH ', intent: 'progress' as const }
    expect(sameLiftAs({ name: 'bench', loadType: 'weight' }, null, [kept])).toBe(kept)
    expect(sameLiftAs({ name: 'Bench', loadType: 'weight' }, other, [kept])).toBe(other)
    expect(sameLiftAs({ name: 'Bench', loadType: 'bodyweight' }, other, [kept])).toBeUndefined()
    expect(sameLiftAs({ name: 'Squat', loadType: 'weight' }, other, [kept])).toBeUndefined()
  })

  it('changes nothing on other days when a lift already in the plan is added with its goal and bar', () => {
    const kept = { ...bench, intent: 'maintain' as const, bar: 15 }
    const start: Plan = {
      updatedAt: '',
      days: [
        { ...plan.days[0], exercises: [kept] },
        { ...plan.days[1], exercises: [] },
      ],
    }
    const { id: _id, ...input } = kept
    const same = sameLiftAs(input, null, start.days[0].exercises)
    const next = withEditedDay(start, addExerciseTo(start.days[1], { ...input, intent: same?.intent, bar: same?.bar }))
    expect(next.days[0].exercises[0]).toEqual(kept)
    expect(next.days[1].exercises[0]).toMatchObject({ intent: 'maintain', bar: 15 })
  })

  it('leaves other days alone when a new line has no goal of its own', () => {
    const kept = { ...bench, intent: 'maintain' as const }
    const start: Plan = {
      updatedAt: '',
      days: [
        { ...plan.days[0], exercises: [kept] },
        { ...plan.days[1], exercises: [] },
      ],
    }
    const next = withEditedDay(start, addExerciseTo(start.days[1], { ...bench, name: 'Squat', intent: undefined }))
    expect(next.days[0].exercises[0].intent).toBe('maintain')
  })
})
