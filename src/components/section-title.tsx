import type { ReactNode } from 'react'

import { CAPTION } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { cn } from '@/lib/utils'

/**
 * The small caption over a group or a card (canvas `.cap` with 4px sides): "Training", "Export", a part of the guide. A
 * heading for a screen reader, so its user can jump from section to section as a sighted one scans them.
 */
export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Text accessibilityRole="header" className={cn(CAPTION, 'px-1', className)}>
      {children}
    </Text>
  )
}
