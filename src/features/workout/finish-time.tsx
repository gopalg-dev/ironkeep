import { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import { View } from 'react-native'
import { BTN_SM } from '@/components/button-styles'
import { SECONDARY } from '@/components/typography'
import { Button } from '@/components/ui/button'
import { Text } from '@/components/ui/text'
import { longDate, timeOfDay } from '@/lib/format'

export function FinishTime({
  start,
  value,
  onChange,
}: {
  start: string
  value: Date | null
  onChange: (value: Date) => void
}) {
  const first = new Date(start)
  const time = (day: Date) => {
    DateTimePickerAndroid.open({
      mode: 'time',
      value: day,
      onValueChange: (_, date) => {
        const next = new Date(day)
        next.setHours(date.getHours(), date.getMinutes(), 0, 0)
        if (next.getTime() < first.getTime() && first.getTime() - next.getTime() < 60000) onChange(first)
        else onChange(next)
      },
    })
  }
  const day = () =>
    DateTimePickerAndroid.open({
      mode: 'date',
      value: value ?? first,
      minimumDate: first,
      maximumDate: new Date(),
      onValueChange: (_, picked) => {
        const next = new Date(value ?? first)
        next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate())
        time(next)
      },
    })
  return (
    <View className="gap-2">
      <Text className={SECONDARY}>{`Started ${longDate(start)} · ${timeOfDay(start)}`}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Button variant="secondary" className={BTN_SM} onPress={day}>
          <Text>{value ? longDate(value.toISOString()) : 'Choose finish date'}</Text>
        </Button>
        {value ? (
          <Button variant="secondary" className={BTN_SM} onPress={() => time(value)}>
            <Text>{timeOfDay(value.toISOString())}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  )
}
