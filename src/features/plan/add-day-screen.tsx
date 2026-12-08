import { useRouter } from 'expo-router'
import { useState } from 'react'

import { SheetBody, SheetHeader } from '@/components/sheet'
import { SECONDARY } from '@/components/typography'
import { Text } from '@/components/ui/text'
import * as repo from '@/db/repo'
import type { DayType } from '@/lib/types'
import { KindGrid } from './kind-grid'

/** A new day for the plan (canvas: Plan, add a day): pick its kind, it comes with five lifts. The `/add-day` sheet. */
export function AddDayScreen() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  async function add(type: DayType) {
    if (busy) return
    setBusy(true)
    try {
      await repo.addDay(type)
      router.back()
    } finally {
      setBusy(false)
    }
  }
  return (
    <SheetBody>
      <SheetHeader title="What kind of day?">
        <Text className={SECONDARY}>It starts with five lifts you can change.</Text>
      </SheetHeader>
      <KindGrid onPick={add} disabled={busy} />
    </SheetBody>
  )
}
