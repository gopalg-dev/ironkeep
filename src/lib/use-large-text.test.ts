import { describe, expect, it } from '@jest/globals'
import { isLargeText, LARGE_TEXT_SCALE } from './use-large-text'

describe('isLargeText', () => {
  it('leaves the default and the large preset alone', () => {
    expect(isLargeText(1)).toBe(false)
    expect(isLargeText(1.15)).toBe(false)
  })

  it('reflows from the largest presets up', () => {
    expect(isLargeText(LARGE_TEXT_SCALE)).toBe(true)
    // What a phone set to the 1.3 preset reports.
    expect(isLargeText(1.2999999523162842)).toBe(true)
    expect(isLargeText(1.5)).toBe(true)
    expect(isLargeText(2)).toBe(true)
  })
})
