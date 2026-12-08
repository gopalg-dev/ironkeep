import { useRouter } from 'expo-router'
import { ArrowLeft, ChevronRight } from 'lucide-react-native'
import { View } from 'react-native'

import { IconButton } from '@/components/icon-button'
import { LibraryBrowser } from '@/components/library-browser'
import { BigTitle } from '@/components/page-bar'
import { Screen } from '@/components/screen'
import { TITLE } from '@/components/typography'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'

/**
 * Every lift the app knows (canvas: Library): the shared library list, where a row opens the lift's page, which steps
 * through the rows in view. The `/library` page, from the menu.
 */
export function LibraryScreen() {
  const router = useRouter()
  return (
    <Screen
      bar={{
        title: 'Library',
        left: <IconButton as={ArrowLeft} tone="surface" accessibilityLabel="Back" onPress={() => router.back()} />,
      }}
    >
      <View className="min-h-11" />
      <BigTitle className="mt-4">
        <Text accessibilityRole="header" className={TITLE}>
          Library
        </Text>
      </BigTitle>
      <View className="mt-4">
        <LibraryBrowser
          // A row opens the exercise drawer, the same one the workout and the plan open.
          onSelect={(e) => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}
          rowLabel={(e, sub) => `${e.name}, ${sub}`}
          trailing={<Icon as={ChevronRight} strokeWidth={1.75} className="size-5.5 text-muted-foreground" />}
        />
      </View>
    </Screen>
  )
}
