import { signed } from '../format'
import type { BodyweightLog, Goal, Units, Workout } from '../types'
import { liftIdentity } from './lift-identity'
import { improvedDuring, performanceHistory } from './lift-performance'
import { PERIOD_KINDS, type ReportData, reviewCard } from './report'
import { addDays, dayKey, startOfWeek } from './stats'

/**
 * Something on Today that asks for a look: a lift that stopped moving, a week slipping, a scale not moving, or the
 * report on a week or month just finished.
 */
export interface Alert {
  kind: 'stall' | 'weight' | 'review'
  /** Stable id for this exact alert (the lift, the period), so dismissing one hides only that one. */
  key: string
  title: string
  detail: string
  /** Where the alert's action leads. */
  to: string
}

/** The report on a week or month just finished, for its first two days. The week's first, when both fall on one day. */
export function reviewAlerts(now: Date, data: ReportData): Alert[] {
  return PERIOD_KINDS.flatMap((kind) => {
    const card = reviewCard(kind, now, data)
    return card
      ? [
          {
            kind: 'review' as const,
            key: `review:${kind}:${card.at}`,
            title: card.title,
            detail: card.detail,
            to: `/report?period=${kind}&at=${card.at}`,
          },
        ]
      : []
  })
}

/** The alerts the user has not dismissed: an alert stays hidden while its key is in the dismissed record. */
export function shownAlerts(alerts: Alert[], dismissed: Record<string, string> | undefined): Alert[] {
  return dismissed ? alerts.filter((a) => !dismissed[a.key]) : alerts
}

/** Weeks without a new best before a lift counts as stuck. */
export const STALL_WEEKS = 4
/** Sessions of the lift needed inside that window; fewer means it was simply not trained enough. */
const STALL_MIN_SESSIONS = 3

function inRange(iso: string, start: Date, end: Date): boolean {
  const t = new Date(iso).getTime()
  return t >= start.getTime() && t < end.getTime()
}

/** Four weeks without a session improvement, with an older baseline and three recent sessions. */
function stalledLifts(workouts: Workout[], now: Date, maintained: ReadonlySet<string>): { id: string; name: string }[] {
  const since = addDays(now, -STALL_WEEKS * 7)
  const names = new Map(
    workouts.flatMap((w) => w.entries.map((e) => [liftIdentity(e), { id: e.exerciseId, name: e.name }] as const)),
  )
  const stuck: { id: string; name: string }[] = []
  for (const [id, history] of performanceHistory(workouts, now)) {
    if (maintained.has(id)) continue
    const older = history.some((p) => Date.parse(p.date) < since.getTime())
    const recent = history.filter((p) => Date.parse(p.date) >= since.getTime())
    if (!older || recent.length < STALL_MIN_SESSIONS || improvedDuring(history, since, now)) continue
    const ex = names.get(id)
    if (ex) stuck.push(ex)
  }
  return stuck
}

/**
 * Lifts that stalled this week: stuck now and not a week ago. Said once, when it starts; a lift
 * that stays stuck is on the Lifts tab under Stuck, not on Today every Monday for a year (a
 * two-year simulation showed the same two lines 150 times). At most two.
 */
export function stallAlerts(workouts: Workout[], now: Date, maintained: ReadonlySet<string> = new Set()): Alert[] {
  // Two weeks back, not one: a stall flickers as sessions cross the window's edge.
  const before = new Set([-7, -14].flatMap((d) => stalledLifts(workouts, addDays(now, d), maintained).map((s) => s.id)))
  return stalledLifts(workouts, now, maintained)
    .filter((s) => !before.has(s.id))
    .slice(0, 2)
    .map((s) => ({
      kind: 'stall' as const,
      key: `stall:${s.id}`,
      title: `${s.name} has not moved in ${STALL_WEEKS} weeks.`,
      detail:
        'Plateaus are normal. Keeping the same challenging weight and rep range can maintain your capacity. Changes are optional.',
      to: '/plan',
    }))
}

function avg(xs: number[]): number | undefined {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined
}

/**
 * Three weeks of weigh-ins against the goal. Gaining or cutting without the scale moving by at least
 * 0.1 kg a week is worth a line: how it moved, and the goal it is read against. Never what to eat.
 */
export function bodyweightAlert(logs: BodyweightLog[], goal: Goal | undefined, units: Units, now: Date): Alert | null {
  // Said the week it starts, not every week the scale stays flat.
  const alert = flatScale(logs, goal, units, now)
  const said = [-7, -14].some((d) => flatScale(logs, goal, units, addDays(now, d)) !== null)
  return alert && !said ? alert : null
}

function flatScale(logs: BodyweightLog[], goal: Goal | undefined, units: Units, now: Date): Alert | null {
  if (!goal || goal === 'hold') return null
  const end = addDays(now, 1)
  const weeks = [0, 1, 2].map((i) =>
    avg(
      logs
        .filter((l) => inRange(l.date, addDays(now, -7 * (i + 1)), i === 0 ? end : addDays(now, -7 * i)))
        .map((l) => l.weight),
    ),
  )
  const [latest, middle, oldest] = weeks
  if (latest === undefined || middle === undefined || oldest === undefined) return null
  const perWeek = (latest - oldest) / 2
  const flat = units === 'kg' ? 0.1 : 0.2
  const offPace = goal === 'gain' ? perWeek < flat : perWeek > -flat
  if (!offPace) return null
  const trend = Math.abs(perWeek) < flat ? 'flat for' : perWeek > 0 ? 'up over' : 'down over'
  return {
    kind: 'weight',
    key: `weight:${dayKey(startOfWeek(now))}`,
    title: `Weight ${trend} 3 weeks.`,
    // Rounded first, so a hair under zero reads 0 and not -0.
    detail: `Average change: ${signed(Math.round(perWeek * 100) / 100 || 0, 2)} ${units} a week. Goal: ${goal}.`,
    to: '/stats?tab=body',
  }
}
