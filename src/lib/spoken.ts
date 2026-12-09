/*
 * What a screen reader says for a line the screen shows in signs: the change arrows, the range dash, the times sign
 * of a set and "vs" become words. Pure, so the spoken forms are tested without a screen.
 */

const WORDS: readonly [RegExp, string][] = [
  [/(\d+)\s*×\s*(\d+)\s*[-–—]\s*(\d+)/g, '$1 sets of $2 to $3'],
  [/(?<![\d-])(\d{1,3})\s*-\s*(\d{1,3})(?![\d-])/g, '$1 to $2'],
  [/▲\s*/g, 'up '],
  [/▼\s*/g, 'down '],
  [/(\S)\s*[–—]\s*(\S)/g, '$1 to $2'],
  [/,?\s×\s*(\d+)/g, ', $1 reps'],
  [/\bvs\b\.?/g, 'versus'],
]

/** "▲ 8 vs the week before" → "up 8 versus the week before"; "Oct 13 – 19" → "Oct 13 to 19"; "62.5 kg × 10" → "62.5 kg, 10 reps";
 * "2 × 8-12" → "2 sets of 8 to 12"; a plain range "6-10" → "6 to 10" (a date like 2026-12-08 is left alone). */
export function spoken(text: string): string {
  return WORDS.reduce((out, [sign, word]) => out.replace(sign, word), text)
}

const LONG_DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

export interface DayFacts {
  today?: boolean
  /** Before the user started: nothing could be logged. */
  before?: boolean
  /** After today. */
  ahead?: boolean
}

/**
 * A calendar day as a screen reader says it: the weekday and date, what was trained (or that nothing was), and
 * whether it is today or before the user started ("Monday, December 7, Pull A, today").
 */
export function spokenDay(date: Date, sessions: readonly string[], { today, before, ahead }: DayFacts = {}): string {
  const parts = [LONG_DAY.format(date)]
  if (sessions.length > 0) parts.push(sessions.join(' and '))
  else if (before) parts.push('before you started')
  else if (!ahead) parts.push('no session')
  if (today) parts.push('today')
  return parts.join(', ')
}

/**
 * Parts of a spoken label joined as sentences: each ends in one full stop, or keeps its own "?" or "!", so a note that
 * already ends in a full stop is not read with two. Empty parts are left out.
 */
export function sentences(...parts: readonly (string | undefined)[]): string {
  return parts
    .map((p) => p?.trim() ?? '')
    .filter((p) => p !== '')
    .map((p) => (/[.!?]$/.test(p) ? p : `${p}.`))
    .join(' ')
}
