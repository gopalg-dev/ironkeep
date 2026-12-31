import { type ComponentRef, type ReactNode, useRef } from 'react'
import { AccessibilityInfo, findNodeHandle, KeyboardAvoidingView, Modal, Pressable, View } from 'react-native'

import { SurfaceContext } from '@/components/surface'
import { cn } from '@/lib/utils'

interface DialogProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  className?: string
  /** Fills the screen but for a 16px margin, for a dialog that holds a long list (the web's 90%-tall dialog). */
  fill?: boolean
}

/**
 * The centred dialog of the design (canvas `.dialog`): a scrim and a card with 32px side margins.
 * A native modal with the platform's fade; the hardware back and a tap on the scrim close it.
 *
 * For a screen reader: the modal is its own window, so the page behind is out of reach; on open the
 * reader's focus is moved into the card, and the full-screen scrim is hidden from it (it would read as
 * one giant "Close" button) since every dialog carries its own Cancel and the back key also closes it.
 */
export function Dialog({ open, onClose, children, className, fill = false }: DialogProps) {
  const card = useRef<ComponentRef<typeof View>>(null)
  const focusCard = () => {
    const tag = card.current ? findNodeHandle(card.current) : null
    if (tag) AccessibilityInfo.setAccessibilityFocus(tag)
  }
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
      onShow={focusCard}
    >
      {/* The dialog keeps above the keyboard: a filling one shrinks, any other moves up, so its buttons stay in reach. */}
      <KeyboardAvoidingView
        behavior="padding"
        className={cn('flex-1 justify-center bg-scrim', fill ? 'px-4 pt-14 pb-10' : 'px-8')}
      >
        <Pressable aria-hidden className="absolute inset-0" onPress={onClose} />
        <View
          ref={card}
          accessibilityViewIsModal
          className={cn('rounded-2xl bg-card', fill ? 'flex-1 overflow-hidden' : 'gap-4 px-5 pt-6 pb-5', className)}
        >
          {/* The card is the card colour: the cards and groups in it take the page's colour (see `Surface`). */}
          <SurfaceContext.Provider value="raised">{children}</SurfaceContext.Provider>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
