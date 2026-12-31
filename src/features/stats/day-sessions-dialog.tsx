import { X } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'

import { Dialog } from '@/components/dialog'
import { IconButton } from '@/components/icon-button'
import { H2, SECONDARY } from '@/components/typography'
import { Text } from '@/components/ui/text'
import { longDate } from '@/lib/format'
import { type FinishedWorkout, noon } from '@/lib/logic/stats'
import { sessionChoiceLine } from './day-sessions'
import { SessionRows } from './session-rows'

interface Props {
  date: string | null
  sessions: FinishedWorkout[]
  onClose: () => void
  onPick: (id: string) => void
}

/** The web calendar's session chooser, using the app's modal and shared rows. */
export function DaySessionsDialog({ date, sessions, onClose, onPick }: Props) {
  return (
    <Dialog open={date !== null} onClose={onClose} className="max-h-[85%]">
      <View className="flex-row items-start justify-between gap-2">
        <View className="min-w-0 flex-1 gap-1">
          <Text accessibilityRole="header" className={H2}>
            {date ? longDate(noon(date)) : ''}
          </Text>
          <Text className={SECONDARY}>{`${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}`}</Text>
        </View>
        <IconButton as={X} accessibilityLabel="Close sessions" onPress={onClose} />
      </View>
      <ScrollView className="max-h-96 shrink" nestedScrollEnabled>
        <SessionRows sessions={sessions} lineOf={sessionChoiceLine} onPick={onPick} tone="page" />
      </ScrollView>
    </Dialog>
  )
}
