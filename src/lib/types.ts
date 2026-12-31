import type { Equipment } from './library'

export type Units = 'kg' | 'lb'

/** What a session is about. Colour comes from the family: push red, pull blue, legs yellow, the rest neutral. */
export const DAY_TYPES = [
  'push',
  'pull',
  'legs',
  'upper',
  'lower',
  'full',
  'chest',
  'back',
  'shoulders',
  'arms',
  'core',
] as const
export type DayType = (typeof DAY_TYPES)[number]

/** The split templates in `src/lib/splits.ts`. */
/** The split templates that ship with the app. The database can hold more; see `src/lib/content.ts`. */
export const SPLIT_IDS = ['ppl6', 'ppl3', 'pplul5', 'ul4', 'phul4', 'ulf3', 'full3', 'bro5', 'arnold6'] as const
/** A template's id: one of `SPLIT_IDS`, or any id added to the `splits` collection. */
export type SplitId = string
/** Where the plan came from: a template id, or `custom` for the user's own file. */
export type PlanSource = string
export type Muscle = 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'quads' | 'hamstrings' | 'calves' | 'abs'
export type LoadType = 'weight' | 'bodyweight' | 'time'
export type TrainingAge = 'under1' | 'over1'
export type LiftIntent = 'progress' | 'maintain'

/** Where the bodyweight should go. The Body tab and Today read the scale against it. */
export const GOALS = ['gain', 'hold', 'cut'] as const
export type Goal = (typeof GOALS)[number]

export interface Exercise {
  id: string
  name: string
  sets: number
  repMin: number
  repMax: number
  muscle: Muscle
  loadType: LoadType
  /** Unset means progress. Matching lifts in the current plan share this choice. */
  intent?: LiftIntent
  note?: string
  alternates?: string[]
  /**
   * The empty bar this lift is done on, in the user's units: its first session starts there. 0 is no bar, though the
   * library says barbell. Unset: the bar in Settings for a barbell lift (see `liftBar`).
   */
  bar?: number
  /** Set while the set ramp has raised `sets` above the plan's own number: that number, and the week of the last step. */
  ramp?: { base: number; at: string }
}

/** A day holds this many exercises at most: room for a long session, still a list a phone can scroll. */
export const MAX_EXERCISES_PER_DAY = 10
/** A plan holds this many days at most: two weeks of rolling sessions. */
export const MAX_DAYS = 14

export interface PlanDay {
  id: string
  name: string
  type: DayType
  exercises: Exercise[]
  /** Calendar weekday for the weekday schedule, 0 = Sunday to 6 = Saturday. */
  weekday?: number
}

/** Rolling: the next day in order after the last finished one. Weekday: the day that matches the calendar. */
export type Schedule = 'rolling' | 'weekday'

export interface Plan {
  days: PlanDay[]
  updatedAt: string
}

export interface Settings {
  units: Units
  /** The smallest bar plate in the gym, in the units above. A barbell step is two of them. See `stepsOf`. */
  plate?: number
  /** The gap between dumbbells on the rack. See `stepsOf`. */
  dumbbellStep?: number
  /** The smallest step on a pin-loaded stack: cables and most machines. See `stepsOf`. */
  stackStep?: number
  /** One value, the plate's, for every kind of weight. */
  sameStep?: boolean
  /** The empty bar's weight, in the units above, for a barbell lift with no bar of its own. See `barOf`, `liftBar`. */
  bar?: number
  bodyweight?: number
  trainingAge: TrainingAge
  setupDone: boolean
  /** When setup was first completed. Days before it are out of reach on the Stats calendar. */
  joinedAt?: string
  /** The template the plan started from, or `custom` after an upload. Push / Pull / Legs, 6 days, when unset. */
  split?: PlanSource
  /** Rolling when unset. */
  schedule?: Schedule
  /** Gain, hold or cut. Unset reads as hold. */
  goal?: Goal
  /** When feedback was last sent or the prompt last dismissed. Gates the prompt after a session. */
  feedbackAt?: string
  /** Keep the screen on during a session. Unset reads as on. */
  keepAwake?: boolean
  /** Reminders waved away on Today: when, and how many times in a row since the thing was last logged. */
  nudges?: Partial<Record<NudgeKind, NudgeSnooze>>
  /** Today alerts the user dismissed, by the alert's key to the moment it was waved away. Pruned after 90 days. */
  alertsDismissed?: Record<string, string>
  /** A day skipped on Today under the rolling schedule, and when: Next up moves past it, as if it were finished. */
  rolledPast?: RollMark
}

/** A point in the rolling order: a plan day and the moment it was finished or skipped. */
export interface RollMark {
  dayId: string
  at: string
}

/** The two reminders on Today: the scale and the tape. */
export type NudgeKind = 'weight' | 'measure'
export interface NudgeSnooze {
  at: string
  times: number
}

export interface LoggedSet {
  weight?: number
  reps?: number
  seconds?: number
  /** Reps left in the tank, asked on the last set only: 0, 1 (meaning 1 to 2) or 3 (3 or more). */
  left?: number
  done: boolean
}

/** What a set should aim for, worked out from earlier sessions. Never logged on its own. */
export interface SetTarget {
  weight?: number
  reps?: number
  seconds?: number
}

/**
 * A lift's earlier session that beat last time (see `liftBests`): at last time's weight, at the heaviest weight, or
 * overall for bodyweight and timed work.
 */
export interface LiftBest {
  kind: 'at-weight' | 'heaviest' | 'overall'
  /** The weight the sets were done at. Unset for `overall`. */
  weight?: number
  /** Reps, or seconds for timed work, of the done sets at that weight, in the order performed. */
  values: number[]
  /** When that session was finished, as an ISO instant. The client writes it out in the lifter's own time zone. */
  at: string
}

export interface WorkoutEntry {
  exerciseId: string
  name: string
  muscle: Muscle
  loadType: LoadType
  repMin: number
  repMax: number
  /** The intent when this session was prepared. */
  intent?: LiftIntent
  /** "Last time 60 kg × 8, 8, 7." and plain facts about the lift's last sessions (see `liftStart`). Never a target. */
  hint?: string
  /** The lift's best earlier sessions, when they beat last time (see `liftBests`). Facts, never a target. */
  bests?: LiftBest[]
  /** What each set starts from, by index: last time's set. Shown as placeholders, logged when a set is ticked as is. */
  prefill?: SetTarget[]
  /** This lift has earned one more set this week (see `lib/logic/ramp.ts`); a tap adds it, here and on the plan. */
  rampOffer?: boolean
  /** From the library, when the name is in it: sets the weight step for the sets below (see `incrementFor`). */
  equipment?: Equipment
  /** A machine loaded with bar plates, one each side: it steps like a barbell. */
  plateLoaded?: true
  /** Plates on one sleeve, as on a T-bar row: the plates under the weight are counted on that sleeve. */
  oneSleeve?: true
  /** The lift's own bar from the plan (see `Exercise.bar`), for the plates under the weight (see `plateLine`). */
  bar?: number
  sets: LoggedSet[]
}

export type WorkoutStatus = 'in_progress' | 'done'

export interface Workout {
  id: string
  dayId: string
  dayName: string
  dayType: DayType
  startedAt: string
  finishedAt?: string
  /** Set while the session is paused: when the pause began. See `lib/logic/session-time.ts`. */
  pausedAt?: string
  /** Time spent in earlier pauses, in milliseconds. */
  pausedMs?: number
  status: WorkoutStatus
  entries: WorkoutEntry[]
  /** How it felt, picked at finish: 1 easy, 2 ok, 3 hard, 4 too much. */
  effort?: number
  note?: string
  /**
   * The weigh-in in force when the session was done, filled in when sessions are read for stats
   * (`attachBodyweight`); never stored. Scores bodyweight work and counts it in the weight lifted.
   */
  bodyweight?: number
}

export interface BodyweightLog {
  id: string
  date: string
  /** Local calendar day, YYYY-MM-DD. One log per day; a second one replaces the first. */
  day?: string
  weight: number
}

export interface MeasurementLog {
  id: string
  date: string
  day?: string
  arm?: number
  chest?: number
  waist?: number
}
