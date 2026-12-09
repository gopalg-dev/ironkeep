import { Platform, type PlatformOSType, type PressableProps } from 'react-native'

/**
 * Touch feedback for the shared pressables. On Android a press draws the platform's ripple (Material's pressed state
 * layer) in place of the dim the other platforms keep. The system draws the ripple on its render thread, only while a
 * finger is down, and scales it by the animator duration scale, so with "Remove animations" on it is an instant
 * highlight with no wave: the reduce-motion setting is honoured without a listener in every row.
 *
 * The ripple is bounded (`borderless: false`) and drawn over the control's content (`foreground`), so a rounded
 * control that clips (`overflow-hidden`), or the rounded group that holds it, keeps it inside its corners.
 */

/** A pressable's ripple settings (`android_ripple`). */
export type Ripple = NonNullable<PressableProps['android_ripple']>

/** What the ripple is drawn over: a quiet surface takes the text colour, an ink fill takes the page colour. */
export type RippleInk = 'ink' | 'inverse'

/** The ripple's colour class: the content colour at 12%, the platform's own pressed highlight strength. */
export const RIPPLE_CLASS: Record<RippleInk, string> = {
  ink: 'bg-foreground/12',
  inverse: 'bg-background/12',
}

/** Whether an OS draws the ripple; where it does not, a press dims the control instead. */
export const ripples = (os: PlatformOSType): boolean => os === 'android'

/** Whether this phone draws the ripple. */
export const RIPPLES = ripples(Platform.OS)

/** The dim a press gives where there is no ripple; nothing on Android, where the ripple is the feedback. */
export const pressDim = (dim: string, os: PlatformOSType = Platform.OS): string | undefined =>
  ripples(os) ? undefined : dim

/**
 * A class wanted only where the ripple is the feedback: it holds a published component's own press tint (the
 * reusables toggle's `active:bg-muted`) at the control's resting fill, so a press is not fed back twice.
 */
export const rippleOnly = (cls: string, os: PlatformOSType = Platform.OS): string | undefined =>
  ripples(os) ? cls : undefined

/** The ripple for a colour resolved from `RIPPLE_CLASS`; none while it has not resolved to a colour. */
export function rippleConfig(color: unknown): Ripple | undefined {
  return typeof color === 'string' ? { color, borderless: false, foreground: true } : undefined
}
