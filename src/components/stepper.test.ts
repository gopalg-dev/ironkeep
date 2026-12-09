import { describe, expect, it, jest } from '@jest/globals'

import { adjustable, fmtStep, stepAction, stepValue } from './stepper'

describe('fmtStep', () => {
  it('writes whole numbers bare and others to one decimal', () => {
    expect(fmtStep(100)).toBe('100')
    expect(fmtStep(102.5)).toBe('102.5')
    expect(fmtStep(0.30000000000000004)).toBe('0.3')
  })
})

describe('stepValue', () => {
  it('steps up and down without float drift', () => {
    expect(stepValue(0.1, 0.2)).toBe(0.3)
    expect(stepValue(102.5, -2.5)).toBe(100)
  })

  it('never goes under the minimum', () => {
    expect(stepValue(1, -2.5)).toBe(0)
    expect(stepValue(3, -5, 1)).toBe(1)
  })
})

describe('adjustable', () => {
  it('reads the label, then the value with its unit', () => {
    const props = adjustable({ label: 'Weight', value: 102.5, unit: 'kg', onLess: () => {}, onMore: () => {} })
    expect(props.accessible).toBe(true)
    expect(props.accessibilityRole).toBe('adjustable')
    expect(props.accessibilityLabel).toBe('Weight')
    expect(props.accessibilityValue).toEqual({ text: '102.5 kg' })
  })

  it('reads a value without a unit on its own', () => {
    const props = adjustable({ label: 'Reps, 6–10', value: 8, onLess: () => {}, onMore: () => {} })
    expect(props.accessibilityValue).toEqual({ text: '8' })
  })

  it('offers a swipe up and a swipe down', () => {
    const props = adjustable({ label: 'Reps', value: 8, onLess: () => {}, onMore: () => {} })
    expect(props.accessibilityActions).toEqual([{ name: 'increment' }, { name: 'decrement' }])
  })
})

describe('stepAction', () => {
  it('steps up on increment, down on decrement, and ignores other actions', () => {
    const onLess = jest.fn()
    const onMore = jest.fn()
    stepAction('increment', onLess, onMore)
    stepAction('decrement', onLess, onMore)
    stepAction('activate', onLess, onMore)
    expect(onMore).toHaveBeenCalledTimes(1)
    expect(onLess).toHaveBeenCalledTimes(1)
  })
})
