import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'

import { pressDim } from '@/components/press-feedback'
import { insideCard, SurfaceContext, useSurface } from '@/components/surface'
import { CAPTION, H3 } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { useRipple } from '@/components/use-ripple'
import { cn } from '@/lib/utils'

/** The radio dot of the design: a 22pt ring in the outline colour (3:1 on the card), filled to a 7pt ink ring when on. */
export function RadioDot({ on }: { on: boolean }) {
  return <View className={cn('size-5.5 rounded-full border-2 border-outline', on && 'border-7 border-foreground')} />
}

interface OptionProps {
  title: string
  detail?: string
  selected: boolean
  onPress: () => void
  /** Between the dot and the words: a day tile, a method icon. */
  leading?: ReactNode
  /** At the right edge: a week shape, a count. */
  trailing?: ReactNode
  /** Under the words, inside the card: an editor that opens with the option. */
  children?: ReactNode
  className?: string
}

/**
 * One choice in a list of radio options: a surface card that gets an ink outline when picked. The whole card is the
 * touch target. In a drawer it takes the page's colour, as the canvas's `.sheet .option`, or it vanishes into the sheet.
 */
export function Option({ title, detail, selected, onPress, leading, trailing, children, className }: OptionProps) {
  const surface = useSurface()
  const ripple = useRipple()
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      onPress={onPress}
      android_ripple={ripple}
      // Clips the ripple to the rounded card.
      className={cn(
        'overflow-hidden rounded-xl border-2 p-3.5',
        pressDim('active:opacity-80'),
        surface === 'raised' ? 'border-background bg-background' : 'border-card bg-card',
        selected && 'border-foreground',
        className,
      )}
    >
      <View className="flex-row items-center gap-3.5">
        <RadioDot on={selected} />
        {leading}
        <View className="flex-1">
          <Text className={H3}>{title}</Text>
          {detail ? <Text className={CAPTION}>{detail}</Text> : null}
        </View>
        {trailing}
      </View>
      <SurfaceContext.Provider value={insideCard(surface)}>{children}</SurfaceContext.Provider>
    </Pressable>
  )
}
