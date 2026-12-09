import type { ReactNode } from 'react'
import { Pressable, type PressableProps, View } from 'react-native'

import { pressDim } from '@/components/press-feedback'
import { useSurface } from '@/components/surface'
import { CAPTION, H3, ROW_VALUE } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { useRipple } from '@/components/use-ripple'
import { useLargeText } from '@/lib/use-large-text'
import { cn } from '@/lib/utils'

/**
 * On the page a group is a card and its dividers show the page; in a sheet or a dialog it is the other way round, which
 * a row finds for itself from the surface it is on (`Surface`). A notice is tinted wherever it is.
 */
export type GroupTone = 'card' | 'page' | 'notice'

const ROW_BG: Record<GroupTone, string> = { card: 'bg-card', page: 'bg-background', notice: 'bg-notice' }

/**
 * A rounded group of rows (canvas `.group` and `.row`). The one-pixel gap between rows shows what
 * lies behind the group, which is the design's divider colour on the page and in a sheet alike.
 */
export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={cn('gap-px overflow-hidden rounded-xl', className)}>{children}</View>
}

interface RowProps extends Omit<PressableProps, 'children'> {
  children: ReactNode
  /** Leave it out for the surface's own: a card on the page, the page's colour in a sheet or a dialog. */
  tone?: GroupTone
  /** The 64px row of lists with a thumbnail or a day tile. */
  tall?: boolean
  className?: string
}

/**
 * One row: 56px (or 64px tall), 16px sides, 12px between its parts. Tappable when it has an onPress. At a large font
 * size (`useLargeText`) the body keeps at least three fifths of the row, and what follows it (a value, a button, the
 * chevron) moves under it to the right when it no longer fits beside it, so a name is never squeezed to a few letters.
 */
export function Row({ children, tone, tall = false, className, onPress, ...props }: RowProps) {
  const onRaised = useSurface() === 'raised'
  const large = useLargeText()
  const classes = cn(
    'flex-row items-center gap-3 px-4 py-2',
    large && 'flex-wrap justify-end gap-y-1',
    tall ? 'min-h-16' : 'min-h-14',
    ROW_BG[tone ?? (onRaised ? 'page' : 'card')],
    onPress && pressDim('active:opacity-80'),
    className,
  )
  const ripple = useRipple()
  if (!onPress) {
    // A row that only shows keeps what a screen reader and a test need: read as one line, found by its testID.
    const { accessible, accessibilityLabel, accessibilityRole, accessibilityState, accessibilityValue, testID } = props
    return (
      <View
        className={classes}
        accessible={accessible}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole={accessibilityRole}
        accessibilityState={accessibilityState}
        accessibilityValue={accessibilityValue}
        testID={testID}
      >
        {children}
      </View>
    )
  }
  return (
    // Clipped by its group's rounded corners, which hold the ripple.
    <Pressable accessibilityRole="button" onPress={onPress} android_ripple={ripple} className={classes} {...props}>
      {children}
    </Pressable>
  )
}

/**
 * The part of a row that takes the remaining width: the title and the line under it. At a large font size it takes at
 * least three fifths of the row, which is what moves the row's value under it (see `Row`). It must not shrink there:
 * Yoga keeps a shrinkable body on the line and narrows it, beside a value that cannot shrink, instead of wrapping.
 */
export function RowBody({ children, className }: { children: ReactNode; className?: string }) {
  const large = useLargeText()
  return <View className={cn('min-w-0', large ? 'grow basis-3/5' : 'flex-1', className)}>{children}</View>
}

/** Two lines at most, three at a large font size: a long name wraps instead of being cut. */
export function RowTitle({ children, className }: { children: ReactNode; className?: string }) {
  const large = useLargeText()
  return (
    <Text className={cn(H3, className)} numberOfLines={large ? 3 : 2}>
      {children}
    </Text>
  )
}

export function RowSub({
  children,
  className,
  numberOfLines,
}: {
  children: ReactNode
  className?: string
  /** A long line (a note) is cut after this many; the full text lives where it is edited. */
  numberOfLines?: number
}) {
  return (
    <Text className={cn(CAPTION, className)} numberOfLines={numberOfLines}>
      {children}
    </Text>
  )
}

export function RowValue({ children, className }: { children: ReactNode; className?: string }) {
  return <Text className={cn(ROW_VALUE, className)}>{children}</Text>
}
