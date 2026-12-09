import { useState } from 'react'
import { Image, Pressable, View } from 'react-native'

import { Card } from '@/components/card'
import { Chip, Chips } from '@/components/chip'
import { BODY, CAPTION, NUMBER, SECONDARY } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { EQUIPMENT_LABEL, FRAME_LABEL, FRAMES, type LibraryExercise } from '@/lib/library'
import { LIBRARY_IMAGES } from '@/lib/library-images'
import { MUSCLE_LABEL } from '@/lib/logic/stats'
import { cn } from '@/lib/utils'

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

/**
 * The two pictures of a lift, side by side (canvas: the exercise drawer and the Library page). A tap on one shows it
 * across the width, big enough to check the form; a tap on the big one puts the two back side by side.
 */
export function ExercisePictures({ exercise }: { exercise: LibraryExercise }) {
  const [big, setBig] = useState<number | null>(null)
  return (
    <View className="flex-row gap-2">
      {FRAMES.map((frame, i) => {
        if (big !== null && big !== i) return null
        const source = LIBRARY_IMAGES[`${exercise.id}-${i}`]
        const size = big === i ? 'aspect-3/2 w-full' : 'h-37.5 flex-1'
        return source ? (
          <Pressable
            key={frame}
            accessibilityRole="button"
            accessibilityLabel={`${exercise.name}, ${FRAME_LABEL[frame].toLowerCase()}`}
            accessibilityState={{ expanded: big === i }}
            onPress={() => setBig(big === i ? null : i)}
            className={size}
          >
            <Image source={source} className="size-full rounded-xl bg-secondary" resizeMode="cover" />
          </Pressable>
        ) : (
          <View key={frame} className={cn(size, 'rounded-xl bg-secondary')} />
        )
      })}
    </View>
  )
}

/**
 * What a lift is and how to do it: the muscle, equipment and level chips, what it works, the cues as
 * numbered steps, and the source. Shared by the exercise drawer and the Library's page.
 */
export function ExerciseFacts({ exercise }: { exercise: LibraryExercise }) {
  const works = `Works ${exercise.muscles.join(', ')}`
  return (
    <>
      <View className="gap-3">
        <Chips>
          <Chip>{MUSCLE_LABEL[exercise.muscle]}</Chip>
          <Chip>{EQUIPMENT_LABEL[exercise.equipment]}</Chip>
          <Chip>{capital(exercise.level)}</Chip>
        </Chips>
        <Text className={SECONDARY}>{works}</Text>
      </View>
      <Card className="gap-3">
        {exercise.cues.map((cue, i) => (
          <View key={cue} className="flex-row items-start gap-3">
            <View className="mt-0.5 size-6 items-center justify-center rounded-full bg-secondary">
              <Text className={cn('text-sm font-bold text-foreground', NUMBER)}>{i + 1}</Text>
            </View>
            <Text className={cn(BODY, 'flex-1')}>{cue}</Text>
          </View>
        ))}
      </Card>
      <Text className={CAPTION}>Pictures and cues from free-exercise-db, Unlicense.</Text>
    </>
  )
}
