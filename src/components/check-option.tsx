import { Pressable } from 'react-native'

import { BODY } from '@/components/typography'
import { Checkbox } from '@/components/ui/checkbox'
import { Text } from '@/components/ui/text'
import { cn } from '@/lib/utils'

/** One tick with its words beside it (canvas `.check`), the whole line pressable. */
export function CheckOption({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  className?: string
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      className={cn('min-h-12 flex-row items-center gap-3 px-1', className)}
    >
      <Checkbox
        checked={checked}
        onCheckedChange={onChange}
        // A square-ish box (6px corners), so it is not mistaken for a radio; its outline reads 3:1 unticked.
        className={cn('size-6 rounded-[6px] border-2 bg-transparent', checked ? 'border-foreground' : 'border-outline')}
        checkedClassName="bg-foreground"
        indicatorClassName="bg-foreground"
        iconClassName="text-background"
      />
      <Text className={BODY}>{label}</Text>
    </Pressable>
  )
}
