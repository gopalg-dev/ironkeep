import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Defs, Pattern } from 'react-native-svg'

import { type Family, familyAccentClass } from '@/components/day-icon'
import { TokenPolygon, TokenRect } from '@/components/svg-tokens'
import { CAPTION } from '@/components/typography'
import { Text } from '@/components/ui/text'
import {
  ACTIVITY_MUSCLES,
  type ActivityMuscle,
  BACK_FIGURE,
  BODY_VIEWBOX,
  type BodyFigure,
  FRONT_FIGURE,
} from '@/lib/body-figures'
import { cn } from '@/lib/utils'
import { MUSCLE_FAMILY } from './stats-model'

const SEAM = 6
type PickMuscle = (muscle: ActivityMuscle) => void

type Counts = { muscle: ActivityMuscle; done: number; indirect: number }
const families = ['push', 'pull', 'legs', 'mixed'] as const

function Stripes({ id, family }: { id: string; family: Family }) {
  return (
    <Pattern id={id} width={44} height={44} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <TokenRect width={44} height={44} fillClassName="accent-secondary" />
      <TokenRect width={20} height={44} fillClassName={familyAccentClass(family)} />
    </Pattern>
  )
}

function paint(row: Counts | undefined, caption: string) {
  if (!row || (!row.done && !row.indirect)) return { fillClassName: 'accent-secondary' }
  const family = MUSCLE_FAMILY[row.muscle]
  return row.done ? { fillClassName: familyAccentClass(family) } : { fill: `url(#${caption}${family})` }
}

export function BodyMap({ rows, onPick, className }: { rows: Counts[]; onPick: PickMuscle; className?: string }) {
  const counts = new Map(rows.map((row) => [row.muscle, row]))
  return (
    <View className={cn('rounded-xl bg-card px-4 pt-4 pb-3', className)}>
      <View
        className="flex-row justify-center gap-4"
        accessible
        accessibilityRole="image"
        accessibilityLabel="Muscle activity, front and back, direct and indirect sets"
      >
        <Figure figure={FRONT_FIGURE} caption="Front" counts={counts} onPick={onPick} />
        <Figure figure={BACK_FIGURE} caption="Back" counts={counts} onPick={onPick} />
      </View>
      <View className="mt-3 flex-row flex-wrap items-center justify-center gap-2">
        {['Direct', 'Indirect only', 'No sets'].map((label, index) => (
          <View key={label} className="flex-row items-center gap-1">
            <Svg width={16} height={16} viewBox="0 0 132 132" aria-hidden>
              <Defs>
                <Stripes id="legend" family="pull" />
              </Defs>
              <TokenRect
                width={132}
                height={132}
                rx={24}
                {...(index === 1
                  ? { fill: 'url(#legend)' }
                  : { fillClassName: index === 0 ? 'accent-day-pull' : 'accent-secondary' })}
              />
            </Svg>
            <Text className={CAPTION}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

function Figure({
  figure,
  caption,
  counts,
  onPick,
}: {
  figure: BodyFigure
  caption: string
  counts: Map<ActivityMuscle, Counts>
  onPick: PickMuscle
}) {
  const [width, setWidth] = useState(0)
  const region = (points: string, muscle?: ActivityMuscle) => (
    <TokenPolygon
      key={points}
      points={points}
      {...paint(muscle ? counts.get(muscle) : undefined, caption)}
      strokeClassName="accent-card"
      strokeWidth={SEAM}
      strokeLinejoin="round"
      onPress={muscle ? () => onPick(muscle) : undefined}
    />
  )
  return (
    <View className="flex-1 items-center gap-2" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={width * 2.2} viewBox={BODY_VIEWBOX}>
          <Defs>
            {families.map((family) => (
              <Stripes key={family} id={caption + family} family={family} />
            ))}
          </Defs>
          {figure.body.map((points) => region(points))}
          {ACTIVITY_MUSCLES.map((muscle) => figure.regions[muscle]?.map((points) => region(points, muscle)))}
        </Svg>
      ) : null}
      <Text className={CAPTION}>{caption}</Text>
    </View>
  )
}
