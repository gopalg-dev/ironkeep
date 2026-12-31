import { useState } from 'react'
import { View } from 'react-native'
import { z } from 'zod'
import * as repo from '@/db/repo'
import { longDate } from '@/lib/format'
import type { BodyweightLog, MeasurementLog } from '@/lib/types'
import { Dialog } from './dialog'
import { INPUT } from './input-styles'
import { ReplaceDialog } from './replace-dialog'
import { H2 } from './typography'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Text } from './ui/text'

const positive = z
  .string()
  .trim()
  .regex(/^\d*([.,]\d+)?$/)
  .transform((s) => Number(s.replace(',', '.')))
  .pipe(z.number().positive())
const tapeValues = z.object({ arm: positive.optional(), chest: positive.optional(), waist: positive.optional() })
export function MeasurementDialog({
  log,
  unit,
  onClose,
  onChanged,
}: {
  log: MeasurementLog | BodyweightLog
  unit: string
  onClose: () => void
  onChanged: () => Promise<void>
}) {
  const weight = 'weight' in log
  const name = weight ? 'weigh-in' : 'measurement'
  const [values, setValues] = useState(
    (): Record<string, string> =>
      weight
        ? { bodyweight: String(log.weight) }
        : { arm: String(log.arm ?? ''), chest: String(log.chest ?? ''), waist: String(log.waist ?? '') },
  )
  const [remove, setRemove] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fields = Object.entries(values).filter(([, value]) => value.trim())
  const parsed = weight ? positive.safeParse(values.bodyweight) : tapeValues.safeParse(Object.fromEntries(fields))
  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (!parsed.success || busy) return
    setBusy(true)
    try {
      if (typeof parsed.data === 'number') await repo.updateBodyweight(log.id, parsed.data)
      else await repo.updateMeasurement(log.id, parsed.data)
      await onChanged()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : `Could not save the ${name}.`)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Dialog
        open={!remove}
        onClose={() => {
          if (!busy) onClose()
        }}
      >
        <Text className={H2} accessibilityRole="header">
          {longDate(log.date)}
        </Text>
        {Object.keys(values).map((site) => (
          <View key={site} className="flex-row items-center justify-between gap-3">
            <Text>{`${site} (${unit})`}</Text>
            <Input
              value={values[site]}
              onChangeText={(text) => setValues((v) => ({ ...v, [site]: text }))}
              accessibilityLabel={`${site}, ${unit}`}
              keyboardType="decimal-pad"
              className={`${INPUT} w-auto min-w-24 font-normal`}
            />
          </View>
        ))}
        {error ? <Text className="text-destructive">{error}</Text> : null}
        <Button disabled={busy || !parsed.success || !fields.length} onPress={() => void save()}>
          <Text>Save changes</Text>
        </Button>
        <Button disabled={busy} variant="secondary" onPress={() => setRemove(true)}>
          <Text>Remove {name}</Text>
        </Button>
        <Button disabled={busy} variant="ghost" onPress={onClose}>
          <Text>Cancel</Text>
        </Button>
      </Dialog>
      <ReplaceDialog
        open={remove}
        title={`Remove this ${name}?`}
        phraseRequired={`delete ${name}`}
        actionLabel="Remove"
        consequence={`This ${name} leaves your history and charts.`}
        onClose={() => setRemove(false)}
        onConfirm={async () => {
          if (weight) await repo.deleteBodyweight(log.id)
          else await repo.deleteMeasurement(log.id)
          await onChanged()
          onClose()
        }}
      />
    </>
  )
}
