import type { Workout } from '../types'

/*
 * How long a session has been going, pauses taken out. A pause is a moment (`pausedAt`) while it runs and a total
 * (`pausedMs`) once it ends; the time on screen is the clock since the start minus both. A finished session reads the
 * same way for its minutes in Stats.
 */

export type Timed = Pick<Workout, 'startedAt' | 'finishedAt' | 'pausedAt' | 'pausedMs'>

/** Milliseconds spent training: from the start to the finish, or to `now`, less every pause. Never below zero. */
export function activeMs(w: Timed, now: Date): number {
  const end = w.finishedAt ? new Date(w.finishedAt).getTime() : now.getTime()
  const paused = (w.pausedMs ?? 0) + (w.pausedAt ? Math.max(0, end - new Date(w.pausedAt).getTime()) : 0)
  return Math.max(0, end - new Date(w.startedAt).getTime() - paused)
}

/** Whole minutes spent training. */
export function activeMinutes(w: Timed, now: Date): number {
  return Math.round(activeMs(w, now) / 60_000)
}

/** "0 min", "42 min", "1 h 5 min". */
export function elapsedLabel(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

export type Pause = Pick<Workout, 'pausedAt' | 'pausedMs'>

/** The pause fields after a pause or a resume at `now`. Pausing twice, or resuming twice, changes nothing. */
export function setPaused(w: Pause, paused: boolean, now: Date): Pause {
  if (paused) return w.pausedAt ? { ...w } : { pausedMs: w.pausedMs ?? 0, pausedAt: now.toISOString() }
  if (!w.pausedAt) return { ...w }
  const spent = Math.max(0, now.getTime() - new Date(w.pausedAt).getTime())
  return { pausedMs: (w.pausedMs ?? 0) + spent }
}

export const REVIEW_AFTER = 6 * 60 * 60 * 1000

/** Subtract just the part of each pause before a corrected finish. Older sessions have only a total. */
export function finishTiming(w: Timed, end: number, now: number, pauses: [number, number][] = []) {
  const start = Date.parse(w.startedAt)
  if (!Number.isFinite(end) || end < start || end > now)
    throw new Error('Finish time must be between the start and now.')
  let paused = w.pausedMs ?? 0
  for (const [from, to] of pauses) {
    if (from >= start && to >= from && to <= now) paused -= Math.max(0, to - Math.max(from, end))
  }
  if (w.pausedAt) paused += Math.max(0, end - Date.parse(w.pausedAt))
  return { finishedAt: new Date(end).toISOString(), pausedMs: Math.min(end - start, Math.max(0, paused)) }
}

/** Preserve the finish instant used for the calendar, reports and lift history. */
export function startForDuration(w: Timed, minutes: number) {
  if (!w.finishedAt || !Number.isSafeInteger(minutes) || minutes < 0) throw new Error('Invalid duration')
  const start = new Date(Date.parse(w.finishedAt) - minutes * 60_000 - (w.pausedMs ?? 0))
  if (!Number.isFinite(start.getTime()) || start.getUTCFullYear() < 1) throw new Error('Invalid duration')
  return start.toISOString()
}
