import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { BarChart } from '@/components/bar-chart'
import { Segmented } from '@/components/segmented'
import { H2, NUMBER, SECONDARY } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { shortDate } from '@/lib/format'
import { elapsedLabel } from '@/lib/logic/session-time'
import { addDays, dayKey, noon, startOfWeek, type WeekPoint, weeklyTotals } from '@/lib/logic/stats'
import type { Units, Workout } from '@/lib/types'
import { cn } from '@/lib/utils'
import { thousands } from './stats-model'

const WEEKS = 12

type Metric = 'sets' | 'lifted' | 'minutes'
const METRICS: { value: Metric; label: string }[] = [
  { value: 'sets', label: 'Hard sets' },
  { value: 'lifted', label: 'Weight' },
  { value: 'minutes', label: 'Time' },
]

function textOf(week: WeekPoint, metric: Metric, units: Units): string {
  if (metric === 'sets') return `${week.sets} ${week.sets === 1 ? 'set' : 'sets'}`
  if (metric === 'lifted') return `${thousands(week.lifted)} ${units}`
  return elapsedLabel(week.minutes * 60_000)
}

/**
 * Twelve weeks side by side, up to this one, or up to the picked one when that is further back. A tap in a week's
 * column picks it: the same week as the card and the calendar above.
 */
export function WeekBars({
  history,
  selected,
  onSelect,
  units,
  now,
}: {
  history: Workout[]
  /** Monday of the picked week. */
  selected: string
  onSelect: (monday: string) => void
  units: Units
  now: Date
}) {
  const [metric, setMetric] = useState<Metric>('sets')
  const thisWeek = dayKey(startOfWeek(now))
  const oldest = dayKey(addDays(new Date(noon(thisWeek)), -7 * (WEEKS - 1)))
  const end = selected < oldest ? selected : thisWeek
  const weeks = useMemo(() => weeklyTotals(history, new Date(noon(end)), WEEKS), [history, end])
  const picked = weeks.find((w) => w.week === selected)
  return (
    <View className="mt-8 gap-3">
      <Text accessibilityRole="header" className={H2}>
        Week by week
      </Text>
      <Segmented options={METRICS} value={metric} onChange={setMetric} accessibilityLabel="What the bars count" />
      <View className="gap-3 rounded-xl bg-card p-4">
        {picked ? (
          <Text className={cn(SECONDARY, NUMBER)}>
            {`Week of ${shortDate(noon(picked.week))} · `}
            <Text className={cn(SECONDARY, NUMBER, 'text-foreground')}>{textOf(picked, metric, units)}</Text>
          </Text>
        ) : null}
        <BarChart
          // Time is drawn in hours, so its axis lands on whole ones.
          points={weeks.map((w) => ({
            key: w.week,
            label: shortDate(noon(w.week)),
            value: metric === 'minutes' ? w.minutes / 60 : w[metric],
            said: textOf(w, metric, units),
            current: w.week === selected,
          }))}
          onSelect={onSelect}
          accessibilityLabel="Week by week"
        />
      </View>
    </View>
  )
}
