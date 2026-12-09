import { describe, expect, it } from '@jest/globals'

import { fitHeight, keptHeight } from './sheet-height'

describe('fitHeight', () => {
  it('shows all of the drawer: what stays above and below the scroll, and all it holds', () => {
    expect(fitHeight({ above: 150, below: 60, content: 330.4 }, 800)).toBe(541)
  })

  it('stops at the cap, where the scroll takes over', () => {
    expect(fitHeight({ above: 150, below: 60, content: 2000 }, 800)).toBe(800)
  })

  it('waits for the scroll to be measured', () => {
    expect(fitHeight({ above: 150, below: 0, content: 0 }, 800)).toBeNull()
  })
})

describe('keptHeight', () => {
  it('grows and never shrinks while it loads', () => {
    expect(keptHeight(0, 541, false)).toBe(541)
    expect(keptHeight(541, 400, false)).toBe(541)
    expect(keptHeight(541, 600, false)).toBe(600)
  })

  it('keeps its height until there is a measure', () => {
    expect(keptHeight(541, null, false)).toBe(541)
  })

  it('holds once touched: a search with longer names scrolls instead of growing the sheet', () => {
    expect(keptHeight(541, 900, true)).toBe(541)
    expect(keptHeight(541, 300, true)).toBe(541)
  })

  it('is never held at nothing, if touched before it was measured', () => {
    expect(keptHeight(0, 541, true)).toBe(541)
  })
})
