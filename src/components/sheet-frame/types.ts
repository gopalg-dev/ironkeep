import type { ReactElement, RefObject } from 'react'

export interface SheetFrameProps {
  /**
   * A drag down, a tap outside or the back key. True when the drawer may close; false keeps it, and the frame brings
   * the sheet back up (a drawer with edits not yet saved asks first).
   */
  onDismiss: () => boolean
  /** Filled by the frame: slides the sheet away, resolving once it is gone. */
  hideRef: RefObject<(() => Promise<void>) | null>
  /** The sheet's own colour: the card. */
  color: string | undefined
  /** One React Native view, hosted in the native sheet. */
  children: ReactElement
}
