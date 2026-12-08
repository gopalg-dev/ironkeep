import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg from 'react-native-svg'
import { dayLineClass } from '@/components/day-icon'
import { LineChart } from '@/components/line-chart'
import { TokenPath } from '@/components/svg-tokens'
import { BODY, CAPTION, H2, NUMBER, SECONDARY } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { chartDay, chartPosition, timeAxis, valueAxis } from '@/lib/chart-scale'
import { shortDate } from '@/lib/format'
import { liftTrendDuration, TREND_LABEL, type Trend } from '@/lib/logic/trend'
import { fmtSet, fmtWeight } from '@/lib/logic/units'
import type { Units } from '@/lib/types'
import { cn } from '@/lib/utils'
import { bigSet, changeOf, type LiftData, liftValue, weekLabel } from './stats-model'

/** The history table's columns: the week, the best set, and the change, right-aligned. */
const WEEK_COL = 'flex-[1.2]'
const SET_COL = 'flex-1'
const CHANGE_COL = 'w-20 text-right'

export function LiftOverview({
  lifts,
  trends,
  units,
  now,
}: {
  lifts: LiftData[]
  trends: Map<string, Trend>
  units: Units
  now: Date
}) {
  return (
    <View className="mt-3 gap-2">
      {lifts.map((lift) => (
        <LiftCard key={lift.key} lift={lift} trend={trends.get(lift.key) ?? 'new'} units={units} now={now} />
      ))}
    </View>
  )
}

function LiftCard({ lift, trend, units, now }: { lift: LiftData; trend: Trend; units: Units; now: Date }) {
  const [open, setOpen] = useState(false)
  const { ex, weeks } = lift
  const latest = weeks[weeks.length - 1]
  const big = bigSet(ex.loadType, latest, units, now)
  const recent = weeks.slice(-8)
  const xAxis = timeAxis(recent.map((p) => chartDay(p.date)))
  const yAxis = valueAxis(recent.map((p) => liftValue(ex.loadType, p)))
  const path = recent
    .map(
      (p, i) =>
        `${i ? 'L' : 'M'}${chartPosition(chartDay(p.date), xAxis.domain, [4, 68])} ${chartPosition(liftValue(ex.loadType, p), yAxis.domain, [28, 4])}`,
    )
    .join(' ')
  const duration = liftTrendDuration(weeks, now)
  const intentLabel = ex.intent === 'maintain' ? (trend === 'stuck' ? 'Maintaining' : 'Maintain goal') : ''
  return (
    <View className="rounded-xl bg-card p-4">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${ex.name}, ${TREND_LABEL[trend]} for ${duration} weeks${intentLabel ? `, ${intentLabel}` : ''}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        className="min-h-14 flex-row items-center justify-between gap-3"
      >
        <View className="min-w-0 flex-1">
          <Text className={H2}>{ex.name}</Text>
          <Text
            className={CAPTION}
          >{`${fmtSet(ex.loadType, latest, units)} · ${TREND_LABEL[trend]} ${duration} ${duration === 1 ? 'week' : 'weeks'}`}</Text>
          {intentLabel ? <Text className={CAPTION}>{intentLabel}</Text> : null}
        </View>
        <Svg width={72} height={32} aria-hidden>
          <TokenPath d={path} fill="none" strokeWidth={2} strokeClassName={dayLineClass(ex.type)} />
        </Svg>
      </Pressable>
      {open ? (
        <View className="mt-3 gap-3">
          <Text className="text-4xl font-condensed-semibold tabular-nums text-foreground">{`${big.value} ${big.unit}`}</Text>
          <Text className={SECONDARY}>{big.line}</Text>
          <LineChart
            points={weeks.map((p) => ({ date: p.date, value: liftValue(ex.loadType, p) }))}
            accentClassName={dayLineClass(ex.type)}
            minimumStep={ex.loadType === 'weight' ? 0 : 1}
            unit={ex.loadType === 'weight' ? units : ex.loadType === 'time' ? 's' : 'reps'}
            format={ex.loadType === 'weight' ? fmtWeight : String}
            accessibilityLabel={`${ex.name}, ${weeks.length} weeks of history`}
          />
          {/* The web's table: a head, then a week a row, with fixed columns so the figures line up. */}
          <View>
            <View className="flex-row items-end gap-3 border-border border-b pb-2">
              <Text className={cn(CAPTION, WEEK_COL)}>Week</Text>
              <Text className={cn(CAPTION, SET_COL)}>Best set</Text>
              <Text className={cn(CAPTION, CHANGE_COL)}>Change</Text>
            </View>
            {weeks
              .slice(-8)
              .reverse()
              .map((point, i, all) => {
                const before = all[i + 1]
                const change = before ? changeOf(ex.loadType, before, point, units) : null
                return (
                  <View
                    key={point.week}
                    className={cn('flex-row items-center gap-3 py-2.5', i < all.length - 1 && 'border-border border-b')}
                  >
                    <View className={WEEK_COL}>
                      <Text className={BODY}>{weekLabel(point.week, now)}</Text>
                      <Text className={CAPTION}>{shortDate(`${point.week}T12:00:00`)}</Text>
                    </View>
                    <Text className={cn(BODY, NUMBER, SET_COL)}>{fmtSet(ex.loadType, point, units)}</Text>
                    <Text
                      className={cn(BODY, NUMBER, CHANGE_COL, change?.up ? 'text-success' : 'text-muted-foreground')}
                    >
                      {change ? change.text : '–'}
                    </Text>
                  </View>
                )
              })}
          </View>
        </View>
      ) : null}
    </View>
  )
}
