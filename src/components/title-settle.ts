/**
 * How a page with a big title that collapses into its bar scrolls (`Screen`): the blank room it needs at its foot, and
 * where a scroll that comes to rest goes on to. Offsets are the scroll view's, in points.
 */
export interface TitleSettle {
  /** Whether the page scrolls and has a title to collapse: without both there is nothing to settle. */
  collapses: boolean
  /** Blank room under the content, so a page shorter than the title's way out can still rest with it gone. */
  room: number
  /** The furthest the page scrolls, room included. */
  end: number
}

export interface TitleSpanOffsets {
  /** The offset with the big title whole under the bar. */
  expanded: number
  /** The offset with the big title gone under the bar. */
  gone: number
}

/** `overflow` is how far the content, without any room, reaches past the visible page. */
export function titleSettle(hasTitle: boolean, overflow: number, { expanded, gone }: TitleSpanOffsets): TitleSettle {
  const collapses = hasTitle && overflow > 0 && gone > expanded
  const room = collapses && overflow < gone ? Math.ceil(gone - overflow) : 0
  return { collapses, room, end: Math.max(0, overflow + room) }
}

/**
 * Where a scroll at rest at `y` goes on to: the nearer of whole or gone while the title is part under the bar, never past
 * the page's end, and nowhere (null) when it is already there or outside that stretch. Aiming past the end left the
 * scroll view short of the target, and every rest that followed asked again.
 */
export function settleTarget(y: number, span: TitleSpanOffsets, settle: TitleSettle): number | null {
  const { expanded, gone } = span
  if (!settle.collapses || y <= expanded || y >= gone) return null
  const to = Math.min(gone - y < y - expanded ? gone : expanded, settle.end)
  return Math.abs(to - y) >= 1 ? to : null
}
