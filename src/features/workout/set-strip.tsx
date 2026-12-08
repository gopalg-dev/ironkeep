import { Pressable, ScrollView } from 'react-native'

import { HERO_FONT_CAP } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { setSummaries } from '@/lib/logic/sets'
import { fmtSet, fmtWeight } from '@/lib/logic/units'
import type { Units, WorkoutEntry } from '@/lib/types'
import { cn } from '@/lib/utils'

interface SetStripProps {
  entry: WorkoutEntry
  /** The set on the pad. */
  current: number
  units: Units
  /** Brings a set to the pad. */
  onPick: (index: number) => void
}

/**
 * Every set of the lift in one row (canvas: Zen mode B), in order: its reps (seconds for a timed lift), with the weight
 * under them only when the sets differ in weight. The set on the pad is ink, a done one green (a screen reader hears
 * "done"); the open ones show last time's numbers in grey until they are the
 * lifter's own. More sets than fit scroll sideways.
 */
export function SetStrip({ entry, current, units, onPick }: SetStripProps) {
  const { sets, weightVaries } = setSummaries(entry, entry.sets)
  const tiles = sets.map((s, i) => ({ ...s, n: i + 1, done: entry.sets[i]?.done === true }))
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // A scroll view grows into spare height by default; in zen's pager a shorter lift would stretch the tiles.
      className="mt-3 grow-0"
      contentContainerClassName="grow flex-row gap-1.5"
      accessibilityLabel={`Set ${current + 1} of ${entry.sets.length}`}
    >
      {tiles.map(({ n, done, ...s }) => {
        const now = n === current + 1
        const label = fmtSet(entry.loadType, { weight: s.weight, reps: s.count, seconds: s.count }, units)
        return (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityState={{ selected: now }}
            accessibilityLabel={`Set ${n}${done ? ', done' : now ? ', now' : ''}, ${label}`}
            onPress={() => onPick(n - 1)}
            className={cn(
              'min-h-12 min-w-14 flex-1 items-center justify-center rounded-lg px-0.5 py-1.5',
              now ? 'bg-foreground' : 'bg-card',
            )}
          >
            <Text
              maxFontSizeMultiplier={HERO_FONT_CAP}
              className={cn(
                'text-3xl leading-9 tabular-nums',
                now
                  ? 'font-condensed-semibold text-background'
                  : done
                    ? 'font-condensed-semibold text-success'
                    : s.own
                      ? 'font-condensed-semibold text-foreground'
                      : 'font-condensed-medium text-muted-foreground',
              )}
            >
              {s.count}
              {entry.loadType === 'time' ? <Text className="text-xs font-semibold"> s</Text> : null}
            </Text>
            {weightVaries ? (
              <Text
                className={cn(
                  'text-xs font-medium leading-4 tabular-nums',
                  now ? 'text-background' : 'text-muted-foreground',
                )}
              >
                {fmtWeight(s.weight)}
              </Text>
            ) : null}
          </Pressable>
        )
      })}
    </ScrollView>
  )
}
