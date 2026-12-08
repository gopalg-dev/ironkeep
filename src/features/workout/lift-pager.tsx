import { type ComponentRef, type ReactNode, useEffect, useRef } from 'react'
import { type NativeScrollEvent, type NativeSyntheticEvent, ScrollView, useWindowDimensions, View } from 'react-native'

import { useReduceMotion } from '@/lib/use-reduce-motion'

interface LiftPagerProps {
  /** The lift on screen. Changing it from outside ("Next lift") scrolls to it. */
  at: number
  /** One key per lift, in order (the lift's id). */
  ids: string[]
  /** A swipe settled on another lift. */
  onChange: (to: number) => void
  /** One lift's page. */
  children: (index: number) => ReactNode
}

/**
 * Zen's lifts side by side in React Native's own paging scroll view, as the Today alert deck pages: the native
 * scroller follows the finger, flings and snaps a lift at a time, so the swipe never waits on JavaScript. The pager
 * spans the screen's full width (it undoes `Screen`'s `px-5` and each page puts it back), so lifts slide edge to edge
 * with a gap between them. Lifts off screen are hidden from screen readers; the row is as tall as the tallest lift.
 */
export function LiftPager({ at, ids, onChange, children }: LiftPagerProps) {
  const { width } = useWindowDimensions()
  const animated = !useReduceMotion()
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  // Where the scroller rests, so a lift set from outside scrolls there and one the swipe settled on does not scroll again.
  const shown = useRef(at)

  useEffect(() => {
    if (shown.current === at) return
    shown.current = at
    scroller.current?.scrollTo({ x: at * width, animated })
  }, [at, width, animated])

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const to = Math.max(0, Math.min(ids.length - 1, Math.round(e.nativeEvent.contentOffset.x / width)))
    if (to === shown.current) return
    shown.current = to
    onChange(to)
  }

  return (
    <ScrollView
      ref={scroller}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      contentOffset={{ x: at * width, y: 0 }}
      onMomentumScrollEnd={settle}
      className="-mx-5"
    >
      {ids.map((id, i) => (
        <View
          key={id}
          // The width is the window's, known only at run time.
          style={{ width }}
          className="px-5"
          accessibilityElementsHidden={i !== at}
          importantForAccessibility={i === at ? 'auto' : 'no-hide-descendants'}
        >
          {children(i)}
        </View>
      ))}
    </ScrollView>
  )
}
