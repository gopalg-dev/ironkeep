import { View } from 'react-native'

import { currentSet } from '@/lib/logic/sets'
import type { LoggedSet } from '@/lib/types'
import { cn } from '@/lib/utils'

interface SetDotsProps {
  sets: LoggedSet[]
  className?: string
}

/** One dot per set (canvas `.sdots`): done in green, the one being worked in ink, the rest quiet. */
export function SetDots({ sets, className }: SetDotsProps) {
  const cur = currentSet(sets)
  const done = sets.filter((s) => s.done).length
  const dots = sets.map((s, i) => ({ n: i + 1, done: s.done, now: i === cur }))
  return (
    <View
      className={cn('flex-row items-center gap-2.5', className)}
      accessibilityRole="image"
      accessibilityLabel={`${done} of ${sets.length} sets done`}
    >
      {dots.map((d) => (
        <View
          key={d.n}
          className={cn('size-3.5 rounded-full', d.done ? 'bg-success' : d.now ? 'bg-foreground' : 'bg-secondary')}
        />
      ))}
    </View>
  )
}
