import { type ComponentRef, createContext, type ReactNode, useRef, useState } from 'react'
import { Animated, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, View } from 'react-native'
import { useResolveClassNames } from 'uniwind'

import { BigTitleContext, PageBar, type PageBarContent, type TitleSpan, useTitleCollapse } from '@/components/page-bar'
import { SafeAreaView } from '@/components/safe-area'
import { useReduceMotion } from '@/lib/use-reduce-motion'
import { cn } from '@/lib/utils'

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
  const viewport = useRef(0)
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
  const animated = !useReduceMotion()
  const collapses = Boolean(bar?.title && bigTitle)
  const gone = nameRange[1]
  // A page that scrolls, but not as far as the big title's going under the bar, gets the few points it lacks as blank
  // room at its foot, so it can settle collapsed and its end stays in reach.
  const contentHeight = useRef(0)
  const roomRef = useRef(0)
  const [room, setRoom] = useState(0)
  const fitRoom = () => {
    const max = contentHeight.current - roomRef.current - viewport.current
    const need = collapses && max > 0 && max < gone ? Math.ceil(gone - max) : 0
    if (need !== roomRef.current) {
      roomRef.current = need
      setRoom(need)
    }
  }
  // A scroll that comes to rest with the big title part under the bar goes on to the nearer of whole or gone, as an
  // iOS large title settles: never a cut-off title.
  const settle = (y: number) => {
    if (!collapses || y <= expanded || y >= gone) return
    scroller.current?.scrollTo({ y: gone - y < y - expanded ? gone : expanded, animated })
  }
  // The scroll view is Animated, which takes styles, so the design's classes are resolved into one.
  const content = useResolveClassNames(cn('px-5 pt-4 pb-8', centered && 'flex-grow justify-center', contentClassName))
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
              onLayout={(e) => {
                viewport.current = e.nativeEvent.layout.height
                fitRoom()
              }}
              onContentSizeChange={(_w, h) => {
                contentHeight.current = h
                fitRoom()
                const max = Math.max(0, h - viewport.current)
                if (offset.current > max) {
                  offset.current = max
                  scrollY.setValue(max)
                }
              }}
              contentContainerStyle={content}
              keyboardShouldPersistTaps="handled"
              scrollEventThrottle={16}
              onScrollEndDrag={(e) => {
                // A fling goes on into momentum, which settles when it ends.
                if (!e.nativeEvent.velocity?.y) settle(e.nativeEvent.contentOffset.y)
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
              {room > 0 ? <View style={{ height: room }} /* a measured height, which no class can hold */ /> : null}
            </Animated.ScrollView>
          </ScrollLockContext.Provider>
        </BigTitleContext.Provider>
        {bar ? <PageBar scrollY={scrollY} nameRange={nameRange} echo={bigTitle !== null} {...bar} /> : null}
      </View>
      {footer ? <View className={cn('gap-1 px-5 pt-2 pb-10', footerClassName)}>{footer}</View> : null}
    </SafeAreaView>
  )
}
