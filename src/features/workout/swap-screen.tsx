import { useLocalSearchParams, useRouter } from 'expo-router'
import { Check, Search } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { BTN_SM2, BTN_SM2_TEXT } from '@/components/button-styles'
import { CheckOption } from '@/components/check-option'
import { ExerciseThumb } from '@/components/exercise-thumb'
import { INPUT } from '@/components/input-styles'
import { Group, Row, RowBody, RowSub, RowTitle } from '@/components/row'
import { SheetBody, SheetHeader } from '@/components/sheet'
import { CAPTION } from '@/components/typography'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Input } from '@/components/ui/input'
import { Text } from '@/components/ui/text'
import * as repo from '@/db/repo'
import { EQUIPMENT_LABEL, findLibraryByName, type LibraryRow, searchLibrary } from '@/lib/library'
import { LIBRARY } from '@/lib/library-data'
import { MUSCLE_LABEL } from '@/lib/logic/stats'
import type { Plan, Workout } from '@/lib/types'
import { cn } from '@/lib/utils'

/** How many library lifts the sheet lists at once; the search narrows them. */
const SHOWN = 8

/**
 * Another lift takes this one's place today (canvas: Workout, swap lift): the plan line's alternates
 * first, then the library, with a search; "Also on the plan" changes the plan day too. The `/swap` sheet.
 */
export function SwapScreen() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const [workout, setWorkout] = useState<Workout | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [query, setQuery] = useState('')
  const [alsoPlan, setAlsoPlan] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let live = true
    Promise.all([repo.getActiveWorkout(), repo.getPlan()]).then(([w, p]) => {
      if (live) {
        setWorkout(w)
        setPlan(p)
      }
    })
    return () => {
      live = false
    }
  }, [])

  const entry = workout?.entries.find((e) => e.exerciseId === id)
  const line = plan?.days.find((d) => d.id === workout?.dayId)?.exercises.find((e) => e.id === id)
  const alternates = (line?.alternates ?? []).flatMap((name) => {
    const row = findLibraryByName(LIBRARY, name)
    return [{ name, detail: row ? `${MUSCLE_LABEL[row.muscle]}, ${EQUIPMENT_LABEL[row.equipment]}` : 'Custom' }]
  })
  const skip = new Set([entry?.name, ...alternates.map((a) => a.name)])
  const rows = searchLibrary({ query: query.trim() }, LIBRARY)
    .filter((r) => !skip.has(r.name))
    .slice(0, SHOWN)

  async function use(name: string) {
    if (!workout || !entry || busy) return
    setBusy(true)
    try {
      await repo.swapSessionExercise(workout.id, entry.exerciseId, name, alsoPlan && line !== undefined)
      router.back()
    } finally {
      setBusy(false)
    }
  }

  const lift = (row: LibraryRow, primary: boolean) => {
    const what = `${MUSCLE_LABEL[row.muscle]}, ${EQUIPMENT_LABEL[row.equipment].toLowerCase()}`
    return (
      <Row key={row.id} tone="page" tall>
        <ExerciseThumb name={row.name} />
        <RowBody>
          <RowTitle>{row.name}</RowTitle>
          <RowSub>{what}</RowSub>
        </RowBody>
        <Button
          variant={primary ? 'default' : 'secondary'}
          className={BTN_SM2}
          disabled={busy}
          accessibilityLabel={`Use ${row.name}`}
          onPress={() => use(row.name)}
        >
          <Icon as={Check} className={cn('size-4.5', primary ? 'text-primary-foreground' : 'text-foreground')} />
          <Text className={cn(BTN_SM2_TEXT, primary ? 'text-primary-foreground' : 'text-foreground')}>Use</Text>
        </Button>
      </Row>
    )
  }

  return (
    <SheetBody>
      <SheetHeader title={entry ? `Swap ${entry.name}` : 'Swap'} />
      <View className="justify-center">
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder="Search the library"
          accessibilityLabel="Search the library"
          autoCorrect={false}
          className={`${INPUT} pl-12 font-medium`}
        />
        <View pointerEvents="none" className="absolute left-4">
          <Icon as={Search} className="size-4.5 text-muted-foreground" />
        </View>
      </View>
      {alternates.length > 0 && !query.trim() ? (
        <View className="gap-2">
          <Text className={CAPTION}>Alternates on the plan</Text>
          <Group>
            {alternates.map((a) => (
              <Row key={a.name} onPress={() => void use(a.name)} accessibilityLabel={`Use ${a.name}`}>
                <RowBody>
                  <RowTitle>{a.name}</RowTitle>
                  <RowSub>{a.detail}</RowSub>
                </RowBody>
                <Button disabled={busy} onPress={() => void use(a.name)}>
                  <Text>Use</Text>
                </Button>
              </Row>
            ))}
          </Group>
        </View>
      ) : null}
      <View className="gap-2">
        <Text className={CAPTION}>Library</Text>
        <Group>{rows.map((r) => lift(r, false))}</Group>
      </View>
      {line ? <CheckOption checked={alsoPlan} onChange={setAlsoPlan} label="Also on the plan" /> : null}
    </SheetBody>
  )
}
