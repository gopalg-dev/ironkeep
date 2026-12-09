import type { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'

import { NativeSheet } from '@/components/native-sheet'
import { H2 } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { cn } from '@/lib/utils'

/**
 * The top of a drawer: its title, and under it any line that states a consequence. No ×: every drawer closes the
 * same way, by a drag down or the back key.
 */
export function SheetHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View className="gap-1">
      <Text accessibilityRole="header" className={H2} numberOfLines={2}>
        {title}
      </Text>
      {children}
    </View>
  )
}

/**
 * The inside of a short drawer (canvas `.sheet`): 20px gutters, 16px between blocks, in the native sheet
 * (`NativeSheet`), which fits it and draws the grab bar.
 */
export function SheetBody({
  children,
  className,
  unsaved,
  footer,
  search,
}: {
  children: ReactNode
  className?: string
  /** Edits not yet saved: a drag, a tap outside or the back key asks before they go. */
  unsaved?: boolean
  /** The drawer's action, kept under the body: with the keyboard up it sits on the keyboard. */
  footer?: ReactNode
  /**
   * A search drawer's top, its title and field: it stays over the results as they scroll (`NativeSheet`).
   */
  search?: ReactNode
}) {
  return (
    <NativeSheet unsaved={unsaved} footer={footer} head={search}>
      <View className={cn('gap-4 px-5 pb-6', className)}>{children}</View>
    </NativeSheet>
  )
}

/**
 * The same, for a drawer with more than fits: the native sheet takes a fixed share of the screen, the body scrolls
 * inside it, and the footer stays under the scroll, always in reach.
 */
export function SheetScroll({
  children,
  footer,
  className,
  unsaved,
  page,
}: {
  children: ReactNode
  /**
   * Which page of the drawer is showing, for a drawer that turns pages in place (the exercise drawer's Previous and
   * Next): a new page starts its scroll at the top while the sheet itself stays up.
   */
  page?: string
  /** Stays under the scroll, always in reach: the drawer's Previous and Next. */
  footer?: ReactNode
  className?: string
  /** Edits not yet saved: a drag, a tap outside or the back key asks before they go. */
  unsaved?: boolean
}) {
  return (
    <NativeSheet tall unsaved={unsaved}>
      <ScrollView
        key={page}
        className="flex-1"
        // The sheet moves only once the body is back at its top (Expo UI's nested scrolling).
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        contentContainerClassName={cn('gap-4 px-5 pb-6', className)}
      >
        {children}
      </ScrollView>
      {footer ? <View className="border-border border-t px-5 pt-3 pb-2">{footer}</View> : null}
    </NativeSheet>
  )
}
