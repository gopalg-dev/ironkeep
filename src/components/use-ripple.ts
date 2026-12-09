import { useResolveClassNames } from 'uniwind'

import { RIPPLE_CLASS, RIPPLES, type Ripple, type RippleInk, rippleConfig } from '@/components/press-feedback'

/**
 * A pressable's `android_ripple`, in the theme's colour and kept live as the look changes (`press-feedback`). Nothing
 * off Android, where the control dims on press instead.
 */
export function useRipple(ink: RippleInk = 'ink'): Ripple | undefined {
  const { backgroundColor } = useResolveClassNames(RIPPLE_CLASS[ink])
  return RIPPLES ? rippleConfig(backgroundColor) : undefined
}
