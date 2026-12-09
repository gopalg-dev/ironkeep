import { Minus, Plus } from 'lucide-react-native'
import { View } from 'react-native'

import { IconButton } from '@/components/icon-button'
import { adjustable, fmtStep, stepValue } from '@/components/stepper'
import { BIG_NUMBER, CAPTION, HERO_FONT_CAP, NUMBER } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { cn } from '@/lib/utils'

interface SetPadProps {
  label: string
  value: number
  unit?: string
  /** The number is a target, not yet the lifter's own: shown quiet. */
  muted?: boolean
  /** A line under the number: the plates a side (see `plateLine`). */
  note?: string
  step: number
  min?: number
  onChange: (value: number) => void
  lessLabel: string
  moreLabel: string
  className?: string
}

/** One number of the set being worked (canvas: the weight and reps pads): the number big, less and more under it. */
export function SetPad({
  label,
  value,
  unit,
  muted = false,
  note,
  step,
  min = 0,
  onChange,
  lessLabel,
  moreLabel,
  className,
}: SetPadProps) {
  const less = () => onChange(stepValue(value, -step, min))
  const more = () => onChange(stepValue(value, step, min))
  return (
    <View
      {...adjustable({ label, value, unit, note, onLess: less, onMore: more })}
      className={cn('flex-1 items-center gap-2 rounded-xl bg-background px-2 py-3', className)}
    >
      <Text className={CAPTION}>{label}</Text>
      <View className="flex-row items-baseline">
        <Text
          maxFontSizeMultiplier={HERO_FONT_CAP}
          className={cn(BIG_NUMBER, 'text-5xl', muted && 'text-muted-foreground')}
        >
          {fmtStep(value)}
        </Text>
        {unit ? <Text className="ml-1 text-lg font-semibold text-muted-foreground">{unit}</Text> : null}
      </View>
      {note ? <Text className={cn(CAPTION, NUMBER, 'text-center')}>{note}</Text> : null}
      <View className="flex-row gap-3">
        <IconButton as={Minus} tone="surface" accessibilityLabel={lessLabel} onPress={less} />
        <IconButton as={Plus} tone="surface" accessibilityLabel={moreLabel} onPress={more} />
      </View>
    </View>
  )
}
