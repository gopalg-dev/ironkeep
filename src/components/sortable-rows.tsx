import { useFocusEffect } from 'expo-router'
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react-native'
import { type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  Animated,
  Easing,
  PanResponder,
  type PanResponderInstance,
  Pressable,
  View,
} from 'react-native'

import { ScrollLockContext } from '@/components/screen'
import { Icon } from '@/components/ui/icon'
import { useReduceMotion } from '@/lib/use-reduce-motion'
import { cn } from '@/lib/utils'

interface SortableRowsProps<T extends { id: string }> {
  items: T[]
  /** What a row is called on its grip, for screen readers. */
  nameOf: (item: T) => string
  /** Saves the new order. The list shows it straight away, then whatever `items` holds once this settles. */
  onReorder: (ids: string[]) => Promise<void>
  /** One row. Put `grip` where the drag handle goes; the rest of the row keeps its own taps. */
  children: (item: T, grip: ReactNode, index: number) => ReactNode
  /** Between rows, as the group draws its dividers. */
  gap?: number
}

/** How long a row takes to glide to its slot; 0 when the system asks for less motion. */
const SLIDE_MS = 160
const glide = (v: Animated.Value, to: number, ms: number) =>
  Animated.timing(v, { toValue: to, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: true })

/** Where each row's top sits when the rows stand in `order`, and the height of the lot. */
function layoutOf(order: string[], heights: Record<string, number>, gap: number) {
  const tops = new Map<string, number>()
  let y = 0
  for (const id of order) {
    tops.set(id, y)
    y += (heights[id] ?? 0) + gap
  }
  return { tops, total: Math.max(0, y - gap) }
}

/** `order` with `id` taken out and put back at `slot`. */
function placed(order: string[], id: string, slot: number): string[] {
  const rest = order.filter((x) => x !== id)
  rest.splice(slot, 0, id)
  return rest
}

/** The slot a row whose middle is at `centre` takes among the other rows: past each one it has crossed the middle of. */
function slotAt(others: string[], heights: Record<string, number>, gap: number, centre: number): number {
  let slot = 0
  let y = 0
  for (const id of others) {
    const h = heights[id] ?? 0
    if (centre > y + h / 2) slot++
    y += h + gap
  }
  return slot
}

const joined = (ids: string[]): string => ids.join('|')

/** Each row's offset node and the slot it was last sent to. */
interface Nodes {
  pos: Map<string, Animated.Value>
  placedAt: Map<string, number>
}

/** The row's offset node, made at its first absolute layout with the row already in place. */
function nodeFor(nodes: Nodes, id: string, top: number): Animated.Value {
  const made = nodes.pos.get(id)
  if (made) return made
  const v = new Animated.Value(top)
  nodes.pos.set(id, v)
  nodes.placedAt.set(id, top)
  return v
}

/** How far a finger may travel on a grip and still count as a tap, in dp. */
const TAP_SLOP = 4

/** A screen reader's two ways to move a row without dragging, offered on its grip where they apply. */
const MOVE_ACTIONS = { up: { name: 'moveUp', label: 'Move up' }, down: { name: 'moveDown', label: 'Move down' } }

/**
 * A list reordered by holding a row's grip and dragging it. Only the grip starts a drag, so a swipe
 * on the rest of the row still scrolls the page; the page's scroll is held while a row is in the hand.
 * A row also moves without a drag (WCAG 2.5.7): a tap on its grip puts up and down arrows in the grip's place, each
 * tap of one moving the row a place, until another grip is tapped or the screen is left. A screen reader has the same
 * as actions on the grip, Move up and Move down, and hears where the row now is.
 *
 * The rows are laid out by hand (the pattern of react-native-sortable-list): each measures its own
 * height, then sits at an absolute offset held by one Animated value that stays attached to it for
 * good. A drag moves the held row with the finger and glides the others to the slots of the live
 * order; a drop glides the held row into its slot, and the new order changes nothing on screen, as
 * every row is already where that order puts it. Nothing is reset or re-based, so the native-driven
 * transforms and React's renders never fall out of step (which left rows stuck off their place on
 * the new architecture whenever a transform was switched between an animated value and a plain number).
 */
export function SortableRows<T extends { id: string }>({
  items,
  nameOf,
  onReorder,
  children,
  gap = 1,
}: SortableRowsProps<T>) {
  const lockScroll = useContext(ScrollLockContext)
  const slideMs = useReduceMotion() ? 0 : SLIDE_MS
  const [heights, setHeights] = useState<Record<string, number>>({})
  // The order after a drop, until `items` comes back in it.
  const [shown, setShown] = useState<string[] | null>(null)
  const [drag, setDrag] = useState<{ id: string; slot: number } | null>(null)
  // The row whose grip was tapped: it shows arrows in its grip's place.
  const [picked, setPicked] = useState<string | null>(null)
  useFocusEffect(useCallback(() => () => setPicked(null), []))
  const nodes = useRef<Nodes>({ pos: new Map(), placedAt: new Map() })

  const ids = items.map((i) => i.id)
  const idsKey = joined(ids)
  const base = shown && shown.length === ids.length && shown.every((id) => ids.includes(id)) ? shown : ids
  const measured = base.every((id) => heights[id] !== undefined)
  const order = drag ? placed(base, drag.id, drag.slot) : base
  const { tops, total } = layoutOf(order, heights, gap)
  const dragId = drag?.id

  // Once `items` arrives in the dropped order, it is the order.
  useEffect(() => {
    if (shown && joined(shown) === idsKey) setShown(null)
  }, [shown, idsKey])

  const posOf = (id: string): Animated.Value => nodeFor(nodes.current, id, tops.get(id) ?? 0)

  const live = useRef({ base, heights, gap, drag, total, lockScroll, onReorder })
  live.current = { base, heights, gap, drag, total, lockScroll, onReorder }

  // Every row not in the hand glides to its slot whenever the order or a height changes.
  useEffect(() => {
    if (!measured) return
    const n = nodes.current
    for (const [id, top] of tops) {
      if (id === dragId || n.placedAt.get(id) === top) continue
      n.placedAt.set(id, top)
      glide(nodeFor(n, id, top), top, slideMs).start()
    }
  }, [measured, tops, dragId, slideMs])

  // One responder per row, made the first time the row renders; the handlers read everything else through `live`.
  const responders = useRef(new Map<string, PanResponderInstance>()).current
  const responderFor = (id: string): PanResponderInstance => {
    const made = responders.get(id)
    if (made) return made
    let startTop = 0
    let moved = false
    const r = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const { base: b, heights: h, gap: g, lockScroll: lock } = live.current
        lock(true)
        startTop = layoutOf(b, h, g).tops.get(id) ?? 0
        moved = false
        setDrag({ id, slot: b.indexOf(id) })
      },
      onPanResponderMove: (_e, g) => {
        const { base: b, heights: h, gap: gp, drag: d, total: t } = live.current
        if (Math.abs(g.dy) > TAP_SLOP) moved = true
        const height = h[id] ?? 0
        const y = Math.max(0, Math.min(t - height, startTop + g.dy))
        posOf(id).setValue(y)
        const others = b.filter((x) => x !== id)
        const slot = slotAt(others, h, gp, y + height / 2)
        if (d && slot !== d.slot) setDrag({ id, slot })
      },
      onPanResponderRelease: () => {
        finish(id)
        // A tap, not a drag: the row's arrows come up in the grip's place.
        if (!moved) setPicked(id)
      },
      onPanResponderTerminate: () => finish(id),
    })
    responders.set(id, r)
    return r
  }

  /** A move by an arrow or a screen reader: the row goes one place up or down, the others glide, the save follows. */
  function step(id: string, by: -1 | 1) {
    const { base: b } = live.current
    const at = b.indexOf(id) + by
    if (at < 0 || at >= b.length) return
    const next = placed(b, id, at)
    setShown(next)
    void live.current.onReorder(next)
    const item = items.find((i) => i.id === id)
    if (item) AccessibilityInfo.announceForAccessibility(`${nameOf(item)}, ${at + 1} of ${b.length}`)
  }

  /** The held row glides into its slot; the order then takes it, and the save follows. */
  function finish(id: string) {
    const { base: b, heights: h, gap: g, drag: d, lockScroll: unlock, onReorder: save } = live.current
    unlock(false)
    if (!d) return
    const next = placed(b, id, d.slot)
    const top = layoutOf(next, h, g).tops.get(id) ?? 0
    nodes.current.placedAt.set(id, top)
    glide(posOf(id), top, slideMs).start(() => {
      setDrag(null)
      if (joined(next) === joined(b)) return
      setShown(next)
      void save(next)
    })
  }

  return (
    <View style={measured ? { height: total } : undefined}>
      {base.map((id, index) => {
        const item = items.find((i) => i.id === id)
        if (!item) return null
        const held = drag?.id === id
        const name = nameOf(item)
        const first = index === 0
        const last = index === base.length - 1
        const arrow = (by: -1 | 1) => {
          const end = by < 0 ? first : last
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Move ${name} ${by < 0 ? 'up' : 'down'}`}
              accessibilityState={{ disabled: end }}
              disabled={end}
              onPress={() => step(id, by)}
              hitSlop={{ left: 12, right: 12 }}
              className={cn('h-8 w-6 items-center justify-center', end && 'opacity-30')}
            >
              <Icon as={by < 0 ? ChevronUp : ChevronDown} className="size-5 text-foreground" />
            </Pressable>
          )
        }
        const grip =
          picked === id ? (
            <View>
              {arrow(-1)}
              {arrow(1)}
            </View>
          ) : (
            <View
              {...responderFor(id).panHandlers}
              accessibilityRole="button"
              accessibilityLabel={`Move ${name}`}
              accessibilityValue={{ text: `${index + 1} of ${base.length}` }}
              accessibilityActions={[...(first ? [] : [MOVE_ACTIONS.up]), ...(last ? [] : [MOVE_ACTIONS.down])]}
              onAccessibilityAction={(e) => {
                if (e.nativeEvent.actionName === MOVE_ACTIONS.up.name) step(id, -1)
                if (e.nativeEvent.actionName === MOVE_ACTIONS.down.name) step(id, 1)
              }}
              hitSlop={8}
              className="h-11 w-6 items-center justify-center"
            >
              <Icon as={GripVertical} className="size-4.5 text-muted-foreground" />
            </View>
          )
        return (
          <Animated.View
            key={id}
            onLayout={(e) => {
              const height = e.nativeEvent.layout.height
              setHeights((h) => (h[id] === height ? h : { ...h, [id]: height }))
            }}
            style={
              measured
                ? [
                    { position: 'absolute', left: 0, right: 0, top: 0, transform: [{ translateY: posOf(id) }] },
                    held ? { zIndex: 1, elevation: 1 } : null,
                  ]
                : undefined
            }
            className={cn(!measured && index > 0 && gap === 1 && 'mt-px', held && 'opacity-90')}
          >
            {children(item, grip, index)}
          </Animated.View>
        )
      })}
    </View>
  )
}
