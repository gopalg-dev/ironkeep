import { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import { useFocusEffect, useRouter } from 'expo-router'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native'
import { useCallback, useMemo, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg from 'react-native-svg'
import { DayCell } from '@/components/day-cell'
import { familyColourClass } from '@/components/day-icon'
import { IconButton } from '@/components/icon-button'
import { pressDim } from '@/components/press-feedback'
import { Stat } from '@/components/stat-tile'
import { TokenLine, TokenRect } from '@/components/svg-tokens'
import { BIG_NUMBER, CAPTION, H2, HERO_FONT_CAP, NUMBER, SECONDARY } from '@/components/typography'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { useRipple } from '@/components/use-ripple'
import type { StatsData } from '@/db/repo'
import * as repo from '@/db/repo'
import type { ActivityMuscle } from '@/lib/body-figures'
import { axisNumber, valueAxis } from '@/lib/chart-scale'
import { monthYear, shortDate } from '@/lib/format'
import { sessionNamesByDay } from '@/lib/logic/day-names'
import { DELOAD_NOTE, deloadHint, effortThisWeek } from '@/lib/logic/effort'
import {
  addDays,
  type CalendarDay,
  dayKey,
  finished,
  monthCalendar,
  noon,
  sessionsInWeek,
  startOfWeek,
  weeklyStreak,
  weekTotals,
} from '@/lib/logic/stats'
import { plannedPerWeek } from '@/lib/logic/summary'
import { spokenDay } from '@/lib/spoken'
import { cn } from '@/lib/utils'
import { sessionsOfWeek, sessionsOnDay, sessionWeekLine } from './day-sessions'
import { DaySessionsDialog } from './day-sessions-dialog'
import { type ActivityRange, muscleActivity } from './muscle-activity'
import { MusclePanel } from './muscle-panel'
import { plannedActivity } from './muscle-plan'
import { SessionRows } from './session-rows'
import {
  hardSetRows,
  hardSetsTotal,
  MUSCLE_FAMILY,
  monthBounds,
  monthIndex,
  thisWeekLine,
  thousands,
} from './stats-model'
import { WeekBars } from './week-bars'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/**
 * Sessions (canvas: Stats sessions): a week's count against the plan with its streak, effort, totals and sessions, the
 * arrows stepping through the weeks; twelve weeks side by side; a month of sessions as a calendar (a day opens its session, or logs one), muscle activity and current plan comparison.
 */
export function SessionsPanel({ data, onChanged }: { data: StatsData; onChanged: () => Promise<void> }) {
  const router = useRouter()
  const now = new Date()
  const { plan, sessionHistory: workouts, settings } = data
  const [offset, setOffset] = useState(0)
  const ripple = useRipple()
  const [week, setWeek] = useState<string | null>(null)
  const weekAt = week ? new Date(`${week}T12:00:00`) : now
  const ramped = plan.days.reduce((n, d) => n + d.exercises.filter((e) => e.ramp).length, 0)
  const [range, setRange] = useState<ActivityRange>('7')
  const [dayOpen, setDayOpen] = useState<string | null>(null)

  const month = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  const { lowest, highest } = monthBounds(now, settings.joinedAt)
  const at = monthIndex(month)
  // Tap the month to jump to one, instead of only stepping with the arrows. The picker is bounded to
  // the months in reach (from the join month to this one); the pick sets the offset to that month.
  const jumpToMonth = () => {
    DateTimePickerAndroid.open({
      value: month,
      mode: 'date',
      minimumDate: settings.joinedAt ? new Date(settings.joinedAt) : undefined,
      maximumDate: now,
      onChange: (e, picked) => {
        if (e.type !== 'set' || !picked) return
        setOffset(Math.max(lowest, Math.min(highest, monthIndex(picked))) - highest)
      },
    })
  }
  const weeks = monthCalendar(workouts, now, month, settings.joinedAt)
  const done = sessionsInWeek(workouts, weekAt)
  const planned = plannedPerWeek(plan, settings)
  const ofPlanned = `of ${planned} ${planned === 1 ? 'session' : 'sessions'}`
  const totals = weekTotals(workouts, weekAt)
  const monday = dayKey(startOfWeek(weekAt))
  const thisWeek = dayKey(startOfWeek(now))
  // The streak runs to now, so only this week's card says it.
  const line = thisWeekLine(monday === thisWeek ? weeklyStreak(workouts, now) : 0, effortThisWeek(workouts, weekAt))
  const logged = finished(workouts)
  /** Monday of the first week there is anything to see: the one joined in, or an earlier logged one. */
  const firstWeek =
    [settings.joinedAt, logged[0]?.finishedAt]
      .flatMap((at) => (at ? [dayKey(startOfWeek(new Date(at)))] : []))
      .sort()[0] ?? thisWeek
  /** A week is held by its Sunday, so the muscle map under it reads the whole of it. */
  const selectWeek = (start: string) => setWeek(start === thisWeek ? null : dayKey(addDays(new Date(noon(start)), 6)))
  const stepWeek = (by: number) => selectWeek(dayKey(addDays(new Date(noon(monday)), by * 7)))
  const end = week ?? dayKey(now)
  const activity = useMemo(() => muscleActivity(workouts, end, range), [workouts, end, range])
  const rows =
    range === 'plan'
      ? hardSetRows(
          Object.fromEntries(activity.rows.map((r) => [r.muscle, r.done])),
          plannedActivity(plan.days, settings.trainingAge),
        )
      : []
  const volumeAxis = valueAxis(
    rows.flatMap((r) => [r.done, r.planned]),
    1,
    true,
    3,
  )
  const volumeMaximum = volumeAxis.domain[1]
  const todayKey = dayKey(now)
  const names = sessionNamesByDay(workouts)

  const weekSessions = sessionsOfWeek(workouts, monday)
  const daySessions = dayOpen ? sessionsOnDay(workouts, dayOpen) : []
  // A second tap can arrive before the native sheet covers the calendar.
  const opening = useRef(false)
  useFocusEffect(
    useCallback(() => {
      opening.current = false
    }, []),
  )
  const openMuscle = (muscle: ActivityMuscle) => {
    if (opening.current) return
    opening.current = true
    router.push({ pathname: '/muscle-history', params: { muscle, range, end: week ?? todayKey } })
  }
  const openSession = (id: string) => {
    if (opening.current) return
    opening.current = true
    setDayOpen(null)
    router.push({ pathname: '/session-editor', params: { id } })
  }

  /** A single session opens directly; multiple sessions offer a choice, as on the web. */
  const openDay = (day: CalendarDay) => {
    if (day.future || day.before || opening.current || dayOpen) return
    setWeek(day.date)
    const sessions = sessionsOnDay(workouts, day.date)
    const only = sessions[0]
    if (sessions.length > 1) setDayOpen(day.date)
    else if (only) openSession(only.id)
    else {
      opening.current = true
      router.push({ pathname: '/past-day', params: { date: day.date } })
    }
  }

  return (
    <View>
      <DaySessionsDialog date={dayOpen} sessions={daySessions} onClose={() => setDayOpen(null)} onPick={openSession} />
      <View className="mt-4 rounded-xl bg-card px-4 pt-5 pb-4">
        <View className="flex-row items-center justify-between gap-2">
          <Text className={cn(SECONDARY, 'shrink')}>
            {monday === thisWeek ? 'This week' : `Week of ${shortDate(noon(monday))}`}
          </Text>
          <View className="flex-row gap-2">
            <IconButton
              as={ChevronLeft}
              size="sm"
              accessibilityLabel="Previous week"
              disabled={monday <= firstWeek}
              onPress={() => stepWeek(-1)}
            />
            <IconButton
              as={ChevronRight}
              size="sm"
              accessibilityLabel="Next week"
              disabled={monday === thisWeek}
              onPress={() => stepWeek(1)}
            />
          </View>
        </View>
        <View accessible accessibilityLabel={`${done} ${ofPlanned}`} className="flex-row items-baseline">
          <Text maxFontSizeMultiplier={HERO_FONT_CAP} className={BIG_NUMBER}>
            {done}
          </Text>
          <Text className={cn('ml-1 shrink text-xl font-semibold text-muted-foreground', NUMBER)}>{ofPlanned}</Text>
        </View>
        {line ? <Text className={cn(SECONDARY, NUMBER, 'mt-2')}>{line}</Text> : null}
        <View className="mt-4 flex-row gap-2">
          <Stat value={String(totals.sets)} label="hard sets" />
          <Stat value={thousands(totals.lifted)} label={`${settings.units} lifted`} />
          <Stat value={String(totals.minutes)} label="minutes" />
        </View>
      </View>

      {weekSessions.length > 0 ? (
        <SessionRows sessions={weekSessions} lineOf={sessionWeekLine} onPick={openSession} className="mt-3" />
      ) : null}

      {monday === thisWeek && deloadHint(workouts, now) ? (
        <View className="mt-3 gap-3 rounded-xl bg-card p-4">
          <Text className={SECONDARY}>{DELOAD_NOTE}</Text>
          {ramped > 0 ? (
            <Button variant="secondary" onPress={() => void repo.resetRamp().then(onChanged)}>
              <Text>{`Drop the extra sets on ${ramped} lifts`}</Text>
            </Button>
          ) : null}
        </View>
      ) : null}
      <View className="mt-6 flex-row items-center justify-between gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${monthYear(month)}, change month`}
          onPress={jumpToMonth}
          android_ripple={ripple}
          className={cn('shrink flex-row items-center gap-2 overflow-hidden rounded-md', pressDim('active:opacity-70'))}
        >
          <Text className={cn(H2, 'shrink')}>{monthYear(month)}</Text>
          <Icon as={CalendarDays} className="size-4.5 text-muted-foreground" />
        </Pressable>
        <View className="flex-row gap-2">
          <IconButton
            as={ChevronLeft}
            size="sm"
            tone="surface"
            accessibilityLabel="Previous month"
            disabled={at <= lowest}
            className={cn(at <= lowest && 'opacity-40')}
            onPress={() => setOffset((o) => o - 1)}
          />
          <IconButton
            as={ChevronRight}
            size="sm"
            tone="surface"
            accessibilityLabel="Next month"
            disabled={at >= highest}
            className={cn(at >= highest && 'opacity-40')}
            onPress={() => setOffset((o) => o + 1)}
          />
        </View>
      </View>
      <View className="mt-3 gap-1.5">
        {/* Each day says its weekday, so the letters are left out of what a screen reader reads. */}
        <View className="flex-row gap-1.5" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {WEEKDAYS.map((w, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: two Tuesdays and two Saturdays share a letter
            <Text key={i} className="min-h-5 flex-1 text-center text-xs font-semibold text-muted-foreground">
              {w}
            </Text>
          ))}
        </View>
        {weeks.map((week) => (
          <View key={week.start} className="flex-row gap-1.5">
            {week.days.map((day, i) => {
              if (!day)
                // biome-ignore lint/suspicious/noArrayIndexKey: an empty slot before the 1st or after the last day
                return <View key={`blank-${i}`} className="flex-1" />
              const today = day.date === todayKey
              return (
                <DayCell
                  key={day.date}
                  day={day.dayOfMonth}
                  types={day.types}
                  today={today}
                  out={day.future || day.before}
                  label={spokenDay(new Date(day.iso), names.get(day.date) ?? [], {
                    today,
                    before: day.before,
                    ahead: day.future,
                  })}
                  onPress={() => openDay(day)}
                />
              )
            })}
          </View>
        ))}
      </View>

      {logged.length > 0 ? (
        <WeekBars history={workouts} selected={monday} onSelect={selectWeek} units={settings.units} now={now} />
      ) : null}

      <MusclePanel activity={activity} range={range} setRange={setRange} end={end} openMuscle={openMuscle} />
      {range === 'plan' ? (
        <>
          <View className="mt-3 flex-row items-center justify-between gap-3">
            <Text accessibilityRole="header" className={cn(H2, 'shrink')}>
              Current plan
            </Text>
            <Text className={cn(SECONDARY, NUMBER)}>{hardSetsTotal(rows)}</Text>
          </View>

          {rows.length > 0 ? (
            <View className="mt-2 gap-1.5 rounded-xl bg-card px-2 py-2">
              <View className="flex-row items-center gap-3 px-2">
                <View className="w-30" />
                <View className="flex-1 flex-row justify-between">
                  {volumeAxis.ticks.map((tick) => (
                    <Text key={tick} className={CAPTION}>
                      {axisNumber(tick, volumeAxis.step)}
                    </Text>
                  ))}
                </View>
                <View className="w-11" />
              </View>
              {rows.map((r) => {
                return (
                  <Pressable
                    key={r.muscle}
                    accessibilityRole="button"
                    accessibilityLabel={`${r.label}, ${r.done} of ${r.planned} sets`}
                    onPress={() => openMuscle(r.muscle)}
                    className="min-h-12 flex-row items-center gap-3 rounded-sm px-2 py-0.5"
                  >
                    <View className="w-30 flex-row items-center gap-2">
                      <View
                        className={cn('size-2.5 rounded-full', familyColourClass(MUSCLE_FAMILY[r.muscle]))}
                        aria-hidden
                      />
                      <Text className={cn(SECONDARY, 'shrink')} numberOfLines={1}>
                        {r.label}
                      </Text>
                    </View>
                    <View className="flex-1" accessible accessibilityLabel={`${r.done} sets; plan ${r.planned} sets`}>
                      <Svg width="100%" height={18}>
                        <TokenRect
                          y={5}
                          width={`${(r.planned / volumeMaximum) * 100}%`}
                          height={8}
                          rx={3}
                          fillClassName="accent-border"
                        />
                        <TokenRect
                          y={5}
                          width={`${(r.done / volumeMaximum) * 100}%`}
                          height={8}
                          rx={3}
                          fillClassName="accent-primary"
                        />
                        <TokenLine
                          x1={`${(r.planned / volumeMaximum) * 100}%`}
                          x2={`${(r.planned / volumeMaximum) * 100}%`}
                          y1={2}
                          y2={16}
                          strokeWidth={2}
                          strokeClassName="accent-muted-foreground"
                        />
                      </Svg>
                    </View>
                    <Text className={cn(CAPTION, NUMBER, 'w-11 text-right')}>{`${r.done} / ${r.planned}`}</Text>
                  </Pressable>
                )
              })}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  )
}
