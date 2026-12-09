import { useWindowDimensions } from 'react-native'

/**
 * The system font scale from which a row puts its value under its name, and a button row lets its buttons share the
 * width: Android's largest presets (1.3 and up to 2.0) left a name a few letters wide beside its value, broken mid-word.
 */
export const LARGE_TEXT_SCALE = 1.3

/** Android reports its 1.3 preset as a float a hair under 1.3, so the comparison allows for the rounding. */
const ROUNDING = 0.005

export const isLargeText = (fontScale: number): boolean => fontScale >= LARGE_TEXT_SCALE - ROUNDING

/** Whether the system font size is at or past `LARGE_TEXT_SCALE`, kept live with the setting. */
export function useLargeText(): boolean {
  return isLargeText(useWindowDimensions().fontScale)
}
