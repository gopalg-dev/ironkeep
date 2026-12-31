import { ChevronDown, ChevronUp } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg from 'react-native-svg'
import { Card } from '@/components/card'
import { dayLineClass } from '@/components/day-icon'
import { LiftBests } from '@/components/lift-bests'
import { LineChart } from '@/components/line-chart'
import { Segmented } from '@/components/segmented'
import { TokenPath } from '@/components/svg-tokens'
import { BODY, CAPTION, H2, NUMBER, SECONDARY } from '@/components/typography'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { chartDay, chartPosition, timeAxis, valueAxis } from '@/lib/chart-scale'
import { shortDate } from '@/lib/format'
import { liftTrendDuration, TREND_LABEL, type Trend } from '@/lib/logic/trend'
import { fmtSet, fmtWeight } from '@/lib/logic/units'
import { spoken } from '@/lib/spoken'
import type { Units } from '@/lib/types'
import { cn } from '@/lib/utils'
import { bigSet, changeOf, type LiftData, liftValue, weekLabel } from './stats-model'

const METRICS = [
  { value: 'weight', label: 'Weight' },
  { value: 'reps', label: 'Reps' },
] as const

export function LiftOverview({
  lifts,
  trends,
  units,
  now,
  showBests = false,
}: {
  lifts: LiftData[]
  trends: Map<string, Trend>
  units: Units
  now: Date
  /** Puts the earlier bests on the folded cards too: what the Below best list is read for. */
  showBests?: boolean
}) {
  return (
    <View className="mt-3 gap-2">
      {lifts.map((lift) => (
        <LiftCard
          key={lift.key}
          lift={lift}
          trend={trends.get(lift.key) ?? 'new'}
          units={units}
          now={now}
          showBests={showBests}
        />
      ))}
    </View>
  )
}

/**
 * One lift's record, folded to its newest best, the trend and a sparkline; open, the big figure, the weekly line and the
 * last weeks as a table. On Stats, and in the lift's drawer.
 */
export function LiftCard({
  lift,
  trend,
  units,
  now,
  showBests = false,
}: {
  lift: LiftData
  trend: Trend
  units: Units
  now: Date
  showBests?: boolean
}) {
  const [open, setOpen] = useState(false)
  const { ex, weeks } = lift
  const latest = weeks[weeks.length - 1]
  const recent = weeks.slice(-8)
  const xAxis = timeAxis(recent.map((p) => chartDay(p.date)))
  // The score, so reps climbing at one weight show as a climb and not as a flat line.
  const yAxis = valueAxis(recent.map((p) => p.score))
  const path = recent
    .map(
      (p, i) =>
        `${i ? 'L' : 'M'}${chartPosition(chartDay(p.date), xAxis.domain, [4, 68])} ${chartPosition(p.score, yAxis.domain, [28, 4])}`,
    )
    .join(' ')
  const duration = liftTrendDuration(weeks, now)
  const intentLabel = ex.intent === 'maintain' ? (trend === 'stuck' ? 'Maintaining' : 'Maintain goal') : ''
  const latestSet = fmtSet(ex.loadType, latest, units)
  const weeksText = `${duration} ${duration === 1 ? 'week' : 'weeks'}`
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${ex.name}, ${spoken(latestSet)}, ${TREND_LABEL[trend]} for ${weeksText}${intentLabel ? `, ${intentLabel}` : ''}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        className="min-h-14 flex-row items-center justify-between gap-3"
      >
        <View className="min-w-0 flex-1">
          <Text className={H2}>{ex.name}</Text>
          <Text className={CAPTION}>{`${latestSet} · ${TREND_LABEL[trend]} ${weeksText}`}</Text>
          {intentLabel ? <Text className={CAPTION}>{intentLabel}</Text> : null}
        </View>
        <View className="flex-row items-center gap-2" aria-hidden>
          <Svg width={72} height={32}>
            <TokenPath d={path} fill="none" strokeWidth={2} strokeClassName={dayLineClass(ex.type)} />
          </Svg>
          <Icon as={open ? ChevronUp : ChevronDown} className="size-5 text-muted-foreground" />
        </View>
      </Pressable>
      {(open || showBests) && lift.bests.length > 0 ? (
        <View className="mt-2">
          <LiftBests entry={{ bests: lift.bests, loadType: ex.loadType }} units={units} />
        </View>
      ) : null}
      {open ? <LiftDetails lift={lift} units={units} now={now} /> : null}
    </Card>
  )
}

export function LiftDetails({ lift, units, now }: { lift: LiftData; units: Units; now: Date }) {
  const { ex, weeks } = lift
  const big = bigSet(ex.loadType, weeks[weeks.length - 1], units, now)
  const weighted = ex.loadType === 'weight'
  const [metric, setMetric] = useState<'weight' | 'reps'>('weight')
  const reps = weighted && metric === 'reps'
  return (
    <View className="mt-3 gap-3">
      <View accessible accessibilityLabel={`${big.value} ${big.unit}, ${spoken(big.line)}`} className="gap-3">
        <Text className="text-4xl font-condensed-semibold leading-11.5 tabular-nums text-foreground">{`${big.value} ${big.unit}`}</Text>
        <Text className={SECONDARY}>{big.line}</Text>
      </View>
      {weighted ? (
        <Segmented options={METRICS} value={metric} onChange={setMetric} accessibilityLabel="What the line shows" />
      ) : null}
      <LineChart
        key={metric}
        points={weeks.map((p) => ({ date: p.date, value: reps ? p.reps : liftValue(ex.loadType, p) }))}
        accentClassName={dayLineClass(ex.type)}
        minimumStep={weighted && !reps ? 0 : 1}
        unit={weighted && !reps ? units : ex.loadType === 'time' ? 's' : 'reps'}
        format={weighted && !reps ? fmtWeight : String}
        accessibilityLabel={`${ex.name}, ${weeks.length} weeks of history`}
      />
      {/*
       * The web's table, a week a row: the week and its date on the left, the best set and its change against the
       * week before on the right. Two lines on each side, so the set never breaks at a large font size; each row
       * is read as one line.
       */}
      <View>
        <View className="flex-row items-end justify-between gap-3 border-border border-b pb-2">
          <Text className={CAPTION}>Week</Text>
          <Text className={cn(CAPTION, 'text-right')}>Best set</Text>
        </View>
        {weeks
          .slice(-8)
          .reverse()
          .map((point, i, all) => {
            const before = all[i + 1]
            const change = before ? changeOf(ex.loadType, before, point, units) : null
            const when = weekLabel(point.week, now)
            const date = shortDate(`${point.week}T12:00:00`)
            const set = fmtSet(ex.loadType, point, units)
            return (
              <View
                key={point.week}
                accessible
                accessibilityLabel={`${when}, ${date}, ${spoken(set)}${change ? `, ${change.text}` : ''}`}
                className={cn('flex-row items-center gap-3 py-2.5', i < all.length - 1 && 'border-border border-b')}
              >
                <View className="min-w-0 flex-1">
                  <Text className={BODY}>{when}</Text>
                  <Text className={CAPTION}>{date}</Text>
                </View>
                <View className="shrink-0 items-end">
                  <Text className={cn(BODY, NUMBER)}>{set}</Text>
                  <Text className={cn(CAPTION, NUMBER, change?.up && 'text-success')}>
                    {change ? change.text : '–'}
                  </Text>
                </View>
              </View>
            )
          })}
      </View>
    </View>
  )
}
