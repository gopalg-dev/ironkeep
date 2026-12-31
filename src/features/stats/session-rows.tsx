import { ChevronRight } from 'lucide-react-native'
import { DayIcon } from '@/components/day-icon'
import { Group, type GroupTone, Row, RowBody, RowSub, RowTitle } from '@/components/row'
import { Icon } from '@/components/ui/icon'
import type { FinishedWorkout } from '@/lib/logic/stats'

/** Finished sessions, a row each; a tap opens one. `lineOf` is the line under the day's name. */
export function SessionRows({
  sessions,
  lineOf,
  onPick,
  tone,
  className,
}: {
  sessions: FinishedWorkout[]
  lineOf: (session: FinishedWorkout) => string
  onPick: (id: string) => void
  tone?: GroupTone
  className?: string
}) {
  return (
    <Group className={className}>
      {sessions.map((workout) => {
        const detail = lineOf(workout)
        return (
          <Row
            key={workout.id}
            tone={tone}
            tall
            accessibilityLabel={`Open ${workout.dayName}, ${detail}`}
            onPress={() => onPick(workout.id)}
          >
            <DayIcon type={workout.dayType} />
            <RowBody>
              <RowTitle>{workout.dayName}</RowTitle>
              <RowSub>{detail}</RowSub>
            </RowBody>
            <Icon as={ChevronRight} className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Row>
        )
      })}
    </Group>
  )
}
