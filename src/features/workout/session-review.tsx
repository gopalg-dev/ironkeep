import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { AppState, ScrollView, View } from 'react-native'
import { BTN, BTN_TEXT } from '@/components/button-styles'
import { Dialog } from '@/components/dialog'
import { H2, SECONDARY } from '@/components/typography'
import { Button } from '@/components/ui/button'
import { Text } from '@/components/ui/text'
import * as repo from '@/db/repo'
import { longDate, timeOfDay } from '@/lib/format'
import { activeMs, elapsedLabel } from '@/lib/logic/session-time'
import { refreshSessionScreens } from './session-notifications'

type Review = NonNullable<Awaited<ReturnType<typeof repo.reviewSession>>>
const stamp = (iso: string) => `${longDate(iso)} · ${timeOfDay(iso)}`

/** One foreground check, even when the user returns to Zen or another tab. */
export function SessionReview() {
  const router = useRouter()
  const [review, setReview] = useState<Review | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => {
    let live = true
    const check = async () => {
      const next = await repo.reviewSession()
      if (!live || !next) return
      setReview(next)
      refreshSessionScreens()
    }
    const checkWhenActive = () => {
      if (AppState.currentState === 'active') void check().catch(() => setError(true))
    }
    checkWhenActive()
    const subscription = AppState.addEventListener('change', checkWhenActive)
    return () => {
      live = false
      subscription.remove()
    }
  }, [])
  if (!review) return null
  const { workout, lastSet } = review
  const done = workout.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)
  const close = () => {
    if (!busy) setReview(null)
  }
  const resume = async () => {
    if (busy) return
    setBusy(true)
    try {
      await repo.pauseWorkout(workout.id, false)
      refreshSessionScreens()
      setReview(null)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  const finish = (earlier: boolean) => {
    setReview(null)
    router.push({ pathname: '/finish', params: { session: workout.id, mode: earlier ? 'earlier' : 'now' } })
  }
  return (
    <Dialog open onClose={close}>
      <ScrollView>
        <View className="gap-4">
          <View className="gap-1">
            <Text className={H2} accessibilityRole="header">
              {workout.dayName}
            </Text>
            <Text
              className={SECONDARY}
            >{`Paused · ${elapsedLabel(activeMs(workout, new Date()))} · ${done} ${done === 1 ? 'set' : 'sets'}`}</Text>
            <Text className={SECONDARY}>{`Started ${stamp(workout.startedAt)}`}</Text>
            {lastSet !== undefined ? (
              <Text className={SECONDARY}>{`Last set ${stamp(new Date(lastSet).toISOString())}`}</Text>
            ) : null}
          </View>
          {error ? <Text className="text-destructive">Could not resume this workout.</Text> : null}
          <View className="gap-2">
            <Button className={BTN} disabled={busy} onPress={resume}>
              <Text className={BTN_TEXT}>Continue workout</Text>
            </Button>
            {done > 0 ? (
              <>
                <Button variant="secondary" className={BTN} disabled={busy} onPress={() => finish(false)}>
                  <Text className={BTN_TEXT}>Finish now</Text>
                </Button>
                <Button variant="secondary" className={BTN} disabled={busy} onPress={() => finish(true)}>
                  <Text className={BTN_TEXT}>Finish earlier</Text>
                </Button>
              </>
            ) : null}
            <Button variant="ghost" className={BTN} disabled={busy} onPress={close}>
              <Text>Keep paused</Text>
            </Button>
          </View>
        </View>
      </ScrollView>
    </Dialog>
  )
}
