import { DAY_LABEL, DayIcon } from '@/components/day-icon'
import { Text } from '@/components/ui/text'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DAY_TYPES, type DayType } from '@/lib/types'
import { cn } from '@/lib/utils'

interface KindGridProps {
  value?: DayType
  onPick: (type: DayType) => void
  disabled?: boolean
}

/**
 * The eleven kinds of day, two to a row (canvas `.kind`): the tile and the name; the picked one outlined. A radio group
 * on react-native-reusables' ToggleGroup; a tap on the picked kind changes nothing.
 */
export function KindGrid({ value, onPick, disabled = false }: KindGridProps) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(next) => {
        const picked = DAY_TYPES.find((t) => t === next)
        if (picked) onPick(picked)
      }}
      disabled={disabled}
      accessibilityLabel="Kind of day"
      className="flex-wrap justify-between gap-y-2"
    >
      {DAY_TYPES.map((t) => (
        <ToggleGroupItem
          key={t}
          value={t}
          className={cn(
            'h-auto min-h-12 w-[48.5%] justify-start gap-2.5 rounded-md bg-background px-3.5 py-1.5',
            t === value && 'border-2 border-foreground',
          )}
        >
          <DayIcon type={t} />
          <Text className="shrink text-base font-semibold text-foreground">{DAY_LABEL[t]}</Text>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
