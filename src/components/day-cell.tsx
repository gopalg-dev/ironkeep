import { Pressable, View } from 'react-native'

import { DayGlyph, dayColourClass, dayInkClass } from '@/components/day-icon'
import { pressDim } from '@/components/press-feedback'
import { NUMBER } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { useRipple } from '@/components/use-ripple'
import type { DayType } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Where the calendar sits: on the page a day without a session is bare; on a card it is a quiet tile. */
export type DayCellOn = 'page' | 'card'

/**
 * One day of a calendar (canvas `.cal .c`): the date on top and, on a day with a session, the plate colour with the
 * day's glyph under the date, so the kind never rests on colour alone. A second session takes the bottom right in its
 * own colour and glyph. Today is ringed inside the cell, so the ring never widens it off the column grid. A day out of
 * reach (before the user started, after today) is faded and does nothing; a day without a session is quiet.
 * The cell grows with the font size and is read as one line: its date and what happened.
 */
export function DayCell({
  day,
  types,
  label,
  today = false,
  out = false,
  on = 'page',
  onPress,
}: {
  /** The day of the month. */
  day: number
  /** Every session's kind that day, in the order they were done. */
  types: readonly DayType[]
  /** What a screen reader says: the date and what happened (`spokenDay`). */
  label: string
  today?: boolean
  out?: boolean
  on?: DayCellOn
  onPress?: () => void
}) {
  const [first, second] = types
  const ripple = useRipple()
  const className = cn(
    'min-h-11 flex-1 overflow-hidden rounded-sm',
    first ? dayColourClass(first) : on === 'card' && 'bg-secondary',
    onPress && !out && pressDim('active:opacity-80'),
  )
  const content = (
    <>
      <View className="flex-1 items-center justify-end pt-1">
        <Text
          className={cn(
            'text-base font-semibold leading-5',
            NUMBER,
            first ? dayInkClass(first) : out ? 'text-foreground opacity-50' : 'text-muted-foreground',
          )}
        >
          {day}
        </Text>
      </View>
      <View className="h-5 flex-row">
        {first ? <Session type={first} /> : null}
        {second ? <Session type={second} /> : null}
      </View>
      {today ? <View className="absolute inset-0 rounded-sm border-2 border-foreground" /> : null}
    </>
  )
  if (!onPress)
    return (
      <View accessible accessibilityLabel={label} className={className}>
        {content}
      </View>
    )
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: out }}
      disabled={out}
      onPress={onPress}
      android_ripple={ripple}
      className={className}
    >
      {content}
    </Pressable>
  )
}

/** One session's share of the glyph row: its plate colour and its glyph. */
function Session({ type }: { type: DayType }) {
  return (
    <View className={cn('flex-1 items-center justify-center', dayColourClass(type))}>
      <DayGlyph type={type} className="size-3" />
    </View>
  )
}
