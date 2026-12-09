import { describe, expect, it } from '@jest/globals'

import { settleTarget, titleSettle } from './title-settle'

const span = { expanded: 0, gone: 44 }

describe('titleSettle', () => {
  it('gives a page shorter than the title’s way out the room it lacks', () => {
    // Today on the phone: 29 points past the page, the title gone at 44.
    expect(titleSettle(true, 29, span)).toEqual({ collapses: true, room: 15, end: 44 })
  })

  it('adds no room to a page that already scrolls past the title', () => {
    expect(titleSettle(true, 300, span)).toEqual({ collapses: true, room: 0, end: 300 })
  })

  it('leaves a page that does not scroll, or has no title, alone', () => {
    expect(titleSettle(true, 0, span)).toEqual({ collapses: false, room: 0, end: 0 })
    expect(titleSettle(true, -120, span)).toEqual({ collapses: false, room: 0, end: 0 })
    expect(titleSettle(false, 29, span)).toEqual({ collapses: false, room: 0, end: 29 })
  })
})

describe('settleTarget', () => {
  const short = titleSettle(true, 29, span)

  it('goes on to the nearer of whole or gone', () => {
    expect(settleTarget(30, span, short)).toBe(44)
    expect(settleTarget(10, span, short)).toBe(0)
  })

  it('does nothing outside the title’s stretch or once there', () => {
    expect(settleTarget(0, span, short)).toBeNull()
    expect(settleTarget(44, span, short)).toBeNull()
    expect(settleTarget(43.5, span, short)).toBeNull()
  })

  it('never aims past the page’s end', () => {
    // The stuck Today page: no room, so the end (29) fell short of gone (44); a rest at the end must not ask again.
    const noRoom = { collapses: true, room: 0, end: 29 }
    expect(settleTarget(29, span, noRoom)).toBeNull()
    expect(settleTarget(25, span, noRoom)).toBe(29)
  })
})
