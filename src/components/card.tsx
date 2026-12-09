import type { ReactNode } from 'react'
import { View } from 'react-native'

import { CARD_FILL, insideCard, SurfaceContext, useSurface } from '@/components/surface'
import { cn } from '@/lib/utils'

/**
 * A rounded block with 16px padding that holds one thing (canvas `.group` with padding): a summary, a lift's steps. The
 * card colour on the page, the page's colour in a drawer or dialog, so it never vanishes into the surface it is on.
 */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  const surface = useSurface()
  return (
    <View className={cn('rounded-xl p-4', CARD_FILL[surface], className)}>
      <SurfaceContext.Provider value={insideCard(surface)}>{children}</SurfaceContext.Provider>
    </View>
  )
}
