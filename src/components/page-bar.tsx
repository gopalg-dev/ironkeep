import { type ComponentRef, createContext, type ReactNode, useContext, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useResolveClassNames } from 'uniwind'

import { H3, HERO_FONT_CAP } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { cn } from '@/lib/utils'

/** Where a screen's big title sits in the scroll content, so the bar can time its name. */
export interface TitleSpan {
  y: number
  height: number
}

/** Set by `Screen`: a screen's big title hands over its view, which `Screen` measures against its scroll content. */
export const BigTitleContext = createContext<(view: ComponentRef<typeof View> | null) => void>(() => {})

/**
 * A screen's big title, so the bar can take the page's name over as it scrolls away. It has to sit inside `Screen`
 * (the context is `Screen`'s), and it is measured against the scroll content, so it may be nested in other views.
 */
export function BigTitle({ className, children }: { className?: string; children: ReactNode }) {
  const report = useContext(BigTitleContext)
  const view = useRef<ComponentRef<typeof View>>(null)
  return (
    <View ref={view} className={className} onLayout={() => report(view.current)}>
      {children}
    </View>
  )
}

export interface PageBarContent {
  /** The page's name, shown small once the big title has slid under the bar. */
  title?: string
  /** The round button on the left, when the page has one (Back). */
  left?: ReactNode
  /** The right-hand control: the menu button, a step count. */
  right?: ReactNode
}

interface PageBarProps extends PageBarContent {
  scrollY: Animated.Value
  /** The scroll offsets over which the page's name comes in, from `useTitleCollapse`. */
  nameRange: [number, number]
  /** The page has its own big title: the bar's name only echoes it, so a screen reader skips it and reads the page's. */
  echo?: boolean
}

const num = (v: unknown, fallback: number): number => (typeof v === 'number' ? v : fallback)

export interface TitleCollapse {
  /** The scroll offsets over which the bar's name comes in. */
  nameRange: [number, number]
  /** The offset at which the big title starts to go under the bar: below it, the big title is whole. */
  expanded: number
}

/**
 * How the big title collapses into the bar. The name comes in while the last quarter of the big title goes under
 * the bar, fully in as the last of it goes: a short crossfade. A big title that rests in the bar's own row (a tab's)
 * is measured from where it rests instead, so the bar's name never shows beside it. `Screen` settles a scroll that
 * stops while the big title is part under the bar to whole or to gone, as an iOS large title does.
 */
export function useTitleCollapse(bigTitle: TitleSpan | null): TitleCollapse {
  const bar = useResolveClassNames('h-18.5')
  const nameFade = useResolveClassNames('h-10')
  const barHeight = num(bar.height, 74)
  const line = bigTitle ? Math.min(barHeight, bigTitle.y) : 0
  const from = Math.max(0, bigTitle ? bigTitle.y + (bigTitle.height * 3) / 4 - line : 0)
  const to = bigTitle ? bigTitle.y + bigTitle.height - line : num(nameFade.height, 40)
  return { nameRange: [from, Math.max(1, to, from + 1)], expanded: bigTitle ? Math.max(0, bigTitle.y - line) : 0 }
}

/**
 * The one page-bar rule (docs/engineering.md): the page's round buttons never scroll away. A slim
 * opaque bar fades in behind them as soon as text would slide under them, and the page's name joins
 * it as the big title slides under the bar, as an iOS large title collapses into its bar. It stays
 * while reading: no hide on scroll down, no pop-in on scroll up. Driven by the scroll offset on the
 * native thread (React Native's Animated with the native driver), so nothing runs per frame in JS.
 *
 * A screen reader meets the bar's buttons first. It walks the page in the order Android sorts it, by place on screen,
 * not by the order of the views: top first, then left, then the taller first, so the scroll view (as high as the bar and
 * taller) came first and the buttons last, after the whole page. The bar therefore starts one pixel higher than the
 * scroll view, padded back down by the same pixel so nothing moves on screen, and stays one real view
 * (`collapsable={false}`), so its buttons are not flattened into the page and sorted beside it.
 */
export function PageBar({ scrollY, nameRange, title, left, right, echo = false }: PageBarProps) {
  // How far the page scrolls before the bar behind buttons is opaque, from the design's classes.
  const fade = useResolveClassNames('h-16')
  const name = scrollY.interpolate({ inputRange: nameRange, outputRange: [0, 1], extrapolate: 'clamp' })
  // Behind buttons the bar fades in as soon as text would slide under them, and is opaque by the time the name is
  // fully in (a tab's name comes in early), so the big title never shows through it. With no buttons it is only the
  // name's backing, so it comes in with the name and never veils the page while the big title is still in view.
  const opaqueAt = Math.min(num(fade.height, 64), nameRange[1])
  const background =
    left || right
      ? scrollY.interpolate({ inputRange: [0, Math.max(1, opaqueAt)], outputRange: [0, 1], extrapolate: 'clamp' })
      : name
  return (
    <View pointerEvents="box-none" collapsable={false} className="absolute inset-x-0 -top-px pt-px">
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: background }]}>
        <View className="flex-1 bg-background" />
      </Animated.View>
      <View pointerEvents="box-none" className="h-18.5 flex-row items-center px-5 pt-4 pb-3.5">
        {left}
        {title ? (
          <Animated.View
            pointerEvents="none"
            importantForAccessibility={echo ? 'no-hide-descendants' : 'auto'}
            accessibilityElementsHidden={echo}
            style={{ opacity: name, flex: 1 }} // style: an animated opacity, which no class can hold
          >
            {/* The page's name again, small: capped like a hero number, so a large font size cannot cut it in the bar. */}
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={HERO_FONT_CAP}
              className={cn(H3, left ? 'ml-3' : '')}
              numberOfLines={1}
            >
              {title}
            </Text>
          </Animated.View>
        ) : (
          <View className="flex-1" />
        )}
        {right}
      </View>
    </View>
  )
}
