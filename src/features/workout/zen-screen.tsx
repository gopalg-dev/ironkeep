import { useFocusEffect, useRouter } from 'expo-router'
import { ArrowLeftRight, Minus, Pause, Play, Plus, X } from 'lucide-react-native'
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'

import { BTN } from '@/components/button-styles'
import { ExerciseThumb } from '@/components/exercise-thumb'
import { IconButton } from '@/components/icon-button'
import { LiftBests } from '@/components/lift-bests'
import { Screen } from '@/components/screen'
import { Segmented } from '@/components/segmented'
import { adjustable, fmtStep, stepValue } from '@/components/stepper'
import { BIG_NUMBER, CAPTION, H3, HERO_FONT_CAP, NUMBER, SECONDARY } from '@/components/typography'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import * as repo from '@/db/repo'
import { useOpenExercise } from '@/features/library/open-exercise'
import { targetOf } from '@/lib/format'
import { plateLine } from '@/lib/logic/plates'
import { barOf, incrementFor, type Steps, stepsOf } from '@/lib/logic/progression'
import { activeMs, elapsedLabel, type Pause as PauseState } from '@/lib/logic/session-time'
import { canAddSet, canComplete, currentSet, shownValue } from '@/lib/logic/sets'
import { fmtSeconds } from '@/lib/logic/units'
import type { Settings, Units, Workout, WorkoutEntry } from '@/lib/types'
import { cn } from '@/lib/utils'
import { LiftPager } from './lift-pager'
import { useNativeSessionChanges } from './session-notifications'
import { SetStrip } from './set-strip'
import { useSessionPersist } from './use-session-persist'
import { useSessionSets } from './use-session-sets'

/**
 * Zen's row of small text buttons, sharing the row's width: tighter than the canvas's small ghost button so Add, Remove
 * and Swap fit one line at 360 wide. The height is a minimum (44, the touch target), so a large font size grows the
 * button instead of cutting its words.
 */
const ZEN_ACTION = 'h-auto min-h-11 grow px-3 shadow-none'

const LEFT_OPTIONS = [
  { value: '0', label: '0' },
  { value: '1', label: '1 to 2' },
  { value: '3', label: '3 or more' },
] as const

/** The clock, once a second: zen shows the time since the last set. */
function useNow(everyMs: number): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), everyMs)
    return () => clearInterval(t)
  }, [everyMs])
  return now
}

/**
 * Zen mode (canvas: Zen mode B): one lift, one set at a time. The lift strip (which lift, read out too), the name and
 * picture, every set's reps in a row of tiles, the set's weight and reps stacked and centred with the steppers under
 * each number, last time as one caption, then Add set, Remove set and Swap; pinned under it all, only the big
 * "Set N done". A sideways swipe moves between lifts. The `/zen` screen, over the session.
 */
export function ZenScreen() {
  const router = useRouter()
  const [loaded, setLoaded] = useState<{ workout: Workout; settings: Settings } | null>(null)
  const reload = useCallback(() => {
    let live = true
    void Promise.all([repo.getActiveWorkout(), repo.getSettings()]).then(([workout, settings]) => {
      if (!live) return
      if (workout) setLoaded({ workout, settings })
      else router.replace('/')
    })
    return () => {
      live = false
    }
  }, [router])
  useNativeSessionChanges(reload)
  useFocusEffect(
    useCallback(() => {
      let live = true
      Promise.all([repo.getActiveWorkout(), repo.getSettings()]).then(([w, s]) => {
        if (!live) return
        if (w) setLoaded({ workout: w, settings: s })
        else router.back()
      })
      return () => {
        live = false
      }
    }, [router]),
  )
  if (!loaded) return <Screen>{null}</Screen>
  return <ZenBody key={loaded.workout.id} workout={loaded.workout} settings={loaded.settings} />
}

function ZenBody({ workout, settings }: { workout: Workout; settings: Settings }) {
  const router = useRouter()
  const openExercise = useOpenExercise()
  const now = useNow(1000)
  const { persist, flush } = useSessionPersist(workout.id)
  const sets = useSessionSets(workout.entries, persist)
  const [pause, setPause] = useState<PauseState>({ pausedAt: workout.pausedAt, pausedMs: workout.pausedMs })
  useEffect(() => {
    setPause({ pausedAt: workout.pausedAt, pausedMs: workout.pausedMs })
  }, [workout.pausedAt, workout.pausedMs])
  // The lift on screen: the first with a set left, until a swipe or "Next lift" says otherwise.
  const [at, setAt] = useState(() =>
    Math.max(
      0,
      sets.entries.findIndex((e) => e.sets.some((s) => !s.done)),
    ),
  )
  // The set on the pad: the first not done, unless a tile was tapped to bring another back (a done one to undo it).
  const [pick, setPick] = useState<{ id: string; index: number } | null>(null)
  // When the last set was ticked here, for "1:24 since set 2".
  const [lastTick, setLastTick] = useState<{ at: number; set: number } | null>(null)
  const steps = stepsOf(settings)
  const units = settings.units
  const paused = Boolean(pause.pausedAt)
  const count = sets.entries.length

  const entry = sets.entries[Math.min(at, count - 1)]
  if (!entry) return <Screen>{null}</Screen>
  const pickedOf = (e: WorkoutEntry) =>
    pick?.id === e.exerciseId && pick.index < e.sets.length ? pick.index : undefined
  const view = liftView(entry, pickedOf(entry))
  const { index, set } = view
  const last = at === count - 1

  const go = (to: number) => {
    setPick(null)
    setAt(Math.max(0, Math.min(count - 1, to)))
  }
  const tick = () => {
    if (!set) return
    setPick(null)
    sets.toggleDone(entry.exerciseId, index)
    if (!set.done) setLastTick({ at: Date.now(), set: index + 1 })
  }
  const finish = async () => {
    await flush()
    router.push('/finish')
  }

  // The clock ticks once a second, so just after a set it can read a moment before the tick: never below zero.
  const since = lastTick
    ? `, ${fmtSeconds(Math.max(0, Math.floor((now.getTime() - lastTick.at) / 1000)))} since set ${lastTick.set}`
    : ''
  const clock = `${elapsedLabel(activeMs({ ...workout, ...pause }, now))}${since}`
  const liftLine = `${workout.dayName}, lift ${at + 1} of ${count}`

  return (
    <Screen
      bar={{
        title: entry.name,
        left: (
          <View className="flex-row items-center gap-2">
            <IconButton
              as={paused ? Play : Pause}
              tone="surface"
              accessibilityLabel={paused ? 'Resume the session' : 'Pause the session'}
              onPress={async () => setPause(await repo.pauseWorkout(workout.id, !paused))}
            />
            <Text className={cn(SECONDARY, NUMBER, 'shrink')} numberOfLines={1}>
              {clock}
            </Text>
          </View>
        ),
        right: <IconButton as={X} tone="surface" accessibilityLabel="Exit zen" onPress={() => router.back()} />,
      }}
      footer={
        view.allDone && view.picked === undefined ? (
          <Button className="h-auto min-h-18 rounded-2xl shadow-none" onPress={last ? finish : () => go(at + 1)}>
            <Text className="text-xl font-bold">{last ? 'Finish workout' : 'Next lift'}</Text>
          </Button>
        ) : (
          <Button
            className="h-auto min-h-18 rounded-2xl shadow-none"
            disabled={!set?.done && !canComplete(entry, entry.sets, index)}
            onPress={tick}
          >
            <Text className="text-xl font-bold">{set?.done ? `Undo set ${index + 1}` : `Set ${index + 1} done`}</Text>
          </Button>
        )
      }
    >
      <View className="min-h-11" />
      {/* The lifts of the session: done, this one, to come. */}
      <View className="mt-3 flex-row gap-1.5" accessibilityRole="progressbar" accessibilityLabel={liftLine}>
        {sets.entries.map((e, i) => (
          <View
            key={e.exerciseId}
            className={cn(
              'h-1 flex-1 rounded-sm',
              i === at ? 'bg-foreground' : e.sets.every((s) => s.done) ? 'bg-success' : 'bg-border',
            )}
          />
        ))}
      </View>
      <LiftPager at={at} ids={sets.entries.map((e) => e.exerciseId)} onChange={go}>
        {(i) => {
          const e = sets.entries[i]
          if (!e) return null
          return (
            <LiftPage
              entry={e}
              view={i === at ? view : liftView(e, undefined)}
              units={units}
              steps={steps}
              gymBar={barOf(settings)}
              sets={sets}
              onPick={(n) => setPick({ id: e.exerciseId, index: n })}
              onSwap={() => void flush().then(() => router.push({ pathname: '/swap', params: { id: e.exerciseId } }))}
              onAcceptRamp={async () => {
                await flush()
                const updated = await repo.acceptRamp(workout.id, e.exerciseId)
                sets.setEntries((current) => current.map((c) => (c.exerciseId === updated.exerciseId ? updated : c)))
              }}
              onOpenExercise={openExercise(e.name)}
            />
          )
        }}
      </LiftPager>
    </Screen>
  )
}

type LiftView = ReturnType<typeof liftView>

/** What zen shows of one lift: the set on the pad (the first open, or a tapped one) and its weight and reps. */
function liftView(entry: WorkoutEntry, picked: number | undefined) {
  const open = currentSet(entry.sets)
  const index = picked ?? open ?? entry.sets.length - 1
  const timed = entry.loadType === 'time'
  return {
    picked,
    index,
    set: entry.sets[index],
    allDone: open === undefined,
    timed,
    weighted: entry.loadType === 'weight',
    weight: shownValue(entry, entry.sets, index, 'weight', 0),
    reps: shownValue(entry, entry.sets, index, timed ? 'seconds' : 'reps', entry.repMin),
  }
}

/**
 * One lift's page of zen: its name and picture, the set tiles, the weight and reps pads (or, once every set of a weight
 * lift is done, how many reps were left), last time, and Add set, Remove set and Swap.
 */
function LiftPage({
  entry,
  view,
  units,
  steps,
  gymBar,
  sets,
  onPick,
  onSwap,
  onAcceptRamp,
  onOpenExercise,
}: {
  entry: WorkoutEntry
  view: LiftView
  units: Units
  steps: Steps
  /** What the user's barbell weights hold (see `barOf`), for the plates under the weight. */
  gymBar: number | undefined
  sets: ReturnType<typeof useSessionSets>
  onPick: (index: number) => void
  onSwap: () => void
  onAcceptRamp: () => void
  onOpenExercise: (() => void) | undefined
}) {
  const { index, set, timed, weighted, weight, reps } = view
  const repsLabel = timed ? 'Seconds' : `Reps, ${targetOf(entry)}`
  // Once every set of a weight lift is done, the last thing to say is how many reps were left.
  const askLeft = view.allDone && weighted && view.picked === undefined
  return (
    <>
      <View className="mt-4 flex-row items-center justify-between gap-4">
        <View className="shrink gap-1">
          <Text accessibilityRole="header" className="text-3xl font-condensed-semibold leading-9 text-foreground">
            {entry.name}
          </Text>
          {entry.intent === 'maintain' ? <Text className={CAPTION}>Maintain</Text> : null}
        </View>
        <ExerciseThumb name={entry.name} className="size-14 rounded-lg" onPress={onOpenExercise} />
      </View>
      <SetStrip entry={entry} current={index} units={units} onPick={onPick} />
      {askLeft ? (
        <View className="mt-4 gap-2 rounded-xl bg-card p-4">
          <Text className={H3}>Reps left in the tank on the last set?</Text>
          <Segmented
            options={LEFT_OPTIONS}
            value={set?.left === undefined ? '' : String(set.left)}
            onChange={(v) => sets.changeSet(entry.exerciseId, entry.sets.length - 1, { left: Number(v) })}
            accessibilityLabel={`Reps left on set ${entry.sets.length}`}
          />
        </View>
      ) : (
        <>
          {weighted ? (
            <Pad
              label="Weight"
              value={weight.value}
              unit={units}
              muted={!weight.own}
              note={plateLine(entry, weight.value, units, steps, gymBar)}
              step={incrementFor(units, entry.equipment, steps, entry.plateLoaded)}
              onChange={(v) => sets.changeSet(entry.exerciseId, index, { weight: v })}
              lessLabel="Less weight"
              moreLabel="More weight"
              className="mt-3"
            />
          ) : null}
          <Pad
            label={repsLabel}
            value={reps.value}
            muted={!reps.own}
            step={timed ? 5 : 1}
            onChange={(v) => sets.changeSet(entry.exerciseId, index, timed ? { seconds: v } : { reps: v })}
            lessLabel={timed ? 'Fewer seconds' : 'Fewer reps'}
            moreLabel={timed ? 'More seconds' : 'More reps'}
            className={weighted ? 'mt-2' : 'mt-3'}
          />
        </>
      )}
      {entry.hint ? <Text className={cn(CAPTION, NUMBER, 'mt-3 text-center')}>{entry.hint}</Text> : null}
      <LiftBests entry={entry} units={units} centred />
      {/* At a large font size the buttons wrap to more lines rather than cut their words. */}
      <View className="mt-3 flex-row flex-wrap gap-2">
        <Button
          variant="ghost"
          className={ZEN_ACTION}
          disabled={!canAddSet(entry.sets)}
          onPress={() => sets.addSet(entry.exerciseId)}
        >
          <Text>Add a set</Text>
        </Button>
        {entry.sets.length > 1 && !entry.sets[entry.sets.length - 1]?.done ? (
          <Button
            variant="ghost"
            className={ZEN_ACTION}
            accessibilityLabel={`Remove last set, set ${entry.sets.length}`}
            onPress={() => sets.removeSet(entry.exerciseId)}
          >
            <Text>Remove last set</Text>
          </Button>
        ) : null}
        {entry.rampOffer ? (
          <Button variant="ghost" className={ZEN_ACTION} onPress={onAcceptRamp}>
            <Text>+1 set to plan</Text>
          </Button>
        ) : null}
        <Button variant="ghost" className={ZEN_ACTION} accessibilityLabel={`Swap ${entry.name}`} onPress={onSwap}>
          <Icon as={ArrowLeftRight} className="size-4 text-foreground" />
          <Text>Swap</Text>
        </Button>
      </View>
    </>
  )
}

/** One stacked pad of zen: the label, the big number, less and more under it, all centred. */
function Pad({
  label,
  value,
  unit,
  muted,
  note,
  step,
  onChange,
  lessLabel,
  moreLabel,
  className,
}: {
  label: string
  value: number
  unit?: string
  muted: boolean
  /** A line under the number: the plates a side (see `plateLine`). */
  note?: string
  step: number
  onChange: (value: number) => void
  lessLabel: string
  moreLabel: string
  className?: string
}) {
  const less = () => onChange(stepValue(value, -step))
  const more = () => onChange(stepValue(value, step))
  return (
    <View
      {...adjustable({ label, value, unit, note, onLess: less, onMore: more })}
      className={cn('items-center gap-1 rounded-xl bg-card px-4 pt-3 pb-3', className)}
    >
      <Text className={CAPTION}>{label}</Text>
      <View className="flex-row items-baseline">
        <Text maxFontSizeMultiplier={HERO_FONT_CAP} className={cn(BIG_NUMBER, muted && 'text-muted-foreground')}>
          {fmtStep(value)}
        </Text>
        {unit ? <Text className="ml-1 text-xl font-semibold text-muted-foreground">{unit}</Text> : null}
      </View>
      {note ? <Text className={cn(CAPTION, NUMBER, 'mb-1 text-center')}>{note}</Text> : null}
      {/* Two buttons across the whole pad, a centimetre high (NN/g's comfortable target): a thumb mid-set should not have to aim. */}
      <View className="w-full flex-row gap-2">
        <Button
          variant="secondary"
          className={cn(BTN, 'min-h-16 flex-1')}
          accessibilityLabel={lessLabel}
          onPress={less}
        >
          <Icon as={Minus} strokeWidth={2} className="size-6 text-foreground" />
        </Button>
        <Button
          variant="secondary"
          className={cn(BTN, 'min-h-16 flex-1')}
          accessibilityLabel={moreLabel}
          onPress={more}
        >
          <Icon as={Plus} strokeWidth={2} className="size-6 text-foreground" />
        </Button>
      </View>
    </View>
  )
}
