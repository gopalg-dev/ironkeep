import { useRouter } from 'expo-router'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { View } from 'react-native'
import { DayIcon } from '@/components/day-icon'
import { ExerciseThumb } from '@/components/exercise-thumb'
import { IconButton } from '@/components/icon-button'
import { Group, Row, RowBody, RowSub, RowTitle } from '@/components/row'
import { Segmented } from '@/components/segmented'
import { H2, H3, SECONDARY } from '@/components/typography'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { ExercisePictures } from '@/features/library/exercise-body'
import { EQUIPMENT_LABEL, type LibraryExercise } from '@/lib/library'
import type { PlanDay } from '@/lib/types'
import { dayAvailability, type musclePlan } from './muscle-plan'

export function MuscleExercises({
  name,
  coverage,
  days,
  selected,
  choose,
  back,
}: {
  name: string
  coverage: ReturnType<typeof musclePlan>
  days: PlanDay[]
  selected: LibraryExercise | null
  choose: (exercise: LibraryExercise) => void
  back: () => void
}) {
  const router = useRouter()
  const opening = useRef(false)
  const { library, current } = coverage
  const [mode, setMode] = useState<'direct' | 'indirect'>(library.direct.length ? 'direct' : 'indirect')
  const matches = library[mode]
  return (
    <>
      <View className="flex-row items-center gap-3">
        <IconButton
          as={ChevronLeft}
          accessibilityLabel={selected ? 'Back to exercises' : 'Back to muscle history'}
          onPress={back}
        />
        <Text className={`${H2} flex-1`} accessibilityRole="header">
          {selected?.name ?? `${name} exercises`}
        </Text>
      </View>
      {selected ? (
        <>
          <ExercisePictures exercise={selected} />
          <Text className={SECONDARY}>
            {EQUIPMENT_LABEL[selected.equipment]} · {selected.muscles.join(', ')}
          </Text>
          <Text className={H2} accessibilityRole="header">
            Add to plan
          </Text>
          {days.length ? (
            <Group>
              {days.map((day) => {
                const status = dayAvailability(day, selected)
                const sub = status ?? `${day.exercises.length} ${day.exercises.length === 1 ? 'exercise' : 'exercises'}`
                return (
                  <Row
                    key={day.id}
                    tall
                    disabled={Boolean(status)}
                    accessibilityState={{ disabled: Boolean(status) }}
                    accessibilityLabel={status ? `${day.name}, ${status}` : `Add ${selected.name} to ${day.name}`}
                    onPress={() => {
                      if (status || opening.current) return
                      opening.current = true
                      router.replace({ pathname: '/edit-exercise', params: { day: day.id, library: selected.id } })
                    }}
                  >
                    <DayIcon type={day.type} />
                    <RowBody>
                      <RowTitle>{day.name}</RowTitle>
                      <RowSub>{sub}</RowSub>
                    </RowBody>
                    {!status ? <Icon as={Plus} className="size-5 text-foreground" /> : null}
                  </Row>
                )
              })}
            </Group>
          ) : (
            <Group>
              <Row onPress={() => router.replace('/add-day')}>
                <Text className={H3}>Add day</Text>
              </Row>
            </Group>
          )}
        </>
      ) : (
        <>
          <Text className={H2} accessibilityRole="header">
            Current plan
          </Text>
          {current.length ? (
            <Group>
              {current.map(({ day, exercise, direct }) => (
                <Row key={JSON.stringify([day.id, exercise.id])}>
                  <DayIcon type={day.type} />
                  <RowBody>
                    <RowTitle>{exercise.name}</RowTitle>
                    <RowSub>{`${day.name} · ${direct ? 'Direct' : 'Indirect'}`}</RowSub>
                  </RowBody>
                </Row>
              ))}
            </Group>
          ) : (
            <Text className={SECONDARY}>No matching exercises</Text>
          )}
          <Text className={H2} accessibilityRole="header">
            Exercise library
          </Text>
          <Segmented
            accessibilityLabel="Muscle involvement"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'direct', label: `Direct (${library.direct.length})` },
              { value: 'indirect', label: `Indirect (${library.indirect.length})` },
            ]}
          />
          {matches.length ? (
            <Group>
              {matches.map((lift) => (
                <Row
                  key={lift.id}
                  tall
                  onPress={() => choose(lift)}
                  accessibilityLabel={`${lift.name}, ${EQUIPMENT_LABEL[lift.equipment]}, add to plan`}
                >
                  <ExerciseThumb name={lift.name} />
                  <RowBody>
                    <RowTitle>{lift.name}</RowTitle>
                    <RowSub>{EQUIPMENT_LABEL[lift.equipment]}</RowSub>
                  </RowBody>
                  <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
                </Row>
              ))}
            </Group>
          ) : (
            <Text className={SECONDARY}>No {mode} exercises in the library</Text>
          )}
        </>
      )}
    </>
  )
}
