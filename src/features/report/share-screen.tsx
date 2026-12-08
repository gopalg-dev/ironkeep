import { Share2 } from 'lucide-react-native'
import { type ComponentRef, useRef, useState } from 'react'
import { Alert, View } from 'react-native'

import { BTN, BTN_TEXT } from '@/components/button-styles'
import { CheckOption } from '@/components/check-option'
import { ChipChoices, Chips } from '@/components/chip'
import { dayColourClass } from '@/components/day-icon'
import { SheetBody, SheetHeader } from '@/components/sheet'
import { CAPTION } from '@/components/typography'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { errorMessage } from '@/lib/format'
import { highlights, shareCardContent } from '@/lib/logic/share-card'
import { cn } from '@/lib/utils'
import { getShare } from './share-handoff'
import { shareReportImage } from './share-report-image'

type Look = 'ink' | 'paper'

/**
 * The card's two looks, as round swatches. The picked one is ringed outside its edge, so the ring shows on the ink
 * swatch too; the paper swatch keeps a muted outline so it stands off the drawer in a dark theme.
 */
const LOOKS: readonly { value: Look; label: string; className: string }[] = [
  { value: 'ink', label: 'Ink', className: 'bg-foreground' },
  { value: 'paper', label: 'Paper', className: 'border border-muted-foreground bg-card' },
]

/** Preview and share the selected report card as a PNG through the phone's share sheet. */
export function ShareScreen() {
  const handoff = getShare()
  const [look, setLook] = useState<Look>('ink')
  const [highlight, setHighlight] = useState<string | undefined>(undefined)
  const [withBodyweight, setWithBodyweight] = useState(false)
  const cardRef = useRef<ComponentRef<typeof View>>(null)
  const sharingRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [sharing, setSharing] = useState(false)
  if (!handoff) return <SheetBody>{null}</SheetBody>
  const { report, period, days, units } = handoff
  const options = highlights(report, period, units)
  const card = {
    ...shareCardContent(report, period, days, units, 'Your', { bodyweight: withBodyweight, highlight }),
    who: '',
  }
  const unit = period.kind === 'week' ? 'week' : 'month'
  const ink = look === 'ink'
  const fg = ink ? 'text-background' : 'text-foreground'
  const dim = ink ? 'text-background opacity-70' : 'text-muted-foreground'

  async function share(): Promise<void> {
    if (sharingRef.current || !ready || !cardRef.current) return
    sharingRef.current = true
    setSharing(true)
    try {
      await shareReportImage(cardRef.current, period)
    } catch (error) {
      Alert.alert('Could not share report', errorMessage(error, 'Please try again.'))
    } finally {
      sharingRef.current = false
      setSharing(false)
    }
  }

  return (
    <SheetBody>
      <SheetHeader title={`Share your ${unit}`} />
      <View className="items-center">
        <View
          ref={cardRef}
          collapsable={false}
          onLayout={() => setReady(true)}
          accessibilityRole="image"
          accessibilityLabel="Share card preview"
          className={cn(
            'h-67.5 w-54 justify-between rounded-xl p-5',
            ink ? 'bg-foreground' : 'border border-border bg-card',
          )}
        >
          <View className="gap-1">
            <Text className={cn('text-xs font-semibold', dim)}>{card.title}</Text>
            <View className="flex-row items-baseline">
              <Text className={cn('text-5xl font-condensed-semibold leading-none tabular-nums', fg)}>
                {card.sessions.value}
              </Text>
              <Text className={cn('ml-1.5 text-base font-semibold', dim)}>{card.sessions.label}</Text>
            </View>
            <View className="mt-1 flex-row gap-1">
              {days.map((d) => (
                <View
                  key={d.key}
                  className={cn(
                    'h-1.5 flex-1 rounded-sm',
                    d.dayType ? dayColourClass(d.dayType) : ink ? 'bg-background opacity-30' : 'bg-secondary',
                  )}
                />
              ))}
            </View>
          </View>
          {card.win ? (
            <View className="gap-1">
              <Text className={cn('text-xs font-semibold', dim)}>{card.win.caption}</Text>
              <Text className={cn('text-2xl font-condensed-semibold', fg)} numberOfLines={2}>
                {card.win.big}
              </Text>
              <Text className={cn('text-xs font-semibold', dim)}>{card.win.small}</Text>
            </View>
          ) : null}
          <View className="flex-row items-center justify-between">
            <Text className={cn('text-xs font-bold', fg)}>IronKeep</Text>
            <Text className={cn('text-xs font-semibold', dim)}>
              {card.bodyweight ? card.bodyweight.value : `${report.sets.now} hard sets`}
            </Text>
          </View>
        </View>
      </View>
      <ToggleGroup
        type="single"
        value={look}
        onValueChange={(next) => {
          const picked = LOOKS.find((l) => l.value === next)
          if (picked) setLook(picked.value)
        }}
        accessibilityLabel="Card colour"
        className="justify-center gap-2"
      >
        {LOOKS.map((l) => (
          <ToggleGroupItem
            key={l.value}
            value={l.value}
            accessibilityLabel={l.label}
            className={cn(
              'size-auto rounded-full border-2 p-1',
              look === l.value ? 'border-foreground' : 'border-transparent',
            )}
          >
            <View className={cn('size-11 rounded-full', l.className)} />
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <View testID="report-highlights" className="gap-2">
        <Text className={cn(CAPTION, 'px-1')}>Highlight</Text>
        <Chips>
          <ChipChoices
            options={options.map((o) => ({ value: o.id, label: o.label }))}
            value={highlight ?? options[0]?.id}
            onChange={setHighlight}
            accessibilityLabel="Highlight"
          />
        </Chips>
      </View>
      {report.bodyweight ? (
        <CheckOption checked={withBodyweight} onChange={setWithBodyweight} label="Bodyweight on the card" />
      ) : null}
      <Button
        className={BTN}
        disabled={!ready || sharing}
        accessibilityState={{ disabled: !ready || sharing, busy: sharing }}
        onPress={() => void share()}
      >
        <Icon as={Share2} className="size-4.5 text-primary-foreground" />
        <Text className={BTN_TEXT}>Share</Text>
      </Button>
    </SheetBody>
  )
}
