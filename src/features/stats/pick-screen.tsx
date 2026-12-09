import { useRouter } from 'expo-router'
import { Check } from 'lucide-react-native'

import { DayIcon } from '@/components/day-icon'
import { Group, Row, RowBody, RowTitle } from '@/components/row'
import { SheetBody, SheetHeader } from '@/components/sheet'
import { Icon } from '@/components/ui/icon'
import { getPick } from './pick-sheet'

/** A list to pick one thing from (a lift on Stats): the `/pick` sheet. A tap picks and closes. */
export function PickScreen() {
  const router = useRouter()
  const pick = getPick()
  if (!pick) return <SheetBody>{null}</SheetBody>
  return (
    <SheetBody>
      <SheetHeader title={pick.title} />
      {/* No cap of its own: the drawer scrolls once its content passes 90% of the screen. A 384dp cap cut Look's last
          option in half, with nothing to show that the list scrolled. */}
      <Group>
        {pick.options.map((o) => {
          const on = o.id === pick.current
          return (
            <Row
              key={o.id}
              tone="page"
              tall={o.type !== undefined}
              accessibilityLabel={o.label}
              accessibilityState={{ selected: on }}
              onPress={() => {
                pick.onPick(o.id)
                router.back()
              }}
            >
              {o.type ? <DayIcon type={o.type} /> : null}
              <RowBody>
                <RowTitle>{o.label}</RowTitle>
              </RowBody>
              {on ? <Icon as={Check} strokeWidth={2} className="size-5.5 text-foreground" /> : null}
            </Row>
          )
        })}
      </Group>
    </SheetBody>
  )
}
