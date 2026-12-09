import { View } from 'react-native'

import { currentSet } from '@/lib/logic/sets'
import type { LoggedSet } from '@/lib/types'
import { cn } from '@/lib/utils'

interface SetDotsProps {
  sets: LoggedSet[]
  className?: string
}

/**
 * One dot per set (canvas `.sdots`): done filled green, the one being worked a wider ink pill, the rest an outlined
 * ring. Each state has its own shape, so none is told by colour alone (in Latte green and ink are close in lightness),
 * and the rings' outline clears 3:1 on the card, where a quiet fill all but vanished.
 */
export function SetDots({ sets, className }: SetDotsProps) {
  const cur = currentSet(sets)
  const done = sets.filter((s) => s.done).length
  const dots = sets.map((s, i) => ({ n: i + 1, done: s.done, now: i === cur }))
  return (
    <View
      className={cn('flex-row flex-wrap items-center gap-2.5', className)}
      accessibilityRole="image"
      accessibilityLabel={`${done} of ${sets.length} sets done`}
    >
      {dots.map((d) => (
        <View
          key={d.n}
          className={cn(
            'h-3.5 rounded-full',
            d.done ? 'w-3.5 bg-success' : d.now ? 'w-6 bg-foreground' : 'w-3.5 border-2 border-outline',
          )}
        />
      ))}
    </View>
  )
}
