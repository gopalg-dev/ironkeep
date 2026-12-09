import { Host, RNHostView } from '@expo/ui'
import { ModalBottomSheet, type ModalBottomSheetRef } from '@expo/ui/jetpack-compose'
import { height as heightOf } from '@expo/ui/jetpack-compose/modifiers'
import { useEffect, useRef } from 'react'
import { StyleSheet } from 'react-native'

import type { SheetFrameProps } from './types'

/**
 * Android: Material 3's modal bottom sheet, through Expo UI's Compose layer (the universal BottomSheet takes no back
 * guard and no hosted size). The sheet keeps Material's own insets, which pad its content clear of the status bar, the
 * navigation bar and the keyboard, following the keyboard frame by frame as it slides. Compose owns the size: the
 * hosted view is given the drawer's `height`, which Compose fits into the room above the keyboard, and React Native
 * lays the drawer out in whatever it is given, its scroll taking up the difference. Nothing here listens for the
 * keyboard in JavaScript, whose events arrive only once the keyboard has finished moving.
 */
export function SheetFrame({ onDismiss, holdOnBack, hideRef, color, height, children }: SheetFrameProps) {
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
        // Patched in Expo UI (patches/@expo%2Fui@58.1.1.patch): back only asks, without the predictive shrink.
        properties={{ askOnBackPress: holdOnBack }}
      >
        {/* React Native content goes in an RNHostView (Expo UI's documented setup): without it a scroll view inside
            the sheet's own window found no React root and crashed on the first drag. It takes the size Compose gives
            it, not its content's (`matchContents` would hold the content's full height under the keyboard). */}
        <RNHostView modifiers={[heightOf(height)]}>{children}</RNHostView>
      </ModalBottomSheet>
    </Host>
  )
}
