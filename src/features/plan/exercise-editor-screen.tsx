import { useLocalSearchParams, useRouter } from 'expo-router'
import { BookOpen, Check, ChevronDown, Minus, Plus, Trash2, X } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { z } from 'zod'

import { BTN, BTN_DANGER, BTN_GHOST, BTN_GHOST_TEXT, BTN_SM2, BTN_SM2_TEXT, BTN_TEXT } from '@/components/button-styles'
import { ChipChoices, Chips } from '@/components/chip'
import { Dialog } from '@/components/dialog'
import { ExerciseThumb } from '@/components/exercise-thumb'
import { IconButton } from '@/components/icon-button'
import { INPUT } from '@/components/input-styles'
import { LibraryPicker } from '@/components/library-picker'
import { Group, Row, RowBody, RowSub, RowTitle } from '@/components/row'
import { Segmented } from '@/components/segmented'
import { SheetHeader, SheetScroll } from '@/components/sheet'
import { BODY, CAPTION, H2, NUMBER } from '@/components/typography'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Input } from '@/components/ui/input'
import { Text } from '@/components/ui/text'
import * as repo from '@/db/repo'
import { LOAD_LABEL } from '@/lib/format'
import { EQUIPMENT_LABEL, findLibrary, findLibraryByName, type LibraryRow, searchLibrary } from '@/lib/library'
import { LIBRARY } from '@/lib/library-data'
import { sameLiftAs } from '@/lib/logic/lift-intent'
import { MUSCLE_BY_DAY } from '@/lib/logic/plan-sheet'
import { barOf, plateBase, readBar } from '@/lib/logic/progression'
import { MAX_SETS, MIN_SETS } from '@/lib/logic/sets'
import { MUSCLE_LABEL, MUSCLES, plannedSetsFor } from '@/lib/logic/stats'
import {
  type Exercise,
  type LiftIntent,
  type LoadType,
  MAX_EXERCISES_PER_DAY,
  type Muscle,
  type Plan,
  type PlanDay,
  type Settings,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { TodaySyncDialog, touchesToday } from './today-sync-dialog'

const INTENT_OPTIONS = [
  { value: 'progress', label: 'Progress' },
  { value: 'maintain', label: 'Maintain' },
] as const

const MUSCLE_CHOICES = MUSCLES.map((value) => ({ value, label: MUSCLE_LABEL[value] }))
const LOAD_OPTIONS = (['weight', 'bodyweight', 'time'] as const).map((value) => ({ value, label: LOAD_LABEL[value] }))

/** How many library names show under the box while typing. */
const SUGGESTIONS = 5

/** A field that is not a text box (the sets' steppers, the muscle) wears the Input's outline, so it reads as a field. */
const FIELD =
  'min-h-14 flex-row items-center justify-between gap-3 rounded-xl border border-outline bg-background pr-2 pl-4'
/** A label over a field, as the web's: Name, Type, Note. */
const FIELD_LABEL = 'px-1 text-base font-medium text-muted-foreground'
const VALUE = 'text-lg font-semibold text-foreground'

/**
 * The exercise editor (canvas: Plan, exercise editor): the name with the library's suggestions, sets, the rep range,
 * the type, a weight lift's empty bar, the muscle, a note and the alternates. Opened for a lift of a day,
 * or with no lift to add one at the end of the day. The `/edit-exercise` sheet.
 */
const editorParams = z.object({ day: z.string(), id: z.string().optional(), library: z.string().optional() })

export function ExerciseEditorScreen() {
  const router = useRouter()
  const params = editorParams.safeParse(useLocalSearchParams())
  const { day: dayId, id, library } = params.data ?? {}
  const preset = !id && library ? findLibrary(LIBRARY, library) : undefined
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState<{
    day: PlanDay
    exercise: Exercise | null
    others: Exercise[]
    settings: Settings
  } | null>(null)
  useEffect(() => {
    let live = true
    Promise.all([repo.getPlan(), repo.getSettings()])
      .then(([plan, settings]) => {
        const day = plan.days.find((d) => d.id === dayId)
        if (!live) return
        if (!day) return setFailed(true)
        const exercise = day.exercises.find((e) => e.id === id) ?? null
        if (id && !exercise) return setFailed(true)
        const others = plan.days.flatMap((d) => d.exercises.filter((e) => d.id !== day.id || e.id !== exercise?.id))
        setLoaded({ day, exercise, others, settings })
      })
      .catch(() => {
        if (live) setFailed(true)
      })
    return () => {
      live = false
    }
  }, [dayId, id])
  if (failed || !params.success || (library && !preset))
    return (
      <SheetScroll>
        <Text>Exercise unavailable</Text>
      </SheetScroll>
    )
  if (!loaded) return null
  return (
    <EditorForm
      key={`${loaded.day.id}:${loaded.exercise?.id ?? preset?.id ?? 'new'}`}
      {...loaded}
      preset={preset}
      onDone={() => router.back()}
    />
  )
}

function EditorForm({
  day,
  exercise,
  preset,
  others,
  settings,
  onDone,
}: {
  day: PlanDay
  exercise: Exercise | null
  preset?: LibraryRow
  /** Every other line of the plan: the same lift on another day lends this one its goal and its bar. */
  others: Exercise[]
  settings: Settings
  onDone: () => void
}) {
  // What the form opens with, to tell edits not yet saved.
  const initial = exercise ?? preset
  const start = {
    name: initial?.name ?? '',
    sets: initial?.sets ?? 3,
    repMin: String(initial?.repMin ?? 8),
    repMax: String(initial?.repMax ?? 12),
    loadType: initial?.loadType ?? 'weight',
    intent: exercise?.intent ?? 'progress',
    muscle: initial?.muscle ?? MUSCLE_BY_DAY[day.type],
    note: exercise?.note ?? '',
    alternates: exercise?.alternates ?? [],
  } satisfies Record<string, unknown>
  const [name, setName] = useState(start.name)
  const [typing, setTyping] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [sets, setSets] = useState(start.sets)
  const [repMin, setRepMin] = useState(start.repMin)
  const [repMax, setRepMax] = useState(start.repMax)
  const [loadType, setLoadType] = useState<LoadType>(start.loadType)
  /** The goal as picked here; null until it is, while it shows the same lift's (see `sameLiftAs`). */
  const [intentChoice, setIntentChoice] = useState<LiftIntent | null>(null)
  const [muscle, setMuscle] = useState<Muscle>(start.muscle)
  const [muscleOpen, setMuscleOpen] = useState(false)
  /** The bar as typed; null until the field is touched, while it shows the same lift's own bar. */
  const [barText, setBarText] = useState<string | null>(null)
  const [note, setNote] = useState(start.note)
  const [alternates, setAlternates] = useState<string[]>(start.alternates)
  const [adding, setAdding] = useState('')
  const [busy, setBusy] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [ask, setAsk] = useState<{ dayName: string; exerciseName?: string } | null>(null)
  const known = findLibraryByName(LIBRARY, name)
  const same = sameLiftAs({ name, loadType }, exercise, others)
  const intent = intentChoice ?? same?.intent ?? 'progress'
  const unsaved =
    name !== start.name ||
    sets !== start.sets ||
    repMin !== start.repMin ||
    repMax !== start.repMax ||
    loadType !== start.loadType ||
    intent !== start.intent ||
    muscle !== start.muscle ||
    barText !== null ||
    note !== start.note ||
    alternates.join(', ') !== start.alternates.join(', ') ||
    adding.trim() !== ''

  const suggestions =
    typing && name.trim().length > 1 ? searchLibrary({ query: name.trim() }, LIBRARY).slice(0, SUGGESTIONS) : []
  const low = Number(repMin)
  const high = Number(repMax)
  // The bar field is for a lift on a barbell's two sleeves. Untouched, it shows the same lift's bar (see
  // `sameLiftAs`); blank, the hint is what the lift follows from Settings.
  const onBar = loadType === 'weight' && known?.equipment === 'barbell' && known.oneSleeve !== true
  const followed = plateBase({ loadType: 'weight', muscle }, { equipment: 'barbell' }, barOf(settings))
  const bar = barText === null ? null : readBar(barText, settings.units)
  const valid = name.trim().length > 0 && sets >= 1 && low >= 1 && high >= low && (!onBar || bar?.ok !== false)
  const unit = loadType === 'time' ? 'seconds' : 'reps'
  const capped = settings.trainingAge === 'under1' && sets > plannedSetsFor(sets, 'under1')

  /** A lift taken from the library brings its muscle, its type, and the sets and range it is usually done for. */
  function take(lib: LibraryRow) {
    setName(lib.name)
    setTyping(false)
    setMuscle(lib.muscle)
    setLoadType(lib.loadType)
    setSets(lib.sets)
    setRepMin(String(lib.repMin))
    setRepMax(String(lib.repMax))
  }

  /**
   * The bar the lift keeps: the same lift's (see `sameLiftAs`) until the field is touched, none off weights. Typed
   * blank, it follows Settings; 0 is plates only.
   */
  function keptBar(): number | undefined {
    if (loadType !== 'weight') return undefined
    if (!onBar || bar === null || !bar.ok) return same?.bar
    return bar.bar
  }

  /** After a change to the day: when it is the day being trained, ask about today's session; else done. */
  async function after(exerciseName?: string) {
    if (await touchesToday(day.id)) setAsk({ dayName: day.name, exerciseName })
    else onDone()
  }

  async function afterPlanChange(before: Plan, next: Plan, exerciseName: string) {
    const activeId = await repo.activeDayId()
    const oldDay = before.days.find((d) => d.id === activeId)
    const activeDay = next.days.find((d) => d.id === activeId)
    if (activeDay && (activeId === day.id || JSON.stringify(oldDay) !== JSON.stringify(activeDay))) {
      setAsk({ dayName: activeDay.name, exerciseName })
    } else onDone()
  }

  async function save() {
    if (!valid || busy) return
    setBusy(true)
    try {
      const fields = {
        name: name.trim(),
        sets,
        repMin: low,
        repMax: high,
        loadType,
        muscle,
        // Unpicked and with no same lift to follow, a line leaves its goal unset: it then changes no other day's.
        intent: intentChoice ?? same?.intent,
        note: note.trim() || undefined,
        alternates,
        bar: keptBar(),
      }
      const before = await repo.getPlan()
      const next = exercise
        ? await repo.updateExercise(day.id, exercise.id, fields)
        : await repo.addExercise(day.id, fields)
      await afterPlanChange(before, next, fields.name)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!exercise || busy) return
    setBusy(true)
    try {
      await repo.removeExercise(day.id, exercise.id)
      setRemoveOpen(false)
      await after(exercise.name)
    } finally {
      setBusy(false)
    }
  }

  /** Swaps the lift for one of its alternates, on the plan; the old name becomes an alternate. */
  async function swapTo(alt: string) {
    if (!exercise || busy) return
    setBusy(true)
    try {
      const before = await repo.getPlan()
      const next = await repo.swapExercise(day.id, exercise.id, alt)
      await afterPlanChange(before, next, alt)
    } finally {
      setBusy(false)
    }
  }

  const addAlternate = () => {
    const v = adding.trim()
    if (v && !alternates.includes(v)) setAlternates([...alternates, v])
    setAdding('')
  }

  // One row, as the web's footer: Remove on the left, Save taking the rest, so the pinned footer stays one button tall.
  // When a large font size leaves Save too little room for its words, it wraps whole onto its own line above Remove
  // instead of breaking "Save changes" over two lines.
  const footer = (
    <View className="flex-row flex-wrap-reverse items-center gap-2">
      {exercise ? (
        <Button
          variant="ghost"
          className={cn(BTN, 'px-3')}
          accessibilityLabel="Remove from day"
          onPress={() => setRemoveOpen(true)}
        >
          <Icon as={Trash2} className="size-4.5 text-destructive" />
          <Text className="text-lg font-semibold text-destructive">Remove</Text>
        </Button>
      ) : null}
      <Button
        className={cn(BTN, 'grow')}
        disabled={!valid || busy || (!exercise && day.exercises.length >= MAX_EXERCISES_PER_DAY)}
        onPress={save}
      >
        <Icon as={Check} className="size-4.5 text-primary-foreground" />
        <Text className={BTN_TEXT}>{exercise ? 'Save changes' : 'Add to day'}</Text>
      </Button>
    </View>
  )

  return (
    <SheetScroll footer={footer} unsaved={unsaved && !busy}>
      <SheetHeader title={exercise ? exercise.name : preset ? `Add to ${day.name}` : 'New exercise'} />
      <LibraryPicker open={libraryOpen} onClose={() => setLibraryOpen(false)} onPick={take} />
      <View className="gap-2">
        {/* As on the web: the label, and the way into the library beside it. */}
        <View className="flex-row items-center justify-between gap-3">
          <Text className={FIELD_LABEL}>Name</Text>
          <Button variant="ghost" className={cn(BTN_SM2, '-mr-2 px-2')} onPress={() => setLibraryOpen(true)}>
            <Icon as={BookOpen} className="size-4.5 text-muted-foreground" />
            <Text className={cn(BTN_SM2_TEXT, 'text-muted-foreground')}>Pick from library</Text>
          </Button>
        </View>
        {/* The web's plain name field, with the library's picture of the lift at its right end when the library
            knows the name; the text stops short of the picture rather than running under it. */}
        <View className="justify-center">
          <Input
            value={name}
            onChangeText={(v) => {
              setName(v)
              setTyping(true)
            }}
            onBlur={() => setTyping(false)}
            placeholder="Barbell Bench Press"
            accessibilityLabel="Exercise name"
            maxLength={80}
            autoCorrect={false}
            className={cn(INPUT, 'font-medium', known && 'pr-16')}
          />
          {known ? (
            <View pointerEvents="none" className="absolute right-2">
              <ExerciseThumb name={known.name} />
            </View>
          ) : null}
        </View>
        {suggestions.length > 0 ? (
          <Group>
            {suggestions.map((s) => {
              const kind = `${MUSCLE_LABEL[s.muscle]}, ${EQUIPMENT_LABEL[s.equipment].toLowerCase()}`
              return (
                <Row key={s.id} accessibilityLabel={`Use ${s.name}`} onPress={() => take(s)}>
                  <ExerciseThumb name={s.name} />
                  <RowBody>
                    <RowTitle>{s.name}</RowTitle>
                    <RowSub>{kind}</RowSub>
                  </RowBody>
                </Row>
              )
            })}
          </Group>
        ) : null}
      </View>
      <View className="gap-2">
        <Text className={FIELD_LABEL}>Sets</Text>
        {/* An outlined box like every field here, the number and its steppers in it, as the web's number field. For a
            screen reader it is one adjustable control, as the workout's set pad: it reads "Sets, 4" and a swipe up or
            down steps it, saying the new number; the two buttons stay for touch. */}
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Sets"
          accessibilityValue={{ min: MIN_SETS, max: MAX_SETS, now: sets, text: String(sets) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'increment') setSets((n) => Math.min(MAX_SETS, n + 1))
            if (e.nativeEvent.actionName === 'decrement') setSets((n) => Math.max(MIN_SETS, n - 1))
          }}
          className={FIELD}
        >
          <Text className={cn(VALUE, NUMBER)}>{sets}</Text>
          <View className="flex-row items-center gap-2">
            <IconButton
              as={Minus}
              size="sm"
              accessibilityLabel="Fewer sets"
              disabled={sets <= MIN_SETS}
              onPress={() => setSets((n) => Math.max(MIN_SETS, n - 1))}
            />
            <IconButton
              as={Plus}
              size="sm"
              accessibilityLabel="More sets"
              disabled={sets >= MAX_SETS}
              onPress={() => setSets((n) => Math.min(MAX_SETS, n + 1))}
            />
          </View>
        </View>
        {capped ? (
          <Text
            className={cn(CAPTION, 'px-1')}
          >{`Capped at ${plannedSetsFor(sets, 'under1')} a session while under a year.`}</Text>
        ) : null}
      </View>
      {/* The range as the web words it: the low and the high end, each with its unit, each a plain Input. */}
      <View className="flex-row gap-2">
        <View className="flex-1 gap-2">
          <Text className={FIELD_LABEL}>{`Low, ${unit}`}</Text>
          <Input
            value={repMin}
            onChangeText={setRepMin}
            keyboardType="number-pad"
            accessibilityLabel={`Low ${unit}`}
            maxLength={3}
            className={cn(INPUT, NUMBER, 'font-semibold')}
          />
        </View>
        <View className="flex-1 gap-2">
          <Text className={FIELD_LABEL}>{`High, ${unit}`}</Text>
          <Input
            value={repMax}
            onChangeText={setRepMax}
            keyboardType="number-pad"
            accessibilityLabel={`High ${unit}`}
            maxLength={3}
            className={cn(INPUT, NUMBER, 'font-semibold')}
          />
        </View>
      </View>
      <View className="gap-2">
        <Text className={FIELD_LABEL}>Type</Text>
        <Segmented options={LOAD_OPTIONS} value={loadType} onChange={setLoadType} accessibilityLabel="Type" />
      </View>
      {onBar ? (
        // As wide as the Low and High fields above.
        <View className="w-1/2 gap-2 pr-1">
          <Text className={FIELD_LABEL}>{`Empty bar, ${settings.units}`}</Text>
          <Input
            value={barText ?? (same?.bar === undefined ? '' : String(same.bar))}
            placeholder={followed === undefined ? undefined : String(followed)}
            onChangeText={setBarText}
            keyboardType="decimal-pad"
            accessibilityLabel={`Empty bar, ${settings.units}`}
            maxLength={5}
            className={cn(INPUT, NUMBER, 'font-semibold')}
          />
        </View>
      ) : null}
      <View className="gap-2">
        <Text className={FIELD_LABEL}>{preset ? 'Plan muscle group' : 'Muscle'}</Text>
        {/* A select, as the web's: the value in an outlined box with the chevron that opens the choices. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Muscle, ${MUSCLE_LABEL[muscle]}`}
          accessibilityState={{ expanded: muscleOpen }}
          onPress={() => setMuscleOpen((v) => !v)}
          className={FIELD}
        >
          <Text className={VALUE}>{MUSCLE_LABEL[muscle]}</Text>
          <Icon as={ChevronDown} className={cn('size-5 text-muted-foreground', muscleOpen && 'rotate-180')} />
        </Pressable>
        {muscleOpen ? (
          <Chips>
            <ChipChoices
              options={MUSCLE_CHOICES}
              value={muscle}
              onChange={(m) => {
                setMuscle(m)
                setMuscleOpen(false)
              }}
              accessibilityLabel="Muscle"
            />
          </Chips>
        ) : null}
      </View>
      <View className="gap-2">
        <Text className={FIELD_LABEL}>Training goal</Text>
        <Segmented
          options={INTENT_OPTIONS}
          value={intent}
          onChange={setIntentChoice}
          accessibilityLabel="Training goal"
        />
      </View>
      <View className="gap-2">
        <Text className={FIELD_LABEL}>Note</Text>
        {/* Several lines, as the web's text area: a cue runs past one line, and one line showed only its end. */}
        <Input
          value={note}
          onChangeText={setNote}
          placeholder="Cues, depth, tempo"
          accessibilityLabel="Note"
          maxLength={200}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          className={cn(INPUT, 'min-h-24 py-3 font-normal')}
        />
      </View>
      <View className="gap-2">
        <Text className={FIELD_LABEL}>Alternates</Text>
        {alternates.length > 0 ? (
          <Group>
            {alternates.map((alt) => {
              const lib = findLibraryByName(LIBRARY, alt)
              return (
                <Row key={alt} className="pr-2">
                  <RowBody>
                    <RowTitle>{alt}</RowTitle>
                    <RowSub>
                      {lib ? `${MUSCLE_LABEL[lib.muscle]}, ${EQUIPMENT_LABEL[lib.equipment].toLowerCase()}` : 'Custom'}
                    </RowSub>
                  </RowBody>
                  {/* Swaps the lift on the plan for this one, as the web's "Use this": a button, never a tap on the name. */}
                  {exercise ? (
                    <Button
                      variant="secondary"
                      className={BTN_SM2}
                      disabled={busy}
                      accessibilityLabel={`Use this, ${alt}`}
                      onPress={() => swapTo(alt)}
                    >
                      <Text className={cn(BTN_SM2_TEXT, 'text-foreground')}>Use this</Text>
                    </Button>
                  ) : null}
                  <IconButton
                    as={X}
                    size="sm"
                    tone="ghost"
                    accessibilityLabel={`Remove ${alt}`}
                    onPress={() => setAlternates(alternates.filter((a) => a !== alt))}
                  />
                </Row>
              )
            })}
          </Group>
        ) : null}
        <View className="flex-row items-center gap-2">
          <Input
            value={adding}
            onChangeText={setAdding}
            placeholder="Add an alternate"
            accessibilityLabel="New alternate"
            maxLength={80}
            returnKeyType="done"
            onSubmitEditing={addAlternate}
            className={cn(INPUT, 'w-auto flex-1 font-medium')}
          />
          <Button variant="secondary" className={cn(BTN, 'px-5')} disabled={!adding.trim()} onPress={addAlternate}>
            <Text className={cn(BTN_TEXT, 'text-foreground')}>Add</Text>
          </Button>
        </View>
      </View>
      {exercise ? (
        <Dialog open={removeOpen} onClose={() => setRemoveOpen(false)}>
          <View className="gap-1">
            <Text accessibilityRole="header" className={H2}>{`Remove ${exercise.name} from ${day.name}?`}</Text>
            <Text className={cn(BODY, 'text-muted-foreground')}>
              {`It leaves the plan from the next workout on. Sessions already logged keep it.${day.exercises.length <= 1 ? ` ${day.name} then has no lifts until you add one.` : ''}`}
            </Text>
          </View>
          <View className="gap-2">
            <Button variant="destructive" className={cn(BTN, BTN_DANGER)} disabled={busy} onPress={remove}>
              <Icon as={Trash2} className="size-4.5 text-white" />
              <Text className={cn(BTN_TEXT, 'text-white')}>Remove</Text>
            </Button>
            <Button variant="ghost" className={BTN_GHOST} onPress={() => setRemoveOpen(false)}>
              <Text className={BTN_GHOST_TEXT}>Keep it</Text>
            </Button>
          </View>
        </Dialog>
      ) : null}
      <TodaySyncDialog
        ask={ask}
        onClose={() => {
          setAsk(null)
          onDone()
        }}
      />
    </SheetScroll>
  )
}
