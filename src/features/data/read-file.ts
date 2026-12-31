import { unzipBackup } from '@/lib/backup-zip'
import {
  type ImportWarning,
  logRowsToWorkouts,
  measurementValue,
  rowsToBodyweights,
  rowsToMeasurements,
  type SheetRow,
  sheetUnits,
  trackerToWorkouts,
} from '@/lib/logic/import'
import { type PickedFile, sheetsOf } from './files'
import type { PendingImport } from './import-handoff'

/** What a sheet's headers say it is. */
function kindOf(rows: SheetRow[]): 'log' | 'tracker' | 'weights' | 'tape' | null {
  const keys = Object.keys(rows[0] ?? {})
  if (keys.includes('Exercise') && keys.includes('Set')) return 'log'
  if (keys.includes('Exercise') && keys.some((k) => /^Set \d+$/.test(k))) return 'tracker'
  if (['arm', 'chest', 'waist'].some((site) => measurementValue(rows[0] ?? {}, site) !== undefined)) return 'tape'
  if (keys.includes('Date') && keys.some((k) => k.toLowerCase().startsWith('weight'))) return 'weights'
  return null
}

/**
 * Reads a picked file into what the preview page shows: a backup (this app's, or the web app's) from its zip; the logs from Excel or CSV, in the Log or the Tracker layout, with the
 * weigh-ins and tape sheets when the file has them. Throws with a plain message when it is none of those.
 */
export async function readImport(file: PickedFile): Promise<PendingImport> {
  const name = file.name ?? ''
  const bytes = await file.bytes()
  // By what it holds, not its name: the picker may give none.
  const backup = unzipBackup(bytes)
  if (backup) return { kind: 'backup', name, backup }
  if (/\.(zip|json)$/i.test(name)) throw new Error('This file is not a backup of this app.')
  const sheets = sheetsOf(bytes)
  const warnings: ImportWarning[] = []
  const logSheets = sheets.filter((s) => kindOf(s.rows) === 'log')
  const trackerSheets = sheets.filter((s) => kindOf(s.rows) === 'tracker')
  const layout = trackerSheets.length > 0 && logSheets.length === 0 ? 'tracker' : 'log'
  const workouts =
    layout === 'tracker'
      ? trackerToWorkouts(trackerSheets, warnings)
      : logRowsToWorkouts(
          logSheets.flatMap((s) => s.rows),
          warnings,
        )
  const bodyweights = sheets.filter((s) => kindOf(s.rows) === 'weights').flatMap((s) => rowsToBodyweights(s.rows))
  const measurements = sheets.filter((s) => kindOf(s.rows) === 'tape').flatMap((s) => rowsToMeasurements(s.rows))
  if (workouts.length === 0 && bodyweights.length === 0 && measurements.length === 0) {
    throw new Error('No sessions, weigh-ins or tape in this file. Use a backup, or an Excel or CSV export.')
  }
  const units = sheets.map((s) => (kindOf(s.rows) ? sheetUnits(s.rows) : undefined)).find((u) => u !== undefined)
  return { kind: 'logs', name, layout, ...(units ? { units } : {}), workouts, bodyweights, measurements, warnings }
}
