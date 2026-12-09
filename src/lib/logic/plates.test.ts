import { describe, expect, it } from '@jest/globals'
import { plateLine, platesFor } from '@/lib/logic/plates'

describe('platesFor', () => {
  it('loads each side with the fewest plates, heaviest first', () => {
    expect(platesFor(100, 20, 1.25, 'kg', 2)).toEqual({ kind: 'plates', perSide: [25, 15] })
    expect(platesFor(62.5, 20, 1.25, 'kg', 2)).toEqual({ kind: 'plates', perSide: [20, 1.25] })
    expect(platesFor(225, 45, 2.5, 'lb', 2)).toEqual({ kind: 'plates', perSide: [45, 45] })
  })

  it('counts plates only from 0, and the one sleeve of a T-bar row whole', () => {
    expect(platesFor(30, 0, 2.5, 'kg', 2)).toEqual({ kind: 'plates', perSide: [15] })
    expect(platesFor(35, 0, 2.5, 'kg', 1)).toEqual({ kind: 'plates', perSide: [25, 10] })
  })

  it('finds a load heaviest-first misses', () => {
    // 30 lb a side from plates down to 10: a 25 first leaves 5, which no plate makes.
    expect(platesFor(60, 0, 10, 'lb', 2)).toEqual({ kind: 'plates', perSide: [10, 10, 10] })
  })

  it('tells a weight under the bar, at the bar, and one no plates make', () => {
    expect(platesFor(15, 20, 1.25, 'kg', 2)).toEqual({ kind: 'under' })
    expect(platesFor(20, 20, 1.25, 'kg', 2)).toEqual({ kind: 'none' })
    expect(platesFor(22.5, 20, 2.5, 'kg', 2)).toEqual({ kind: 'notLoadable' })
    expect(platesFor(21, 20, 1.25, 'kg', 2)).toEqual({ kind: 'notLoadable' })
  })
})

describe('plateLine', () => {
  const bench = { loadType: 'weight', muscle: 'chest', equipment: 'barbell' } as const
  const kg = { plates: 1.25 }

  it('says the plates a side, as printed on them', () => {
    expect(plateLine(bench, 62.5, 'kg', kg, 20)).toBe('20 · 1.25 a side')
    expect(plateLine(bench, 50, 'kg', kg, 0)).toBe('25 a side')
    expect(plateLine({ ...bench, equipment: 'machine', plateLoaded: true }, 140, 'kg', kg, 20)).toBe(
      '25 · 25 · 20 a side',
    )
  })

  it('says the plates on the sleeve of a T-bar row', () => {
    expect(plateLine({ ...bench, muscle: 'back', oneSleeve: true }, 35, 'kg', kg, 20)).toBe('25 · 10 on the sleeve')
  })

  it('says a weight under the bar, or one no plates make', () => {
    expect(plateLine(bench, 15, 'kg', kg, 20)).toBe('Under the 20 kg bar')
    expect(plateLine(bench, 21, 'kg', kg, 20)).toBe('Not loadable with 1.25 kg plates')
  })

  it('says nothing at the bar, at 0, off plates, or when the bar is not known', () => {
    expect(plateLine(bench, 20, 'kg', kg, 20)).toBeUndefined()
    expect(plateLine(bench, 0, 'kg', kg, 0)).toBeUndefined()
    expect(plateLine(bench, 60, 'kg', kg, undefined)).toBeUndefined()
    expect(plateLine({ ...bench, equipment: 'dumbbell' }, 60, 'kg', kg, 20)).toBeUndefined()
    expect(plateLine({ ...bench, muscle: 'biceps' }, 30, 'kg', kg, 20)).toBeUndefined()
  })

  it("uses the lift's own bar before the user's", () => {
    expect(plateLine({ ...bench, bar: 10 }, 30, 'kg', kg, 20)).toBe('10 a side')
    expect(plateLine({ ...bench, bar: 0 }, 30, 'kg', kg, undefined)).toBe('15 a side')
  })
})
