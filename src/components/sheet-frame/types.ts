import type { ReactElement, RefObject } from 'react'

export interface SheetFrameProps {
  /**
   * A drag down, a tap outside or the back key. True when the drawer may close; false keeps it, and the frame brings
   * the sheet back up (a drawer with edits not yet saved asks first).
   */
  onDismiss: () => boolean
  /**
   * Edits not yet saved: the back key and gesture only ask (`onDismiss`) and leave the sheet up. Android's predictive
   * back otherwise shrank the sheet with the gesture and, once it was brought back up, left it shrunk and its buttons
   * off their places.
   */
  holdOnBack: boolean
  /** Filled by the frame: slides the sheet away, resolving once it is gone. */
  hideRef: RefObject<(() => Promise<void>) | null>
  /** The sheet's own colour: the card. */
  color: string | undefined
  /**
   * The drawer's height in dp, all of it with the keyboard down; 0 while it is still being measured. On Android the
   * sheet fits it into the room above the keyboard, and the hosted view takes the size the sheet gives it.
   */
  height: number
  /** One React Native view, hosted in the native sheet. */
  children: ReactElement
}
