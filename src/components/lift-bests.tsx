import { View } from 'react-native'
import { CAPTION, NUMBER } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { dateNear } from '@/lib/format'
import { bestText } from '@/lib/logic/bests'
import { spoken } from '@/lib/spoken'
import type { Units, WorkoutEntry } from '@/lib/types'
import { cn } from '@/lib/utils'

/** The lift's best earlier sessions, a line each, under its "Last time". Nothing when last time is the best. */
export function LiftBests({
  entry,
  units,
  centred = false,
}: {
  entry: Pick<WorkoutEntry, 'bests' | 'loadType'>
  units: Units
  /** In zen, where the hint above it is centred. */
  centred?: boolean
}) {
  if (!entry.bests?.length) return null
  const now = new Date()
  return (
    <View className="gap-1">
      {entry.bests.map((best) => {
        const { label, value } = bestText(best, entry.loadType, units)
        const date = dateNear(best.at, now)
        return (
          <Text
            key={best.kind}
            accessibilityLabel={`${label}: ${spoken(value)}, ${date}`}
            className={cn(CAPTION, NUMBER, centred && 'text-center')}
          >
            {`${label}: `}
            <Text className={cn(CAPTION, NUMBER, 'text-foreground')}>{value}</Text>
            {` · ${date}`}
          </Text>
        )
      })}
    </View>
  )
}
