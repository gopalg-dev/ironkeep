import { Search } from 'lucide-react-native'
import { type ReactNode, useMemo, useState } from 'react'
import { View } from 'react-native'

import { ChipChoices, Chips } from '@/components/chip'
import { ExerciseThumb } from '@/components/exercise-thumb'
import { INPUT } from '@/components/input-styles'
import { Group, Row, RowBody, RowSub, RowTitle } from '@/components/row'
import { CARD_FILL, useSurface } from '@/components/surface'
import { CAPTION, NUMBER, SECONDARY } from '@/components/typography'
import { Icon } from '@/components/ui/icon'
import { Input } from '@/components/ui/input'
import { Text } from '@/components/ui/text'
import { EQUIPMENT, EQUIPMENT_LABEL, type Equipment, type LibraryRow, searchLibrary } from '@/lib/library'
import { LIBRARY } from '@/lib/library-data'
import { MUSCLE_LABEL, MUSCLES } from '@/lib/logic/stats'
import type { Muscle } from '@/lib/types'
import { cn } from '@/lib/utils'

const MUSCLE_CHOICES: readonly { value: Muscle | 'all'; label: string }[] = [
  { value: 'all', label: 'All muscles' },
  ...MUSCLES.map((m) => ({ value: m, label: MUSCLE_LABEL[m] })),
]
const EQUIPMENT_CHOICES: readonly { value: Equipment | 'all'; label: string }[] = [
  { value: 'all', label: 'All equipment' },
  ...EQUIPMENT.map((e) => ({ value: e, label: EQUIPMENT_LABEL[e] })),
]

interface LibraryBrowserProps {
  /** A row was tapped, with the rows in view then: the search and the chips as they stand. */
  onSelect: (row: LibraryRow, rows: LibraryRow[]) => void
  /** What a screen reader hears for a row: its name and line, or "Use" and its name. */
  rowLabel: (row: LibraryRow, sub: string) => string
  /** At the end of each row: the Library page's chevron; the picker has none, a tap takes the lift. */
  trailing?: ReactNode
}

/**
 * Every lift the app knows (canvas: Library), the web's `LibraryList`: a search box, a row of muscle chips and one of
 * equipment chips, the count, and the rows with their pictures. The Library page and the picker share it.
 */
export function LibraryBrowser({ onSelect, rowLabel, trailing }: LibraryBrowserProps) {
  // The search box takes the card's colour on the page and the page's in the picker's dialog, as the rows do.
  const fill = CARD_FILL[useSurface()]
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<Muscle | 'all'>('all')
  const [equipment, setEquipment] = useState<Equipment | 'all'>('all')
  const results = useMemo(
    () =>
      searchLibrary(
        {
          query,
          muscle: muscle === 'all' ? undefined : muscle,
          equipment: equipment === 'all' ? undefined : equipment,
        },
        LIBRARY,
      ),
    [query, muscle, equipment],
  )
  const count = `${results.length} ${results.length === 1 ? 'exercise' : 'exercises'}`

  return (
    <View>
      <View className="justify-center">
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder="Search the library"
          accessibilityLabel="Search the library"
          returnKeyType="search"
          clearButtonMode="while-editing"
          className={cn(INPUT, fill, 'pl-12 font-medium')}
        />
        <View pointerEvents="none" className="absolute left-4">
          <Icon as={Search} className="size-4.5 text-muted-foreground" />
        </View>
      </View>
      <Chips className="mt-3">
        <ChipChoices options={MUSCLE_CHOICES} value={muscle} onChange={setMuscle} accessibilityLabel="Muscle" />
      </Chips>
      <Chips className="mt-2">
        <ChipChoices
          options={EQUIPMENT_CHOICES}
          value={equipment}
          onChange={setEquipment}
          accessibilityLabel="Equipment"
        />
      </Chips>
      <Text accessibilityLiveRegion="polite" className={cn(CAPTION, NUMBER, 'mt-4')}>
        {count}
      </Text>
      {results.length > 0 ? (
        <Group className="mt-2">
          {results.map((e) => {
            const sub = `${MUSCLE_LABEL[e.muscle]}, ${EQUIPMENT_LABEL[e.equipment].toLowerCase()}`
            return (
              <Row key={e.id} tall accessibilityLabel={rowLabel(e, sub)} onPress={() => onSelect(e, results)}>
                <ExerciseThumb name={e.name} />
                <RowBody>
                  <RowTitle>{e.name}</RowTitle>
                  <RowSub>{sub}</RowSub>
                </RowBody>
                {trailing}
              </Row>
            )
          })}
        </Group>
      ) : (
        <Text className={cn(SECONDARY, 'mt-4')}>No exercise matches.</Text>
      )}
    </View>
  )
}
