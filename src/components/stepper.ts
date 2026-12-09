import type { AccessibilityActionEvent, ViewProps } from 'react-native'

/** What a stepper's view takes to read as one adjustable control. */
type AdjustableProps = Pick<
  ViewProps,
  | 'accessible'
  | 'accessibilityRole'
  | 'accessibilityLabel'
  | 'accessibilityValue'
  | 'accessibilityActions'
  | 'onAccessibilityAction'
>

/** A stepped number as the pads show it: whole numbers bare, others to one decimal ("102.5", never "102.50"). */
export function fmtStep(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '')
}

/** One step from a value, never under `min`, rounded so repeated half-steps do not drift (0.1 + 0.2). */
export function stepValue(value: number, delta: number, min = 0): number {
  return Number(Math.max(min, value + delta).toFixed(2))
}

/**
 * A stepper's number as one adjustable control for a screen reader: it reads "<label>, <value> <unit>", takes a swipe
 * up or down to step, and TalkBack speaks the new value after each step. Spread on the view that holds the label, the
 * number and the less and more buttons; the buttons stay for touch.
 */
export function adjustable({
  label,
  value,
  unit,
  note,
  onLess,
  onMore,
}: {
  label: string
  value: number
  unit?: string
  /** A line shown with the number, read after it: the plates a side. */
  note?: string
  onLess: () => void
  onMore: () => void
}): AdjustableProps {
  const number = unit ? `${fmtStep(value)} ${unit}` : fmtStep(value)
  return {
    accessible: true,
    accessibilityRole: 'adjustable',
    accessibilityLabel: label,
    accessibilityValue: { text: note ? `${number}, ${note.replaceAll(' · ', ', ')}` : number },
    accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
    onAccessibilityAction: (e: AccessibilityActionEvent) => stepAction(e.nativeEvent.actionName, onLess, onMore),
  }
}

/** A screen reader's action on a stepper: a swipe up ("increment") steps up, down ("decrement") steps down. */
export function stepAction(actionName: string, onLess: () => void, onMore: () => void): void {
  if (actionName === 'increment') onMore()
  else if (actionName === 'decrement') onLess()
}
