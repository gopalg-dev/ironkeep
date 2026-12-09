import { BottomSheet, RNHostView } from '@expo/ui'
import { useEffect, useState } from 'react'
import { View } from 'react-native'

import type { SheetFrameProps } from './types'

/**
 * Other platforms: Expo UI's universal bottom sheet, sized by its content: the drawer held at its `height`. The
 * platform's sheet moves clear of the keyboard itself. A drawer that may not close yet is presented again, so
 * `holdOnBack` needs nothing more here.
 */
export function SheetFrame({ onDismiss, hideRef, color, height, children }: SheetFrameProps) {
  const [shown, setShown] = useState(true)
  useEffect(() => {
    // The universal sheet has no hide of its own to await: the route's leaving takes it away.
    hideRef.current = () => Promise.resolve()
  }, [hideRef])
  return (
    <BottomSheet
      isPresented={shown}
      onDismiss={() => {
        if (onDismiss()) return
        setShown(false)
        requestAnimationFrame(() => setShown(true))
      }}
      showDragIndicator={false}
      contentPadding={0}
      containerColor={color}
    >
      <RNHostView matchContents={{ vertical: true }}>
        <View
          style={{ height }} // style: a measured height, which no class can hold
        >
          {children}
        </View>
      </RNHostView>
    </BottomSheet>
  )
}
