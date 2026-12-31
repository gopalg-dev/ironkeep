import { useLocalSearchParams, useRouter } from 'expo-router'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { BTN_SM, BTN_SM_TEXT } from '@/components/button-styles'
import { ExerciseThumb } from '@/components/exercise-thumb'
import { Group, Row, RowBody, RowSub, RowTitle } from '@/components/row'
import { SheetScroll } from '@/components/sheet'
import { BODY, CAPTION, H2, NUMBER, SECONDARY } from '@/components/typography'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import * as repo from '@/db/repo'
import { LiftCard } from '@/features/stats/lift-overview'
import { findLibrary, findLibraryByName } from '@/lib/library'
import { LIBRARY } from '@/lib/library-data'
import { cn } from '@/lib/utils'
import { ExerciseFacts, ExercisePictures } from './exercise-body'
import { useExerciseAmong } from './exercise-list'
import { liftFacts } from './lift-facts'

/**
 * One lift of the library (canvas: the exercise drawer): its two pictures, the name, the user's note on it from the
 * plan, their record of it (last time, and the lift's card from Stats), what it is (muscle, equipment, level), what it
 * works, the cues as numbered steps, and its alternates on the plan. The `/exercise/[id]` sheet, raised over whatever
 * opened it (a lift's picture on Today, the workout, zen or Plan, or a row of the Library) so the page behind stays in
 * place. Opened from the Library, Previous and Next turn the page through the rows in view there, from a footer under
 * the scroll; opened on a lift's picture it is that one lift. The sheet's own drag or the back key closes it.
 */
export function ExerciseDetailScreen() {
  const router = useRouter()
  const { id: opened } = useLocalSearchParams<{ id: string }>()
  const [id, setId] = useState(opened ?? '')
  const [data, setData] = useState<Awaited<ReturnType<typeof repo.getYearData>> | null>(null)
  useEffect(() => {
    let live = true
    repo.getYearData().then((d) => {
      if (live) setData(d)
    })
    return () => {
      live = false
    }
  }, [])
  const among = useExerciseAmong()
  const exercise = findLibrary(LIBRARY, id)
  if (!exercise) return <SheetScroll>{null}</SheetScroll>
  const at = among ? among.findIndex((e) => e.id === id) : -1
  const prev = among && at > 0 ? among[at - 1] : undefined
  const next = among && at >= 0 ? among[at + 1] : undefined
  const step = (to: string) => {
    setId(to)
    router.setParams({ id: to })
  }
  const now = new Date()
  const facts = data
    ? liftFacts(exercise.name, data.plan, data.workouts, data.settings.units, now)
    : { notes: [], alternates: [], records: [] }

  return (
    // The page is the lift, so a step to another one starts at the top; the sheet stays where it is.
    <SheetScroll
      page={exercise.id}
      footer={
        among && at >= 0 ? (
          <View className="flex-row gap-3">
            <Button
              variant="secondary"
              className={cn(BTN_SM, 'flex-1')}
              disabled={!prev}
              accessibilityLabel={prev ? `Previous, ${prev.name}` : 'Previous'}
              onPress={() => prev && step(prev.id)}
            >
              <Icon as={ChevronLeft} className="size-4.5 text-foreground" />
              <Text className={cn(BTN_SM_TEXT, 'text-foreground')}>Previous</Text>
            </Button>
            <Button
              variant="secondary"
              className={cn(BTN_SM, 'flex-1')}
              disabled={!next}
              accessibilityLabel={next ? `Next, ${next.name}` : 'Next'}
              onPress={() => next && step(next.id)}
            >
              <Text className={cn(BTN_SM_TEXT, 'text-foreground')}>Next</Text>
              <Icon as={ChevronRight} className="size-4.5 text-foreground" />
            </Button>
          </View>
        ) : undefined
      }
    >
      <View className="gap-1">
        <Text accessibilityRole="header" className={H2}>
          {exercise.name}
        </Text>
        {among && at >= 0 ? <Text className={cn(CAPTION, NUMBER)}>{`${at + 1} of ${among.length}`}</Text> : null}
      </View>
      <ExercisePictures exercise={exercise} />
      {facts.notes.length > 0 ? (
        <View className="gap-1">
          <Text accessibilityRole="header" className={CAPTION}>
            Your note
          </Text>
          {facts.notes.map((note) => (
            <Text key={note} className={BODY}>
              {note}
            </Text>
          ))}
        </View>
      ) : null}
      {data && facts.records.length > 0 ? (
        <View className="gap-2">
          <Text accessibilityRole="header" className={CAPTION}>
            Your record
          </Text>
          {facts.records.map((r) => (
            <View key={r.lift.key} className="gap-2">
              <Text className={cn(SECONDARY, NUMBER)}>{r.last}</Text>
              <LiftCard lift={r.lift} trend={r.trend} units={data.settings.units} now={now} />
            </View>
          ))}
        </View>
      ) : null}
      <ExerciseFacts exercise={exercise} />
      {facts.alternates.length > 0 ? (
        <View className="gap-2">
          <Text accessibilityRole="header" className={CAPTION}>
            Alternates on the plan
          </Text>
          <Group>
            {facts.alternates.map((name) => {
              const known = findLibraryByName(LIBRARY, name)
              return (
                <Row key={name} tall accessibilityLabel={name} onPress={known ? () => step(known.id) : undefined}>
                  <ExerciseThumb name={name} />
                  <RowBody>
                    <RowTitle>{name}</RowTitle>
                    {known ? null : <RowSub>Custom</RowSub>}
                  </RowBody>
                  {known ? (
                    <Icon as={ChevronRight} strokeWidth={1.75} className="size-5.5 text-muted-foreground" />
                  ) : null}
                </Row>
              )
            })}
          </Group>
        </View>
      ) : null}
    </SheetScroll>
  )
}
