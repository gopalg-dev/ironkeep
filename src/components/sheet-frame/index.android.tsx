import { Host, RNHostView } from '@expo/ui'
import { ModalBottomSheet, type ModalBottomSheetRef } from '@expo/ui/jetpack-compose'
import { useEffect, useRef } from 'react'
import { StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { SheetFrameProps } from './types'

/**
 * Android: Material 3's modal bottom sheet, through Expo UI's Compose layer rather than its universal BottomSheet, for
 * one setting the universal one does not take: `contentWindowInsets`. Given only the top inset, the sheet no longer
 * pads its content for the keyboard, so it neither moves nor resizes when a field takes focus (it replayed its
 * opening slide each time); the content clears the keyboard and the navigation bar itself (`NativeSheet`).
 */
export function SheetFrame({ onDismiss, holdOnBack, hideRef, color, children }: SheetFrameProps) {
  const insets = useSafeAreaInsets()
  const sheet = useRef<ModalBottomSheetRef>(null)
  useEffect(() => {
    hideRef.current = () => sheet.current?.hide() ?? Promise.resolve()
  }, [hideRef])
  return (
    // Fills the parent so the host is never a zero-size view, as Expo UI's own BottomSheet does.
    <Host style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* style: Expo UI's Host is sized by a style object, not a class */}
      <ModalBottomSheet
        ref={sheet}
        // Material hides the sheet before it asks; a drawer that may not close yet is brought back up.
        onDismissRequest={() => {
          if (!onDismiss()) void sheet.current?.expand()
        }}
        showDragHandle={false}
        skipPartiallyExpanded
        containerColor={color}
        contentWindowInsets={{ top: insets.top }}
        // Patched in Expo UI (patches/@expo%2Fui@58.1.1.patch): back only asks, without the predictive shrink.
        properties={{ askOnBackPress: holdOnBack }}
      >
        {/* React Native content goes in an RNHostView (Expo UI's documented setup): without it a scroll view inside
            the sheet's own window found no React root and crashed on the first drag. */}
        <RNHostView matchContents={{ vertical: true }}>{children}</RNHostView>
      </ModalBottomSheet>
    </Host>
  )
}
