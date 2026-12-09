import { rippleOnly } from '@/components/press-feedback'
import { Text } from '@/components/ui/text'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useRipple } from '@/components/use-ripple'
import { cn } from '@/lib/utils'

interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  accessibilityLabel: string
  className?: string
}

/**
 * A few choices side by side (canvas `.seg`), on react-native-reusables' ToggleGroup, which gives the group its
 * radio-group role and each choice its radio role and checked state. The picked choice takes the picked chip's ink fill,
 * so it stands out in every theme (a raised card-coloured pill read 1.2:1 against the track). Each choice keeps its
 * words on one line and grows with the font size; when the words no longer fit side by side, choices wrap to a second
 * row instead of breaking a word. One always stays picked: a second tap on the picked choice changes nothing.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  className,
}: SegmentedProps<T>) {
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
      className={cn('flex-wrap gap-0.75 rounded-md bg-secondary p-0.75', className)}
    >
      {options.map((o) => {
        const on = o.value === value
        return (
          <ToggleGroupItem
            key={o.value}
            value={o.value}
            android_ripple={on ? inverseRipple : ripple}
            // The clip keeps the ripple in the choice.
            className={cn(
              'h-auto min-h-11 shrink-0 grow basis-auto overflow-hidden rounded-sm px-3',
              on && 'bg-foreground',
              rippleOnly(on ? 'active:bg-foreground' : 'active:bg-transparent'),
            )}
          >
            <Text
              numberOfLines={1}
              className={cn('text-base font-semibold', on ? 'text-background' : 'text-muted-foreground')}
            >
              {o.label}
            </Text>
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}
