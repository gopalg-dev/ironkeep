import { createContext, useContext } from 'react'

/**
 * What a block is drawn on: the page, or a raised surface that is itself card-coloured (a drawer, a dialog, a card on
 * the page). A card on the page is the card colour; on a raised surface it takes the page's colour instead, or it would
 * vanish into it (canvas: `.sheet .group, .dialog .group`). `NativeSheet` and `Dialog` say they are raised, and a card
 * says what it is to what it holds, so a card, a group's rows, an option or a control in an option finds its colour
 * without its caller passing one.
 */
export type Surface = 'page' | 'raised'

export const SurfaceContext = createContext<Surface>('page')

export const useSurface = (): Surface => useContext(SurfaceContext)

/** A card's fill on each surface. */
export const CARD_FILL: Record<Surface, string> = { page: 'bg-card', raised: 'bg-background' }

/** The surface inside a card drawn on `outer`: a card on the page is raised; on a raised surface it is page-coloured. */
export const insideCard = (outer: Surface): Surface => (outer === 'raised' ? 'page' : 'raised')
