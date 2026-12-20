import { useLocalSearchParams, useRouter } from 'expo-router'
import { Angry, ArrowLeft, CircleCheckBig, Frown, type LucideIcon, Meh, Smile } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { BTN, BTN_GHOST, BTN_GHOST_TEXT, BTN_TEXT } from '@/components/button-styles'
import { INPUT } from '@/components/input-styles'
import { Segmented } from '@/components/segmented'
import { SheetHeader, SheetScroll } from '@/components/sheet'
import { BODY, NUMBER } from '@/components/typography'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Input } from '@/components/ui/input'
import { Text } from '@/components/ui/text'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import * as repo from '@/db/repo'
import { sessionTiming } from '@/db/session-clock'
import { EFFORT_LABEL, EFFORTS, type Effort } from '@/lib/logic/effort'
import { activeMinutes, finishTiming } from '@/lib/logic/session-time'
import type { Workout } from '@/lib/types'
import { useLargeText } from '@/lib/use-large-text'
import { cn } from '@/lib/utils'
import { FinishTime } from './finish-time'
import { setLastSummary } from './last-summary'

const FACE: Record<Effort, LucideIcon> = { 1: Smile, 2: Meh, 3: Frown, 4: Angry }

/**
 * How the session felt, asked at Finish (canvas: Workout, finish check-in). With sets left unticked it
 * says they will not count and offers to keep going; with every set ticked it only asks. The body of
 * the `/finish` sheet: it finishes the session and hands the summary to the `/summary` sheet.
 */
export function FinishScreen() {
  const router = useRouter()
  const params = useLocalSearchParams()
  const [earlier, setEarlier] = useState(params.mode === 'earlier')
  const [end, setEnd] = useState<Date | null>(null)
  const [timeChanged, setTimeChanged] = useState(false)
  const [pauses, setPauses] = useState<[number, number][]>([])
  const [error, setError] = useState('')
  const large = useLargeText()
  const [workout, setWorkout] = useState<Workout | null>(null)
  const [effort, setEffort] = useState<Effort | undefined>(undefined)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let live = true
    repo
      .getActiveWorkout()
      .then(async (w) => {
        if (!w || (params.session !== undefined && w.id !== params.session)) {
          if (live) router.back()
          return
        }
        const timing = await sessionTiming(w, Date.now())
        if (!live) return
        setPauses(timing.pauses)
        if (timing.lastSet !== undefined) setEnd(new Date(timing.lastSet))
        setWorkout(w)
      })
      .catch(() => setError('Could not open this workout.'))
    return () => {
      live = false
    }
  }, [params.session, router])

  const total = workout?.entries.reduce((n, e) => n + e.sets.length, 0) ?? 0
  const unticked = workout?.entries.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0) ?? 0

  const invalid = end && workout && (end.getTime() < Date.parse(workout.startedAt) || end.getTime() > Date.now())
  const canFinish = workout && total > unticked && !busy && (!earlier || (end && !invalid))
  const preview =
    earlier && workout && end && !invalid
      ? activeMinutes(
          { ...finishTiming(workout, end.getTime(), Date.now(), pauses), startedAt: workout.startedAt },
          end,
        )
      : null
  async function finish(extra: { effort?: number; note?: string }) {
    if (!workout || !canFinish) return
    setBusy(true)
    try {
      const res = await repo.finishWorkout(workout.id, { ...extra, endedAt: earlier ? end?.getTime() : undefined })
      if (res.summary) {
        setLastSummary({ summary: res.summary, minutes: res.minutes ?? 0 })
        router.replace('/summary')
      } else {
        router.back()
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not finish this workout.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <SheetScroll
      unsaved={!busy && (effort !== undefined || note.trim() !== '' || (earlier && timeChanged))}
      footer={
        <View className="gap-2">
          <Button
            className={BTN}
            disabled={!canFinish}
            onPress={() => finish({ effort, note: note.trim() || undefined })}
          >
            <Icon as={CircleCheckBig} className="size-4.5 text-primary-foreground" />
            <Text className={BTN_TEXT}>Save and finish</Text>
          </Button>
          {unticked > 0 ? (
            <Button variant="ghost" className={BTN_GHOST} onPress={() => router.back()}>
              <Icon as={ArrowLeft} className="size-4.5 text-foreground" />
              <Text className={BTN_GHOST_TEXT}>Keep going</Text>
            </Button>
          ) : (
            <Button variant="ghost" className={BTN_GHOST} disabled={!canFinish} onPress={() => finish({})}>
              <Text className={BTN_GHOST_TEXT}>Skip</Text>
            </Button>
          )}
        </View>
      }
    >
      <SheetHeader title="How did it go?" />
      <Segmented
        accessibilityLabel="Finish time"
        options={[
          { value: 'now', label: 'Finish now' },
          { value: 'earlier', label: 'Finish earlier' },
        ]}
        value={earlier ? 'earlier' : 'now'}
        onChange={(mode) => setEarlier(mode === 'earlier')}
      />
      {earlier && workout ? (
        <FinishTime
          start={workout.startedAt}
          value={end}
          onChange={(value) => {
            setEnd(value)
            setTimeChanged(true)
          }}
        />
      ) : null}
      {preview !== null ? <Text className={BODY}>{`Duration \u00b7 ${preview} min`}</Text> : null}
      {earlier && invalid ? (
        <Text className="text-destructive">Finish time must be between the start and now.</Text>
      ) : null}
      {error ? <Text className="text-destructive">{error}</Text> : null}
      <ToggleGroup
        type="single"
        value={effort === undefined ? undefined : String(effort)}
        onValueChange={(next) => setEffort(EFFORTS.find((e) => String(e) === next))}
        accessibilityLabel="Effort"
        // Four to a line; two at a large font size, so a label keeps whole words.
        className={cn('gap-2', large && 'flex-wrap')}
      >
        {EFFORTS.map((e) => {
          const on = e === effort
          return (
            <ToggleGroupItem
              key={e}
              value={String(e)}
              className={cn(
                'h-auto min-h-19 shrink flex-col gap-1.5 rounded-lg px-1 py-2',
                large ? 'grow basis-2/5' : 'flex-1',
                on ? 'bg-primary' : 'bg-secondary',
              )}
            >
              <Icon
                as={FACE[e]}
                strokeWidth={1.75}
                className={cn('size-6.5', on ? 'text-primary-foreground' : 'text-foreground')}
              />
              <Text className={cn('text-center text-sm font-bold', on ? 'text-primary-foreground' : 'text-foreground')}>
                {EFFORT_LABEL[e]}
              </Text>
            </ToggleGroupItem>
          )
        })}
      </ToggleGroup>
      <Input
        value={note}
        onChangeText={setNote}
        placeholder="Note"
        accessibilityLabel="Session note"
        maxLength={200}
        multiline
        textAlignVertical="top"
        className={cn(INPUT, 'min-h-18 pt-3.5 font-medium')}
      />
      {unticked > 0 ? (
        <Text className={BODY}>
          <Text className={cn(BODY, NUMBER, 'font-bold')}>{`${unticked} of ${total}`}</Text>
          {` ${total === 1 ? 'set is' : 'sets are'} not ticked. ${unticked === 1 ? "It won't" : "They won't"} count.`}
        </Text>
      ) : null}
    </SheetScroll>
  )
}
