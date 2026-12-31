import { Pressable, View } from 'react-native'

import { BODY, NUMBER, SECONDARY } from '@/components/typography'
import { Checkbox } from '@/components/ui/checkbox'
import { Text } from '@/components/ui/text'
import { useRipple } from '@/components/use-ripple'
import { cn } from '@/lib/utils'

/** One tick with its words beside it (canvas `.check`), the whole line pressable. */
export function CheckOption({
  checked,
  onChange,
  label,
  about,
  disabled = false,
  className,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  /** A quieter line under the words. */
  about?: string
  disabled?: boolean
  className?: string
}) {
  const ripple = useRipple()
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={about ? `${label}, ${about}` : label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      android_ripple={ripple}
      // The line has no fill; its rounded clip only shapes the ripple.
      className={cn('min-h-12 flex-row items-center gap-3 overflow-hidden rounded-md px-1', className)}
    >
      <Checkbox
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        // A square-ish box (6px corners), so it is not mistaken for a radio; its outline reads 3:1 unticked.
        className={cn('size-6 rounded-[6px] border-2 bg-transparent', checked ? 'border-foreground' : 'border-outline')}
        checkedClassName="bg-foreground"
        indicatorClassName="bg-foreground"
        iconClassName="text-background"
      />
      <View className="shrink">
        <Text className={BODY}>{label}</Text>
        {about ? <Text className={cn(SECONDARY, NUMBER)}>{about}</Text> : null}
      </View>
    </Pressable>
  )
}
