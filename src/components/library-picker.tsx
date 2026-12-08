import { X } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'

import { Dialog } from '@/components/dialog'
import { IconButton } from '@/components/icon-button'
import { LibraryBrowser } from '@/components/library-browser'
import { H2 } from '@/components/typography'
import { Text } from '@/components/ui/text'
import type { LibraryRow } from '@/lib/library'

interface LibraryPickerProps {
  open: boolean
  onClose: () => void
  onPick: (row: LibraryRow) => void
}

/**
 * Pick from library (canvas: LibraryPicker), as the web does it: a tall dialog whose title and × stay put while the
 * library list, the same one as the Library page, scrolls beneath them. A tap on a row takes that lift.
 */
export function LibraryPicker({ open, onClose, onPick }: LibraryPickerProps) {
  return (
    <Dialog open={open} onClose={onClose} fill>
      <View className="flex-row items-center justify-between gap-3 pt-4 pr-3 pb-2 pl-5">
        <Text className={H2} accessibilityRole="header">
          Pick from library
        </Text>
        <IconButton as={X} accessibilityLabel="Close" onPress={onClose} />
      </View>
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pt-2 pb-5"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LibraryBrowser
          onSelect={(row) => {
            onPick(row)
            onClose()
          }}
          rowLabel={(row) => `Use ${row.name}`}
          tone="page"
        />
      </ScrollView>
    </Dialog>
  )
}
