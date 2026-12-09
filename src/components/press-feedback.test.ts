import { describe, expect, it } from '@jest/globals'

import { pressDim, RIPPLE_CLASS, rippleConfig, rippleOnly, ripples } from './press-feedback'

describe('press feedback', () => {
  it('ripples on Android only', () => {
    expect(ripples('android')).toBe(true)
    expect(ripples('ios')).toBe(false)
    expect(ripples('web')).toBe(false)
  })

  it('keeps the dim where there is no ripple, and drops it on Android so a press is not fed back twice', () => {
    expect(pressDim('active:opacity-80', 'ios')).toBe('active:opacity-80')
    expect(pressDim('active:opacity-80', 'android')).toBeUndefined()
  })

  it('holds a published press tint at rest on Android only', () => {
    expect(rippleOnly('active:bg-secondary', 'android')).toBe('active:bg-secondary')
    expect(rippleOnly('active:bg-secondary', 'ios')).toBeUndefined()
  })

  it('draws a bounded ripple over the content, so a clipped rounded control keeps it inside its corners', () => {
    // Any string Uniwind resolved the class to; a colour literal would trip the token check.
    expect(rippleConfig('resolved')).toEqual({ color: 'resolved', borderless: false, foreground: true })
  })

  it('draws no ripple until the colour has resolved', () => {
    expect(rippleConfig(undefined)).toBeUndefined()
    expect(rippleConfig(12)).toBeUndefined()
  })

  it('takes its colour from a token, never a literal', () => {
    for (const cls of Object.values(RIPPLE_CLASS)) expect(cls).toMatch(/^bg-(foreground|background)\/\d+$/)
  })
})
