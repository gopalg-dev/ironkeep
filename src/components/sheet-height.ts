/**
 * A short drawer's height, worked out from its parts as laid out: what stays above its scroll (the grab bar, a search
 * drawer's title and field), what stays below it (the footer, the unsaved-changes question), and the height of what
 * the scroll holds. None of it depends on the keyboard: the sheet makes room for the keyboard itself (`SheetFrame`).
 */
export interface SheetParts {
  above: number
  below: number
  /** The scroll's content height; 0 until it is measured. */
  content: number
}

/** The height that shows all of the drawer, up to `cap`; null until the scroll's content is measured. */
export function fitHeight({ above, below, content }: SheetParts, cap: number): number | null {
  if (content <= 0) return null
  return Math.min(cap, Math.ceil(above + content + below))
}

/**
 * The height the drawer keeps. Until the user first touches it, it grows to show what loads in and never shrinks, so
 * a line that comes and goes does not move it. Once `held` (they have touched it), it stays put: what they do in it,
 * a search that brings longer names or a box they tick, scrolls inside it instead of moving the sheet under the
 * finger and the keyboard. A drawer not yet measured is never held at nothing.
 */
export function keptHeight(current: number, next: number | null, held: boolean): number {
  if (next === null || (held && current > 0)) return current
  return Math.max(current, next)
}
