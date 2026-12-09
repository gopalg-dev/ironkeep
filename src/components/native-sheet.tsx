import { useNavigation, useRoute } from 'expo-router'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Keyboard, Pressable, ScrollView, useWindowDimensions, View } from 'react-native'
import { useResolveClassNames } from 'uniwind'

import { BTN_DANGER, BTN_SM, BTN_SM_TEXT } from '@/components/button-styles'
import { SheetFrame } from '@/components/sheet-frame'
import { fitHeight, keptHeight, type SheetParts } from '@/components/sheet-height'
import { SurfaceContext } from '@/components/surface'
import { H3 } from '@/components/typography'
import { Button } from '@/components/ui/button'
import { Text } from '@/components/ui/text'
import { cn } from '@/lib/utils'

/** A tall drawer's share of the screen. */
const TALL = 0.8
/** The most of the screen a short drawer may take before its content scrolls. */
const MOST = 0.9
/** Material's widest bottom sheet, in dp. */
const SHEET_MAX_WIDTH = 640

/**
 * Every drawer: Expo UI's native bottom sheet (Material 3 on Android, `SheetFrame`), holding a route's content. It
 * replaced the stack's form sheet, whose drag Android refused when it began on a field or a button
 * (react-native-screens issue 2692); this one follows a drag from anywhere, and a scrolled body scrolls back to its top
 * before the sheet moves. The route is a see-through modal; a drag down, a tap outside and the back key all go back.
 *
 * The drawer states its height and the sheet does the rest (`SheetFrame`): a tall drawer takes a fixed share of the
 * screen; a short one all of its content, measured from its parts (`fitHeight`): it grows as its content loads in,
 * never shrinks, and holds still once the user touches it (`keptHeight`). With the keyboard up the sheet rides it, frame by frame, and fits the drawer into the room
 * above it: the scroll gives up the difference while what sits above it (a search drawer's `head`) and below it (the
 * footer) stay in view, so the field being typed in and the drawer's action are always in reach.
 *
 * A drawer with edits not yet saved (`unsaved`) does not drop them on a drag, a tap outside or the back key: the sheet
 * comes back up with a line that asks, Keep editing or Discard.
 */
export function NativeSheet({
  children,
  tall = false,
  unsaved = false,
  footer,
  head,
}: {
  children: ReactNode
  tall?: boolean
  unsaved?: boolean
  /** A short drawer's top, kept over its scroll: the title and a search field. */
  head?: ReactNode
  /** A short drawer's action, kept under its scroll: with the keyboard up it sits on the keyboard, always in reach. */
  footer?: ReactNode
}) {
  const navigation = useNavigation()
  const route = useRoute()
  const [asking, setAsking] = useState(false)
  // The drawer is a window of its own, and Android hands focus back to the field below when it closes, which brings
  // the keyboard back up unasked. Opening a drawer ends the typing below, so that field lets go now. No drawer
  // focuses a field of its own as it opens, so this only ever reaches the screen underneath.
  useEffect(() => {
    Keyboard.dismiss()
  }, [])
  // Edits undone put the question away: edits made again later do not bring it back unasked.
  useEffect(() => {
    if (!unsaved) setAsking(false)
  }, [unsaved])
  const card = useResolveClassNames('bg-card')
  const { height: screen, width: screenWidth } = useWindowDimensions()
  // The content's width, given outright: from the host alone it was unbounded, so pictures took their own width.
  const width = Math.min(screenWidth, SHEET_MAX_WIDTH)
  // A short drawer's parts, measured as they are laid out; its height is worked out from them every render.
  const [parts, setParts] = useState<SheetParts>({ above: 0, below: 0, content: 0 })
  const measure = (part: keyof SheetParts, value: number) =>
    setParts((p) => (p[part] === value ? p : { ...p, [part]: value }))
  const [kept, setKept] = useState(0)
  // The first touch settles it: from then on what the user does inside scrolls and the sheet stays put.
  const [held, setHeld] = useState(false)
  const height = keptHeight(kept, tall ? Math.round(screen * TALL) : fitHeight(parts, Math.round(screen * MOST)), held)
  // Held from one render to the next (React's "storing information from previous renders").
  if (height !== kept) setKept(height)
  // A drag, a tap outside, the back key and the grab bar all ask to close; edits not yet saved ask first.
  const hide = useRef<(() => Promise<void>) | null>(null)
  // Leaves the route once only: a second dismissal (the back key during the slide) would pop the page beneath too.
  const left = useRef(false)
  const leave = () => {
    if (left.current) return
    left.current = true
    // This drawer's own route, not the top one: a link opened while the drawer was up (a notification, the widget)
    // puts its page above this route, and a plain back took that page and left the drawer's empty window on top.
    navigation.dispatch({ type: 'POP', payload: { count: 1 }, source: route.key, target: navigation.getState()?.key })
  }
  // A drag, a tap outside and the back key have already slid the sheet away; the grab bar and Discard slide it first.
  const slideAway = () => {
    void (hide.current?.() ?? Promise.resolve()).then(leave)
  }
  const close = () => {
    if (unsaved) {
      setAsking(true)
      return false
    }
    leave()
    return true
  }
  const grab = (
    // Our own grab bar, in the design's colour, in place of Material's. Like Material's, it is a button too: a screen
    // reader reaches it, and a tap closes the drawer.
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close"
      onPress={() => {
        if (unsaved) setAsking(true)
        else slideAway()
      }}
      className="min-h-8 items-center justify-center pt-2.5 pb-1.5"
    >
      <View className="h-1 w-9 rounded-sm bg-outline" />
    </Pressable>
  )
  return (
    <SheetFrame
      onDismiss={close}
      holdOnBack={unsaved}
      hideRef={hide}
      color={typeof card.backgroundColor === 'string' ? card.backgroundColor : undefined}
      height={height}
    >
      {/* The sheet is card-coloured: the cards and groups in it take the page's colour (see `Surface`). */}
      <SurfaceContext.Provider value="raised">
        <View
          style={{ width }} // style: the sheet's width from the window at run time
          className="flex-1"
          onTouchStart={() => setHeld(true)}
        >
          <View className="shrink-0" onLayout={(e) => measure('above', e.nativeEvent.layout.height)}>
            {grab}
            {!tall && head ? <View className="gap-4 px-5 pb-4">{head}</View> : null}
          </View>
          {tall ? (
            <View className="flex-1">{children}</View>
          ) : (
            <ScrollView
              className="flex-1"
              onContentSizeChange={(_, h) => measure('content', h)}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          )}
          <View className="shrink-0" onLayout={(e) => measure('below', e.nativeEvent.layout.height)}>
            {!tall && footer ? <View className="px-5 pb-6">{footer}</View> : null}
            {asking && unsaved ? (
              <View accessibilityLiveRegion="polite" className="gap-3 border-border border-t px-5 pt-3 pb-2">
                <Text className={H3}>Discard changes?</Text>
                <View className="flex-row gap-2">
                  <Button variant="secondary" className={cn(BTN_SM, 'flex-1')} onPress={() => setAsking(false)}>
                    <Text className={BTN_SM_TEXT}>Keep editing</Text>
                  </Button>
                  <Button variant="destructive" className={cn(BTN_SM, BTN_DANGER, 'flex-1')} onPress={slideAway}>
                    <Text className={BTN_SM_TEXT}>Discard</Text>
                  </Button>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </SurfaceContext.Provider>
    </SheetFrame>
  )
}
