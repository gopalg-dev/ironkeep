import { BottomSheet, RNHostView } from '@expo/ui'
import { useEffect, useState } from 'react'

import type { SheetFrameProps } from './types'

/**
 * Other platforms: Expo UI's universal bottom sheet. A drawer that may not close yet is presented again, so
 * `holdOnBack` needs nothing more here.
 */
export function SheetFrame({ onDismiss, hideRef, color, children }: SheetFrameProps) {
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
      <RNHostView matchContents={{ vertical: true }}>{children}</RNHostView>
    </BottomSheet>
  )
}
