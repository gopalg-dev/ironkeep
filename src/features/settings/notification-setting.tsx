import { Bell } from 'lucide-react-native'
import { Alert } from 'react-native'

import { Row, RowBody, RowTitle } from '@/components/row'
import { Icon } from '@/components/ui/icon'
import { Switch } from '@/components/ui/switch'
import { sessionNotification } from '../../../modules/session-notification'
import { useNotificationSetting } from './use-notification-setting'

const LABEL = 'Workout notifications'

export function NotificationSetting() {
  const { enabled, busy, change } = useNotificationSetting()

  async function toggle(value: boolean) {
    try {
      if ((await change(value)) === 'blocked') {
        Alert.alert('Notifications blocked', 'Android is blocking workout notifications.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open settings', onPress: () => sessionNotification?.openNotificationSettings() },
        ])
      }
    } catch {
      Alert.alert('Could not change notifications', 'The notification setting could not be saved.')
    }
  }

  if (!sessionNotification?.notificationsAllowed) return null
  return (
    <Row>
      <Icon as={Bell} strokeWidth={1.75} className="size-5.5 text-foreground" />
      <RowBody>
        <RowTitle>{LABEL}</RowTitle>
      </RowBody>
      <Switch
        testID="workout-notifications-toggle"
        accessibilityLabel={LABEL}
        checked={enabled}
        disabled={busy}
        onCheckedChange={(value) => void toggle(value)}
      />
    </Row>
  )
}
