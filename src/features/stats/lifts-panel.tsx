import { useState } from 'react'
import { View } from 'react-native'

import { ChipChoices, Chips } from '@/components/chip'
import { DayIcon } from '@/components/day-icon'
import { EmptyState } from '@/components/empty-state'
import { Group, Row, RowBody, RowSub, RowTitle, RowValue } from '@/components/row'
import { H2 } from '@/components/typography'
import { Text } from '@/components/ui/text'
import type { StatsData } from '@/db/repo'
import { shortDate } from '@/lib/format'
import { recentPRs } from '@/lib/logic/stats'
import { TREND_LABEL, TRENDS, type Trend } from '@/lib/logic/trend'
import { fmtSet } from '@/lib/logic/units'
import { spoken } from '@/lib/spoken'
import { cn } from '@/lib/utils'
import { LiftOverview } from './lift-overview'
import { liftsFrom, trendsOf } from './stats-model'

type LiftFilter = Trend | 'all' | 'below'

/**
 * Lifts (canvas: Stats lifts): the lifts by trend, one picked, its best this week with the trend in
 * the day's colour, the weekly line, the last weeks as a table, and the recent bests.
 */
export function LiftsPanel({ data }: { data: StatsData }) {
  const now = new Date()
  const { plan, workouts, settings, bestBefore } = data
  const units = settings.units
  const lifts = liftsFrom(plan, workouts)
  const { byLift, counts } = trendsOf(lifts, now)
  const [trend, setTrend] = useState<LiftFilter>('all')
  // Lifts whose last session was under an earlier one, whatever their trend: a lift can climb and still be below.
  const below = lifts.filter((l) => l.bests.length > 0)
  const available = trend === 'all' || (trend === 'below' ? below.length > 0 : counts.has(trend))
  const activeTrend = available ? trend : 'all'
  // Clear an unavailable selection permanently, including when a category returns later.
  if (activeTrend !== trend) setTrend(activeTrend)
  const shown =
    activeTrend === 'all'
      ? lifts
      : activeTrend === 'below'
        ? below
        : lifts.filter((l) => byLift.get(l.key) === activeTrend)
  const prs = recentPRs(workouts, now, 14, bestBefore)
  const typeOf = new Map(lifts.map((l) => [l.ex.id, l.ex.type]))

  // Before the first session there is nothing to chart: a calm illustration and a plain fact, not a
  // blank tab (docs/research/empty-states.md).
  if (lifts.length === 0) return <EmptyState illustration="lifts" line="Nothing logged yet." />

  return (
    <View>
      <Chips className="mt-4">
        <ChipChoices
          options={[
            { value: 'all', label: `All ${lifts.length}` },
            ...TRENDS.filter((t) => counts.has(t)).map((t) => ({
              value: t,
              label: `${TREND_LABEL[t]} ${counts.get(t)}`,
            })),
            ...(below.length > 0 ? [{ value: 'below' as const, label: `Below best ${below.length}` }] : []),
          ]}
          value={activeTrend}
          onChange={setTrend}
          accessibilityLabel="Trend"
        />
      </Chips>
      <LiftOverview lifts={shown} trends={byLift} units={units} now={now} showBests={activeTrend === 'below'} />
      {prs.length > 0 ? (
        <>
          <Text accessibilityRole="header" className={cn(H2, 'mt-8')}>
            Recent bests
          </Text>
          <Group className="mt-3">
            {prs.map((pr) => {
              const set = fmtSet(pr.loadType, pr, units)
              return (
                <Row
                  key={`${pr.exerciseId}-${pr.date}`}
                  tall
                  accessible
                  accessibilityLabel={`${pr.name}, ${spoken(set)}, ${shortDate(pr.date)}`}
                >
                  <DayIcon type={typeOf.get(pr.exerciseId) ?? 'full'} />
                  <RowBody>
                    <RowTitle>{pr.name}</RowTitle>
                    <RowSub>{shortDate(pr.date)}</RowSub>
                  </RowBody>
                  <RowValue className="text-foreground">{set}</RowValue>
                </Row>
              )
            })}
          </Group>
        </>
      ) : (
        <>
          <Text accessibilityRole="header" className={cn(H2, 'mt-8')}>
            Recent bests
          </Text>
          <EmptyState small illustration="bests" line="None in the last two weeks." />
        </>
      )}
    </View>
  )
}

/** A chip that filters: pressed, it fills in. */
