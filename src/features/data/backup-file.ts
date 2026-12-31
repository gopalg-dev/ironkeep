import { strToU8 } from 'fflate'
import * as XLSX from 'xlsx'
import { exportBackup } from '@/db/backup'
import * as repo from '@/db/repo'
import { zipBackup } from '@/lib/backup-zip'
import { planSourceInfo } from '@/lib/content'
import {
  bodyweightsToRows,
  dataReadme,
  type ExportLayout,
  measurementsToRows,
  setHeaders,
  setsToRows,
  trackerSheets,
} from '@/lib/logic/export'
import { GUIDE_LINES } from '@/lib/logic/plan-sheet'
import { dayKey } from '@/lib/logic/stats'
import { planWorkbook } from '@/lib/plan-workbook'
import { BUNDLED_SPLITS } from '@/lib/splits'
import type { Units } from '@/lib/types'

/* What goes into the files of Your data, before they are written, shared or mailed (see files.ts). */

/** The logs as sheets: every set, every weigh-in, every tape day, with headers in the phone's units. */
function logSheets(data: repo.ExportData, units: Units) {
  const sets = XLSX.utils.json_to_sheet(setsToRows(data.workouts))
  XLSX.utils.sheet_add_aoa(sets, [setHeaders(units)], { origin: 'A1' })
  const bodyweight = XLSX.utils.json_to_sheet(bodyweightsToRows(data.bodyweights))
  XLSX.utils.sheet_add_aoa(bodyweight, [['Date', `Weight (${units})`]], { origin: 'A1' })
  const tape = XLSX.utils.json_to_sheet(measurementsToRows(data.measurements))
  const length = units === 'kg' ? 'cm' : 'in'
  XLSX.utils.sheet_add_aoa(tape, [['Date', `Arm (${length})`, `Chest (${length})`, `Waist (${length})`]], {
    origin: 'A1',
  })
  return { sets, bodyweight, tape }
}

export const xlsxBytes = (wb: XLSX.WorkBook) =>
  new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer)

/** The logs as a workbook: the Log layout's three sheets, or the Tracker layout's sheet per day. */
export async function logsWorkbook(layout: ExportLayout, units: Units): Promise<XLSX.WorkBook> {
  const data = await repo.getExportData()
  const sheets = logSheets(data, units)
  const wb = XLSX.utils.book_new()
  if (layout === 'tracker') {
    for (const sheet of trackerSheets(data.workouts, units)) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([sheet.headers, ...sheet.rows]), sheet.name)
    }
  } else {
    XLSX.utils.book_append_sheet(wb, sheets.sets, 'Sets')
  }
  XLSX.utils.book_append_sheet(wb, sheets.bodyweight, 'Bodyweight')
  XLSX.utils.book_append_sheet(wb, sheets.tape, 'Measurements')
  return wb
}

/** The sets alone as CSV, one row per set. */
export async function setsCsv(units: Units): Promise<string> {
  return XLSX.utils.sheet_to_csv(logSheets(await repo.getExportData(), units).sets)
}

/**
 * The backup file that leaves the phone, as the web app writes it: the backup a restore reads, and beside it the
 * same data for people to open. A README.md saying what each file and column is, the logs as CSV, and the plan as
 * the Excel file Bring your own plan reads (a CSV would let Excel turn "6-10" into a date).
 */
export async function backupZip(now = new Date()): Promise<Uint8Array> {
  const [backup, data] = await Promise.all([exportBackup(now), repo.getExportData()])
  const { units, split } = data.settings
  const sheets = logSheets(data, units)
  const csv = (sheet: XLSX.WorkSheet) => strToU8(XLSX.utils.sheet_to_csv(sheet))
  const source = planSourceInfo(BUNDLED_SPLITS, split, data.plan.days.length)
  const readme = dataReadme({
    units,
    today: dayKey(now),
    sessions: data.workouts.filter((w) => w.status === 'done').length,
    sets: setsToRows(data.workouts).length,
    weighIns: data.bodyweights.length,
    tapeDays: data.measurements.length,
    // The template's own guide, without its title line.
    planGuide: GUIDE_LINES.slice(1).flatMap((line) => line.slice(0, 1)),
  })
  return zipBackup(backup, {
    'README.md': strToU8(readme),
    'sessions.csv': csv(sheets.sets),
    'weigh-ins.csv': csv(sheets.bodyweight),
    'tape.csv': csv(sheets.tape),
    'plan.xlsx': xlsxBytes(planWorkbook(data.plan.days, source.custom ? null : source)),
  })
}
