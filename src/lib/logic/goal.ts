import type { Goal } from '../types'

export const GOAL_OPTIONS: { value: Goal; label: string }[] = [
  { value: 'gain', label: 'Gain' },
  { value: 'hold', label: 'Hold' },
  { value: 'cut', label: 'Cut' },
]

/** The toast after picking a goal in Settings. */
export const GOAL_DONE: Record<Goal, string> = {
  gain: 'Goal set to gain',
  hold: 'Goal set to hold',
  cut: 'Goal set to cut',
}

/**
 * How a bodyweight pace, in percent a week, sits against the goal's usual range: 0.2 to 0.75 up for a lean gain, 0.2 to
 * 1 down for a steady cut. It says where the pace is, never what to eat.
 */
export function paceNote(pct: number, goal: Goal | undefined = 'hold'): string {
  if (goal === 'gain') {
    if (pct > 0.75) return 'Faster than the usual lean-gain range.'
    if (pct >= 0.2) return 'In the usual lean-gain range.'
    return 'Below the usual lean-gain range.'
  }
  if (goal === 'cut') {
    if (pct < -1) return 'Faster than a steady cut.'
    if (pct <= -0.2) return 'A steady cut.'
    return 'Slower than a steady cut.'
  }
  if (pct > 0.3) return 'Drifting up.'
  if (pct < -0.3) return 'Drifting down.'
  return 'Holding steady.'
}
