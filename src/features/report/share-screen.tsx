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
import { spoken } from '@/lib/spoken'
import { cn } from '@/lib/utils'
import { getShare } from './share-handoff'
import { shareReportImage } from './share-report-image'

type Look = 'ink' | 'paper'

/**
 * The card's two looks: dark ink and white paper, the same in every theme (the share tokens), since the card is a
 * picture that leaves the app. Each is offered as a round swatch with a muted outline, so both stand off the drawer in
 * a light and a dark theme; the picked one is ringed outside its edge. `card` is the card's surface (paper keeps an
 * edge on a white drawer), `ink` its text, `empty` a day's tick without a session.
 */
const LOOKS: readonly { value: Look; label: string; swatch: string; card: string; ink: string; empty: string }[] = [
  {
    value: 'ink',
    label: 'Ink',
    swatch: 'bg-share-ink',
    card: 'bg-share-ink',
    ink: 'text-share-ink-foreground',
    empty: 'bg-share-ink-foreground opacity-30',
  },
  {
    value: 'paper',
    label: 'Paper',
    swatch: 'bg-share-paper',
    card: 'border border-border bg-share-paper',
    ink: 'text-share-paper-foreground',
    empty: 'bg-share-paper-foreground opacity-10',
  },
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
  const style = LOOKS.find((l) => l.value === look) ?? LOOKS[0]
  const fg = style.ink
  const dim = cn(style.ink, 'opacity-70')
  const corner = card.bodyweight ? card.bodyweight.value : `${report.sets.now} hard sets`
  // The preview is one picture to a screen reader: what the card says, in words.
  const said = [
    card.title,
    `${card.sessions.value} ${card.sessions.label}`,
    ...(card.win ? [card.win.caption, card.win.big, card.win.small] : []),
    corner,
  ]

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
        {/* The card is a picture of a fixed size, so its text keeps its size at any phone font size. */}
        <View
          ref={cardRef}
          collapsable={false}
          onLayout={() => setReady(true)}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Share card: ${spoken(said.join(', '))}`}
          className={cn('h-67.5 w-54 justify-between rounded-xl p-5', style.card)}
        >
          <View className="gap-1">
            <Text allowFontScaling={false} className={cn('text-xs font-semibold', dim)}>
              {card.title}
            </Text>
            <View className="flex-row items-baseline">
              <Text
                allowFontScaling={false}
                className={cn('text-5xl font-condensed-semibold leading-none tabular-nums', fg)}
              >
                {card.sessions.value}
              </Text>
              <Text allowFontScaling={false} className={cn('ml-1.5 text-base font-semibold', dim)}>
                {card.sessions.label}
              </Text>
            </View>
            <View className="mt-1 flex-row gap-1">
              {days.map((d) => (
                <View
                  key={d.key}
                  className={cn('h-1.5 flex-1 rounded-sm', d.dayType ? dayColourClass(d.dayType) : style.empty)}
                />
              ))}
            </View>
          </View>
          {card.win ? (
            <View className="gap-1">
              <Text allowFontScaling={false} className={cn('text-xs font-semibold', dim)}>
                {card.win.caption}
              </Text>
              <Text allowFontScaling={false} className={cn('text-2xl font-condensed-semibold', fg)} numberOfLines={2}>
                {card.win.big}
              </Text>
              <Text allowFontScaling={false} className={cn('text-xs font-semibold', dim)}>
                {card.win.small}
              </Text>
            </View>
          ) : null}
          <View className="flex-row items-center justify-between">
            <Text allowFontScaling={false} className={cn('text-xs font-bold', fg)}>
              IronKeep
            </Text>
            <Text allowFontScaling={false} className={cn('text-xs font-semibold', dim)}>
              {corner}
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
            <View className={cn('size-11 rounded-full border border-muted-foreground', l.swatch)} />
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
