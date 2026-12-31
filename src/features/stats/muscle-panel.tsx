import { useRouter } from 'expo-router'
import { ChevronRight, Info } from 'lucide-react-native'
import { View } from 'react-native'
import { familyColourClass } from '@/components/day-icon'
import { IconButton } from '@/components/icon-button'
import { Group, Row, RowBody, RowSub, RowTitle } from '@/components/row'
import { Segmented } from '@/components/segmented'
import { BODY, H2, NUMBER, SECONDARY } from '@/components/typography'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import type { ActivityMuscle } from '@/lib/body-figures'
import { longDate, relativeDay, shortDate } from '@/lib/format'
import { dayKey } from '@/lib/logic/stats'
import { cn } from '@/lib/utils'
import { BodyMap } from './body-map'
import { type Activity, type ActivityRange, type ActivityRow, LABEL, RANGES } from './muscle-activity'
import { MUSCLE_FAMILY } from './stats-model'

const options = RANGES.map((value) => ({ value, label: value === 'plan' ? 'Plan' : `${value} days` }))
export function period(start: string, end: string) {
  return `${(start.slice(0, 4) === end.slice(0, 4) ? shortDate : longDate)(`${start}T12:00:00`)} – ${longDate(`${end}T12:00:00`)}`
}
export function lastLine(row: ActivityRow, end: string) {
  const date = row.last ?? row.lastIndirect
  if (!date) return 'No logged sets'
  const when = dayKey(new Date()) === end && date.slice(0, 4) === end.slice(0, 4) ? relativeDay(date) : longDate(date)
  return row.last ? `Last trained ${when}` : `Indirect only · ${when}`
}

export function MusclePanel({
  activity,
  end,
  range,
  setRange,
  openMuscle,
}: {
  activity: Activity
  end: string
  range: ActivityRange
  setRange: (r: ActivityRange) => void
  openMuscle: (m: ActivityMuscle) => void
}) {
  const router = useRouter()
  return (
    <View className="mt-6 gap-3">
      <View className="flex-row items-center justify-between">
        <Text accessibilityRole="header" className={H2}>
          Muscle activity
        </Text>
        <IconButton
          as={Info}
          tone="ghost"
          accessibilityLabel="Set counting"
          onPress={() => router.push({ pathname: '/guide/[id]', params: { id: 'stats' } })}
        />
      </View>
      <Segmented options={options} value={range} onChange={setRange} accessibilityLabel="Muscle activity period" />
      <View>
        <Text className={SECONDARY}>{period(activity.start, end)}</Text>
        <Text
          className={cn(BODY, NUMBER)}
        >{`${activity.total} logged ${activity.total === 1 ? 'set' : 'sets'} · ${activity.sessionCount} ${activity.sessionCount === 1 ? 'session' : 'sessions'}`}</Text>
      </View>
      {range !== 'plan' ? (
        <>
          <BodyMap rows={activity.rows} onPick={openMuscle} />
          <Group>
            {activity.rows.map((row) => {
              const name = LABEL[row.muscle]
              const last = lastLine(row, end)
              const logged = `${row.done} direct ${row.done === 1 ? 'set' : 'sets'}`
              const indirect = row.indirect ? `Est. indirect ${row.indirect}` : ''
              return (
                <Row
                  key={row.muscle}
                  tall
                  onPress={() => openMuscle(row.muscle)}
                  accessibilityLabel={[name, logged, last, indirect].filter(Boolean).join(', ')}
                >
                  <View
                    aria-hidden
                    className={cn('size-2.5 rounded-full', familyColourClass(MUSCLE_FAMILY[row.muscle]))}
                  />
                  <RowBody>
                    <RowTitle>{name}</RowTitle>
                    <RowSub>{last}</RowSub>
                  </RowBody>
                  <View className="items-end">
                    <Text className={cn(BODY, NUMBER)}>{logged}</Text>
                    {indirect ? <RowSub>{indirect}</RowSub> : null}
                  </View>
                  <Icon as={ChevronRight} className="size-4 text-muted-foreground" />
                </Row>
              )
            })}
          </Group>
        </>
      ) : null}
    </View>
  )
}
