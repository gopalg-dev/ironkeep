import type { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'

import { rippleOnly } from '@/components/press-feedback'
import { Text } from '@/components/ui/text'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useRipple } from '@/components/use-ripple'
import { cn } from '@/lib/utils'

/** A small round label (canvas `.chip`): a muscle, a piece of equipment, a level. */
export function Chip({
  children,
  on = false,
  className,
  textClassName,
}: {
  children: ReactNode
  on?: boolean
  className?: string
  /** The words' colour when the chip is painted in a colour of its own (a day's plate colour). */
  textClassName?: string
}) {
  return (
    <View
      className={cn('min-h-8.5 justify-center rounded-full px-3.5', on ? 'bg-foreground' : 'bg-secondary', className)}
    >
      <Text className={cn('text-sm font-semibold', on ? 'text-background' : 'text-foreground', textClassName)}>
        {children}
      </Text>
    </View>
  )
}

/** A row of chips that scrolls sideways and bleeds into the gutters (canvas `.chips`). */
export function Chips({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className={cn('-mx-5', className)}
      contentContainerClassName="flex-row gap-2 px-5"
    >
      {children}
    </ScrollView>
  )
}

interface ChipChoicesProps<T extends string> {
  options: readonly { value: T; label: string }[]
  /** The picked choice; none, while nothing is picked yet. */
  value: T | undefined
  onChange: (value: T) => void
  accessibilityLabel: string
  className?: string
}

/**
 * One choice of several, as chips (canvas `.chip`), on react-native-reusables' ToggleGroup: the group is a radio group
 * named for screen readers, each chip a radio with its checked state. The picked chip fills in. A second tap on the
 * picked chip changes nothing. Put it in `Chips` (or a scroll row of the caller's own) to scroll sideways. The 34 dp
 * chip takes an 8 dp hit slop, so its target reaches Material's 48.
 */
export function ChipChoices<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  className,
}: ChipChoicesProps<T>) {
  const ripple = useRipple()
  const inverseRipple = useRipple('inverse')
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(next) => {
        const picked = options.find((o) => o.value === next)
        if (picked) onChange(picked.value)
      }}
      accessibilityLabel={accessibilityLabel}
      className={cn('gap-2', className)}
    >
      {options.map((o) => {
        const on = o.value === value
        return (
          <ToggleGroupItem
            key={o.value}
            value={o.value}
            hitSlop={8}
            android_ripple={on ? inverseRipple : ripple}
            // The clip keeps the ripple in the pill.
            className={cn(
              'h-auto min-h-8.5 overflow-hidden rounded-full px-3.5',
              on ? 'bg-foreground' : 'bg-secondary',
              rippleOnly(on ? 'active:bg-foreground' : 'active:bg-secondary'),
            )}
          >
            <Text numberOfLines={1} className={cn('text-sm font-semibold', on ? 'text-background' : 'text-foreground')}>
              {o.label}
            </Text>
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}
