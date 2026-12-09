import { describe, expect, it } from '@jest/globals'

import { CARD_FILL, insideCard } from './surface'

describe('surface', () => {
  it('paints a card in the card colour on the page and in the page colour on a drawer or dialog', () => {
    expect(CARD_FILL.page).toBe('bg-card')
    expect(CARD_FILL.raised).toBe('bg-background')
  })

  it('makes the inside of a card on the page raised, and the inside of one on a drawer flat', () => {
    expect(insideCard('page')).toBe('raised')
    expect(insideCard('raised')).toBe('page')
  })

  it('lets a control in a card stand out from the card it sits in', () => {
    for (const outer of ['page', 'raised'] as const) {
      expect(CARD_FILL[insideCard(outer)]).not.toBe(CARD_FILL[outer])
    }
  })
})
