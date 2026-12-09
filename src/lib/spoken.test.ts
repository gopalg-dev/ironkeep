import { describe, expect, it } from '@jest/globals'

import { sentences, spoken, spokenDay } from './spoken'

describe('spoken', () => {
  it('says the change arrows and vs as words', () => {
    expect(spoken('▲ 8 vs the week before')).toBe('up 8 versus the week before')
    expect(spoken('▼ 0.3 kg vs the month before')).toBe('down 0.3 kg versus the month before')
  })

  it('leaves a line without signs as it is', () => {
    expect(spoken('same as the week before')).toBe('same as the week before')
  })

  it('reads a date range with "to"', () => {
    expect(spoken('Oct 13 – 19')).toBe('Oct 13 to 19')
    expect(spoken('Nov 30 – Dec 6')).toBe('Nov 30 to Dec 6')
  })

  it('keeps a lone dash that stands for no value', () => {
    expect(spoken('–')).toBe('–')
  })

  it('reads a set as its weight and its reps', () => {
    expect(spoken('62.5 kg × 10')).toBe('62.5 kg, 10 reps')
    expect(spoken('Best this week, × 8')).toBe('Best this week, 8 reps')
  })
})

describe('spokenDay', () => {
  const monday = new Date(2026, 11, 7, 12)

  it('names the weekday, the date and the session', () => {
    expect(spokenDay(monday, ['Pull A'])).toBe('Monday, December 7, Pull A')
  })

  it('joins two sessions on one day', () => {
    expect(spokenDay(monday, ['Pull A', 'Legs A'])).toBe('Monday, December 7, Pull A and Legs A')
  })

  it('says when a past day has no session, and marks today', () => {
    expect(spokenDay(monday, [], { today: true })).toBe('Monday, December 7, no session, today')
  })

  it('says a day before the user started is before, not missed', () => {
    expect(spokenDay(monday, [], { before: true })).toBe('Monday, December 7, before you started')
  })

  it('says only the date for a day ahead', () => {
    expect(spokenDay(monday, [], { ahead: true })).toBe('Monday, December 7')
  })
})

describe('spoken ranges in a note', () => {
  it('reads sets of a rep range as words', () => {
    expect(spoken('Under 6 reps? Do 3 sets, then Lat Pulldown 2 × 8-12.')).toBe(
      'Under 6 reps? Do 3 sets, then Lat Pulldown 2 sets of 8 to 12.',
    )
  })

  it('reads a plain range and leaves a date alone', () => {
    expect(spoken('Stop 1-2 reps short')).toBe('Stop 1 to 2 reps short')
    expect(spoken('since 2026-12-08')).toBe('since 2026-12-08')
  })
})

describe('sentences', () => {
  it('ends each part with one full stop', () => {
    expect(sentences('Lat Pulldown, 4 sets of 6 to 12', 'Stop short.', 'Edit')).toBe(
      'Lat Pulldown, 4 sets of 6 to 12. Stop short. Edit.',
    )
  })

  it('keeps a question or exclamation mark and drops empty parts', () => {
    expect(sentences('Bench', undefined, '  ', 'Heavy today?', 'Edit')).toBe('Bench. Heavy today? Edit.')
  })
})
