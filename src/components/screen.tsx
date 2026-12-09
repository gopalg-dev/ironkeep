import { type ComponentRef, createContext, type ReactNode, useRef, useState } from 'react'
import {
  Animated,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  type ScrollView,
  View,
} from 'react-native'
import { useResolveClassNames } from 'uniwind'

import { BigTitleContext, PageBar, type PageBarContent, type TitleSpan, useTitleCollapse } from '@/components/page-bar'
import { SafeAreaView } from '@/components/safe-area'
import { settleTarget, titleSettle } from '@/components/title-settle'
import { useReduceMotion } from '@/lib/use-reduce-motion'
import { cn, styleNumber } from '@/lib/utils'

/** Set by `Screen`: a child holding something (a row being dragged) stops the page from scrolling under it. */
export const ScrollLockContext = createContext<(locked: boolean) => void>(() => {})

interface ScreenProps {
  children: ReactNode
  /** Sits under the scrolling content, above the safe area: the one primary action and its companions. */
  footer?: ReactNode
  /** Centres the content vertically, for the few screens with little on them. */
  centered?: boolean
  contentClassName?: string
  /** The footer's spacing when something sits under it, like the tab bar. */
  footerClassName?: string
  /** The pinned page bar: its buttons never scroll away, and the page's name joins it once the big title has gone. */
  bar?: PageBarContent
}

/**
 * The frame every screen shares (docs/02-design-brief.md, layout): one column, 20px gutters, the
 * content scrolls, the footer stays, and the page bar stays over the top of the content. No app bar
 * drawn by the navigator; a screen draws its own large title at the top in a `BigTitle`, whose
 * place the bar reads to take its name over.
 */
export function Screen({ children, footer, centered = false, contentClassName, footerClassName, bar }: ScreenProps) {
  const scrollY = useRef(new Animated.Value(0)).current
  // A plain copy of the offset: when the content changes size (a card opens or closes) the scroll
  // view clamps its offset without a scroll event, so the bar would read a stale one; this re-reports it.
  const offset = useRef(0)
  const [viewport, setViewport] = useState(0)
  const [bigTitle, setBigTitle] = useState<TitleSpan | null>(null)
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  // The big title's place in the scroll content, wherever it is nested.
  const measureTitle = (view: ComponentRef<typeof View> | null) => {
    const content = scroller.current?.getInnerViewRef()
    if (!view || !content) return
    view.measureLayout(content, (_x, y, _width, height) => setBigTitle({ y, height }))
  }
  const [locked, setLocked] = useState(false)
  const { nameRange, expanded } = useTitleCollapse(bigTitle)
  const gone = nameRange[1]
  // The scroll view is Animated, which takes styles, so the design's classes are resolved into one.
  const content = useResolveClassNames(cn('px-5 pt-4 pb-8', centered && 'flex-grow justify-center', contentClassName))
  // Where the page's own content ends, read from the room under it, which the room's height never moves: a height
  // taken from the whole content would count the room in it and could chase itself.
  const [contentEnd, setContentEnd] = useState(0)
  const overflow = contentEnd + styleNumber(content.paddingBottom, 0) - viewport
  // Worked out on every render from what was measured, so it follows the title too, which is measured after the page
  // and its content: room sized only when those changed stayed at none, and a short page could not reach its rest.
  const span = { expanded, gone }
  const fit = titleSettle(Boolean(bar?.title && bigTitle), overflow, span)
  const animated = !useReduceMotion()
  // A scroll that comes to rest with the big title part under the bar goes on to the nearer of whole or gone, as an
  // iOS large title settles and Material's app bar snaps: never a cut-off title. Only at rest, so a fling runs its
  // course.
  const settle = (y: number) => {
    const to = settleTarget(y, span, fit)
    if (to !== null) scroller.current?.scrollTo({ y: to, animated })
  }
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
      {/* The bar is placed within the safe area, so it sits under the status bar, not over it. */}
      <View className="flex-1">
        <BigTitleContext.Provider value={measureTitle}>
          <ScrollLockContext.Provider value={setLocked}>
            <Animated.ScrollView
              ref={scroller}
              style={{ flex: 1 }}
              scrollEnabled={!locked}
              onLayout={(e) => setViewport(e.nativeEvent.layout.height)}
              onContentSizeChange={(_w, h) => {
                const max = Math.max(0, h - viewport)
                if (offset.current > max) {
                  offset.current = max
                  scrollY.setValue(max)
                }
              }}
              contentContainerStyle={content}
              keyboardShouldPersistTaps="handled"
              scrollEventThrottle={16}
              // At rest is the end of momentum, which Android sends after every lift of the finger, once the page has
              // held still. iOS sends it only after a fling, so there a lift with no speed is a rest too; on Android a
              // scroll started then is cut off by the page still moving.
              onScrollEndDrag={(e) => {
                if (Platform.OS === 'ios' && !e.nativeEvent.velocity?.y) settle(e.nativeEvent.contentOffset.y)
              }}
              onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.y)}
              onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
                useNativeDriver: true,
                listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
                  offset.current = e.nativeEvent.contentOffset.y
                },
              })}
            >
              {children}
              <View
                style={{ height: fit.room }} // a measured height, which no class can hold
                onLayout={(e) => setContentEnd(e.nativeEvent.layout.y)}
              />
            </Animated.ScrollView>
          </ScrollLockContext.Provider>
        </BigTitleContext.Provider>
        {bar ? <PageBar scrollY={scrollY} nameRange={nameRange} echo={bigTitle !== null} {...bar} /> : null}
      </View>
      {footer ? <View className={cn('gap-1 px-5 pt-2 pb-10', footerClassName)}>{footer}</View> : null}
    </SafeAreaView>
  )
}
