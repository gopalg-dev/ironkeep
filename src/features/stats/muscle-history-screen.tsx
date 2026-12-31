import { useLocalSearchParams, useRouter } from 'expo-router'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react-native'
import { useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import { z } from 'zod'
import { familyLineClass } from '@/components/day-icon'
import { IconButton } from '@/components/icon-button'
import { LineChart } from '@/components/line-chart'
import { Group, Row, RowBody, RowSub, RowTitle, RowValue } from '@/components/row'
import { SheetHeader, SheetScroll } from '@/components/sheet'
import { Stat } from '@/components/stat-tile'
import { CAPTION, H2, H3, SECONDARY } from '@/components/typography'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { getStatsData, type StatsData } from '@/db/repo'
import { ACTIVITY_MUSCLES } from '@/lib/body-figures'
import { longDate, monthYear, timeOfDay } from '@/lib/format'
import type { LibraryExercise } from '@/lib/library'
import { liftIdentity } from '@/lib/logic/lift-identity'
import { dayKey, keyTime, monthCalendar } from '@/lib/logic/stats'
import { cn } from '@/lib/utils'
import { LiftDetails } from './lift-overview'
import { type Activity, type Contribution, LABEL, muscleActivity, RANGES } from './muscle-activity'
import { MuscleExercises } from './muscle-exercises'
import { lastLine, period } from './muscle-panel'
import { musclePlan } from './muscle-plan'
import { liftsFrom, MUSCLE_FAMILY } from './stats-model'

const paramsSchema = z.object({
  muscle: z.enum(ACTIVITY_MUSCLES),
  range: z.enum(RANGES),
  end: z.iso.date().refine((day) => day <= dayKey(new Date())),
})
type Params = z.infer<typeof paramsSchema>

export function MuscleHistoryScreen() {
  const params = paramsSchema.safeParse(useLocalSearchParams())
  const [data, setData] = useState<StatsData | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    getStatsData()
      .then((next) => {
        if (live) setData(next)
      })
      .catch(() => {
        if (live) setFailed(true)
      })
    return () => {
      live = false
    }
  }, [])
  if (failed || !params.success)
    return (
      <SheetScroll>
        <Text>Muscle history unavailable</Text>
      </SheetScroll>
    )
  // Mount the native drawer once. Replacing a loading sheet replays its entrance animation.
  if (!data) return null
  return <History data={data} {...params.data} />
}

function amount(item: Contribution) {
  return [
    item.done ? `${item.done} ${item.done === 1 ? 'set' : 'sets'}` : '',
    item.indirect ? `Est. indirect ${item.indirect}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

function History({ data, muscle, range, end }: Params & { data: StatsData }) {
  const router = useRouter()
  const opening = useRef(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [browse, setBrowse] = useState(false)
  const [choice, setChoice] = useState<LibraryExercise | null>(null)
  const coverage = useMemo(() => musclePlan(data.plan.days, muscle), [data.plan, muscle])
  const activity = useMemo(() => muscleActivity(data.sessionHistory, end, range, muscle), [data, end, range, muscle])
  const { weeks, lifts, sessions, selected } = activity
  const now = new Date(keyTime(end))
  const lift = useMemo(() => {
    if (!expanded) return
    const workouts = data.sessionHistory.filter(
      (w) => w.finishedAt && dayKey(w.finishedAt) <= end && w.entries.some((entry) => liftIdentity(entry) === expanded),
    )
    return liftsFrom(data.plan, workouts).find((l) => l.key === expanded)
  }, [data, end, expanded])
  const openSession = (id: string) => {
    if (opening.current) return
    opening.current = true
    router.replace({ pathname: '/session-editor', params: { id } })
  }
  if (!selected) return null
  if (browse)
    return (
      <SheetScroll page={choice?.id ?? 'exercises'}>
        <MuscleExercises
          name={LABEL[muscle]}
          coverage={coverage}
          days={data.plan.days}
          selected={choice}
          choose={setChoice}
          back={() => (choice ? setChoice(null) : setBrowse(false))}
        />
      </SheetScroll>
    )
  const mode =
    (!selected.done && selected.indirect) || (!weeks.some((w) => w.done) && weeks.some((w) => w.indirect))
      ? 'indirect'
      : 'done'
  const average = weeks.reduce((sum, w) => sum + w[mode], 0) / Math.max(1, weeks.length)
  const previous = weeks.at(-2)?.[mode]
  const latest = weeks.at(-1)?.[mode]
  return (
    <SheetScroll>
      <SheetHeader title={LABEL[muscle]}>
        <Text className={SECONDARY}>{period(activity.start, end)}</Text>
        <Text className={SECONDARY}>{lastLine(selected, end)}</Text>
      </SheetHeader>
      <View className="flex-row gap-2 rounded-xl bg-background p-4">
        <Stat value={String(selected.done)} label="direct sets" />
        <Stat value={String(sessions.filter((s) => s.done > 0).length)} label="direct sessions" />
        <Stat value={String(selected.indirect)} label="Est. indirect" />
      </View>
      <Group>
        <Row
          tall
          onPress={() => setBrowse(true)}
          accessibilityLabel={`Find exercises for ${LABEL[muscle]}, current plan, ${coverage.direct} direct, ${coverage.indirect} indirect`}
        >
          <RowBody>
            <Text className={H3}>Find exercises</Text>
            <RowSub>{`Current plan · ${coverage.direct} direct · ${coverage.indirect} indirect`}</RowSub>
          </RowBody>
          <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
        </Row>
      </Group>
      {weeks.length > 0 ? (
        <View className="gap-2">
          <Text accessibilityRole="header" className={H2}>
            {mode === 'indirect' ? 'Weekly sets (est. indirect)' : 'Weekly sets'}
          </Text>
          <Text
            className={SECONDARY}
          >{`${weeks.length} ${weeks.length === 1 ? 'week' : 'weeks'} · ${Number(average.toFixed(1))} per week`}</Text>
          <Text
            className={SECONDARY}
          >{`Week to date ${latest}${previous === undefined ? '' : ` · Previous week ${previous}`}`}</Text>
          <LineChart
            points={weeks.map((w) => ({ date: new Date(keyTime(w.start)).toISOString(), value: w[mode] }))}
            heightClassName="h-32"
            unit="sets"
            accentClassName={familyLineClass(MUSCLE_FAMILY[muscle])}
            minimumStep={mode === 'indirect' ? 0.5 : 1}
            accessibilityLabel={`${LABEL[muscle]} ${mode === 'indirect' ? 'estimated indirect' : 'logged'} sets by week`}
          />
        </View>
      ) : null}
      <Text accessibilityRole="header" className={H2}>
        Exercises
      </Text>
      {lifts.length ? (
        <Group>
          {lifts.map((item) => {
            const active = expanded === item.id
            return (
              <View key={item.id}>
                <Row
                  onPress={() => setExpanded(active ? null : item.id)}
                  accessibilityState={{ expanded: active }}
                  accessibilityLabel={`${item.name}, ${amount(item)}`}
                >
                  <RowBody>
                    <RowTitle>{item.name}</RowTitle>
                    <RowSub>{amount(item)}</RowSub>
                  </RowBody>
                  <Icon as={active ? ChevronUp : ChevronDown} className="size-5 text-muted-foreground" />
                </Row>
                {active && lift ? (
                  <View className="bg-background px-4 pb-3">
                    <LiftDetails lift={lift} now={now} units={data.settings.units} />
                  </View>
                ) : null}
              </View>
            )
          })}
        </Group>
      ) : (
        <Text className={SECONDARY}>No sets in this period.</Text>
      )}
      <Text accessibilityRole="header" className={H2}>
        Sessions
      </Text>
      {sessions.length ? (
        <Group>
          {sessions.map((s) => {
            const date = `${longDate(s.at)} · ${timeOfDay(s.at)}`
            return (
              <Row
                key={s.id}
                tall
                onPress={() => openSession(s.id)}
                accessibilityLabel={`${s.name}, ${date}, ${amount(s)}`}
              >
                <RowBody>
                  <RowTitle>{s.name}</RowTitle>
                  <RowSub>{date}</RowSub>
                  {s.indirect ? <RowSub>{amount(s)}</RowSub> : null}
                </RowBody>
                {!s.indirect ? <RowValue>{amount(s)}</RowValue> : null}
                <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
              </Row>
            )
          })}
        </Group>
      ) : (
        <Text className={SECONDARY}>No sessions in this period.</Text>
      )}
      <MuscleCalendar activity={activity} />
    </SheetScroll>
  )
}

function MuscleCalendar({ activity }: { activity: Activity }) {
  const [offset, setOffset] = useState(0)
  const end = new Date(keyTime(activity.end))
  const month = new Date(end.getFullYear(), end.getMonth() + offset, 1)
  const weeks = monthCalendar([], end, month)
  const earlier = dayKey(month) > activity.start
  return (
    <View className="gap-2">
      <Text accessibilityRole="header" className={H2}>
        Logged days
      </Text>
      <View className="flex-row items-center justify-between">
        <IconButton
          as={ChevronLeft}
          accessibilityLabel="Previous month"
          disabled={!earlier}
          onPress={() => setOffset(offset - 1)}
        />
        <Text className={H2}>{monthYear(month)}</Text>
        <IconButton
          as={ChevronRight}
          accessibilityLabel="Next month"
          disabled={offset >= 0}
          onPress={() => setOffset(offset + 1)}
        />
      </View>
      <View className="flex-row">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <Text key={d} className={cn(CAPTION, 'flex-1 text-center')}>
            {d}
          </Text>
        ))}
      </View>
      {activity.indirectDays.size ? <Text className={CAPTION}>Outlined days · Indirect only</Text> : null}
      {weeks
        .filter((w) => w.days.some((d) => d && d.date >= activity.start && !d.future))
        .map((week) => (
          <View key={week.start} className="flex-row gap-1">
            {week.days.map((day, i) => {
              const active = day && activity.days.has(day.date)
              const indirect = day && !active && activity.indirectDays.has(day.date)
              return (
                <View
                  key={day?.date ?? `empty-${week.start}-${i}`}
                  className={cn(
                    'min-h-9 flex-1 items-center justify-center rounded-md',
                    active && 'bg-primary',
                    indirect && 'border border-primary',
                  )}
                >
                  {day && day.date >= activity.start && !day.future ? (
                    <Text
                      accessibilityLabel={`${longDate(day.iso)}, ${active ? 'logged' : indirect ? 'indirect only' : 'no sets'}`}
                      className={active ? 'font-bold text-primary-foreground' : 'text-muted-foreground'}
                    >
                      {day.dayOfMonth}
                    </Text>
                  ) : null}
                </View>
              )
            })}
          </View>
        ))}
    </View>
  )
}
