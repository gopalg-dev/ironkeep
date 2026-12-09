import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Defs, Pattern } from 'react-native-svg'

import { type Family, familyAccentClass, familyLineClass } from '@/components/day-icon'
import { TokenPolygon, TokenRect } from '@/components/svg-tokens'
import { CAPTION } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { BACK_FIGURE, BODY_VIEWBOX, type BodyFigure, FRONT_FIGURE } from '@/lib/body-figures'
import type { Muscle } from '@/lib/types'
import { cn } from '@/lib/utils'
import { type HardSetRow, type MapState, MUSCLE_FAMILY, mapState } from './stats-model'

/** The seams between parts, in the card's colour, so the figure reads as a body and not a blob (in the figure's 1000-wide box). */
const SEAM = 6
/** The outline of a muscle planned and not yet trained, in the figure's box. */
const PLANNED = 12
/** The stripes of a muscle partly trained: as wide as the gaps between them, in the figure's box. */
const STRIPE = 22

const FAMILIES: readonly Family[] = ['push', 'pull', 'legs', 'mixed']
const stripesOf = (family: Family) => `partly-${family}`

/**
 * What a muscle is painted, told apart by shape as well as colour: trained is the family's plate colour in full,
 * partly is the same colour in stripes, planned is the body's colour outlined in the family's line colour, and a
 * muscle not in the plan is the body's colour alone.
 */
function paintOf(state: MapState, family: Family): { fill?: string; fillUrl?: string; outline?: string } {
  if (state === 'trained') return { fill: familyAccentClass(family) }
  if (state === 'partly') return { fillUrl: `url(#${stripesOf(family)})` }
  if (state === 'planned') return { fill: 'accent-secondary', outline: familyLineClass(family) }
  return { fill: 'accent-secondary' }
}

const LEGEND: { state: MapState; label: string }[] = [
  { state: 'trained', label: 'Trained' },
  { state: 'partly', label: 'Partly' },
  { state: 'planned', label: 'Planned, not yet' },
  { state: 'off', label: 'Not in the plan' },
]

/** The stripes for each family, drawn once per figure and filled into a partly trained muscle. */
function Stripes() {
  return (
    <Defs>
      {FAMILIES.map((family) => (
        <Pattern
          key={family}
          id={stripesOf(family)}
          patternUnits="userSpaceOnUse"
          width={STRIPE * 2}
          height={STRIPE * 2}
          patternTransform="rotate(45)"
        >
          <TokenRect width={STRIPE} height={STRIPE * 2} fillClassName={familyAccentClass(family)} />
        </Pattern>
      ))}
    </Defs>
  )
}

/** A legend swatch: the state's paint in the pull colour, at the figures' stripe and outline widths. */
function Swatch({ state }: { state: MapState }) {
  const paint = paintOf(state, 'pull')
  return (
    <Svg width={12} height={12} viewBox="0 0 120 120" aria-hidden>
      <Stripes />
      <TokenPolygon
        points="6 6 114 6 114 114 6 114"
        fill={paint.fillUrl}
        fillClassName={paint.fill}
        strokeClassName={paint.outline}
        strokeWidth={paint.outline ? PLANNED : 0}
        strokeLinejoin="round"
      />
    </Svg>
  )
}

/**
 * The week's hard sets on two figures (canvas: Stats sessions, the body map card): front and back,
 * the figures of react-body-highlighter (`lib/body-figures.ts`), each muscle a region in its
 * family's plate colour by what was done against the plan. The numbers sit in the bars under it.
 */
export function BodyMap({
  rows,
  picked,
  onPick,
  className,
}: {
  rows: HardSetRow[]
  /** The muscle picked on the figures or in the bars under them: outlined here, its bar lit there. */
  picked: Muscle | null
  onPick: (m: Muscle) => void
  className?: string
}) {
  const byMuscle = new Map(rows.map((r) => [r.muscle, r]))
  const stateOf = (m: Muscle): MapState => {
    const r = byMuscle.get(m)
    return mapState(r?.done ?? 0, r?.planned ?? 0)
  }
  return (
    <View className={cn('rounded-xl bg-card px-4 pt-4 pb-3', className)}>
      <View
        className="flex-row justify-center gap-4"
        accessibilityRole="image"
        accessibilityLabel="Body map, front and back, coloured by hard sets done against the plan"
      >
        <Figure figure={FRONT_FIGURE} caption="Front" stateOf={stateOf} picked={picked} onPick={onPick} />
        <Figure figure={BACK_FIGURE} caption="Back" stateOf={stateOf} picked={picked} onPick={onPick} />
      </View>
      <View className="mt-3 flex-row flex-wrap gap-x-4 gap-y-2">
        {LEGEND.map((l) => (
          <View key={l.state} className="flex-row items-center gap-1.5">
            <Swatch state={l.state} />
            <Text className={CAPTION}>{l.label}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

/** The outline of the picked muscle, in the figure's 1000-wide box. */
const PICK = 12

/** Drawing order: plain regions first, then outlined ones, the picked one last. */
const rank = ({ paint, on }: { paint: { outline?: string }; on: boolean }) => (on ? 2 : paint.outline ? 1 : 0)

/** One figure: the body's own parts in the quiet colour, each tracked muscle's regions in its paint; a tap on a region picks it. */
function Figure({
  figure,
  caption,
  stateOf,
  picked,
  onPick,
}: {
  figure: BodyFigure
  caption: string
  stateOf: (m: Muscle) => MapState
  picked: Muscle | null
  onPick: (m: Muscle) => void
}) {
  // An outlined muscle (planned, or the picked one) is drawn after the rest, so no neighbour's seam covers its outline.
  const muscles = (Object.keys(figure.regions) as Muscle[])
    .map((m) => ({ m, paint: paintOf(stateOf(m), MUSCLE_FAMILY[m]), on: picked === m }))
    .sort((a, b) => rank(a) - rank(b))
  const [width, setWidth] = useState(0)
  return (
    <View className="flex-1 items-center gap-2" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={width * 2.2} viewBox={BODY_VIEWBOX}>
          <Stripes />
          {figure.body.map((points) => (
            <TokenPolygon
              key={points}
              points={points}
              fillClassName="accent-secondary"
              strokeClassName="accent-card"
              strokeWidth={SEAM}
              strokeLinejoin="round"
            />
          ))}
          {muscles.map(({ m, paint, on }) =>
            (figure.regions[m] ?? []).map((points) => (
              <TokenPolygon
                key={points}
                points={points}
                fill={paint.fillUrl}
                fillClassName={paint.fill}
                strokeClassName={on ? 'accent-foreground' : (paint.outline ?? 'accent-card')}
                strokeWidth={on ? PICK : paint.outline ? PLANNED : SEAM}
                strokeLinejoin="round"
                onPress={() => onPick(m)}
              />
            )),
          )}
        </Svg>
      ) : null}
      <Text className={CAPTION}>{caption}</Text>
    </View>
  )
}
