import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from '@jest/globals'
import { strToU8 } from 'fflate'
import * as XLSX from 'xlsx'
import { parseBackup } from '@/lib/backup'
import { zipBackup } from '@/lib/backup-zip'
import { logsIn } from '@/lib/logic/import'
import { readImport } from './read-file'

it('imports sessions, weigh-ins and unit-labelled tape sheets from the web workbook', async () => {
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      ['Date', 'Time', 'Day', 'Type', 'Exercise', 'Muscle', 'Set', 'Weight (kg)', 'Reps', 'Seconds', 'Effort', 'Note'],
      ['2026-10-12', '18:00', 'Push A', 'push', 'Barbell Bench Press', 'chest', 1, 60, 8, '', 'OK', ''],
    ]),
    'Sets',
  )
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      ['Date', 'Weight (kg)'],
      ['2026-10-12', 72],
    ]),
    'Bodyweight',
  )
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      ['Date', 'Arm (cm)', 'Chest (cm)', 'Waist (cm)'],
      ['2026-10-12', 35, 100, 80],
    ]),
    'Measurements',
  )
  const bytes = new Uint8Array(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }))
  const result = await readImport({ name: 'web.xlsx', bytes: async () => bytes, text: async () => '' })
  expect(result.kind).toBe('logs')
  if (result.kind !== 'logs') throw new Error('Expected spreadsheet logs')
  expect(result.workouts).toHaveLength(1)
  expect(result.bodyweights[0].weight).toBe(72)
  expect(result.measurements[0]).toMatchObject({ arm: 35, chest: 100, waist: 80 })
})

it('reads a backup from its zip, whatever the picker calls it, and no longer from plain JSON', async () => {
  const text = readFileSync(join(__dirname, '../../db/__fixtures__/web-backup.json'), 'utf8')
  const backup = parseBackup(text)
  const read = (name: string, bytes: Uint8Array) => readImport({ name, bytes: async () => bytes, text: async () => '' })
  for (const name of ['ironkeep-backup-2026-10-23.zip', 'file']) {
    expect(await read(name, zipBackup(backup))).toEqual({ kind: 'backup', name, backup })
  }
  await expect(read('ironkeep-backup-2026-10-23.json', strToU8(text))).rejects.toThrow('not a backup')
})

it.each([
  { unit: 'lb', length: 'in', to: 'kg', weight: 45.36, arm: 35.56 },
  { unit: 'kg', length: 'cm', to: 'lb', weight: 220.46, arm: 5.512 },
] as const)('reads the $unit in the headers and converts to $to', async ({ unit, length, to, weight, arm }) => {
  const workbook = XLSX.utils.book_new()
  const add = (name: string, rows: (string | number)[][]) =>
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), name)
  // The Tracker layout, whose rows lose their own header on the way.
  add('Push', [
    ['Date', 'Exercise', 'Sets', `Weight (${unit})`, 'Set 1', 'Set 2'],
    ['2026-10-12', 'Barbell Bench Press', 2, 100, 8, 7],
  ])
  add('Bodyweight', [
    ['Date', `Weight (${unit})`],
    ['2026-10-12', 100],
  ])
  add('Measurements', [
    ['Date', `Arm (${length})`],
    ['2026-10-12', 14],
  ])
  const bytes = new Uint8Array(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }))
  const read = await readImport({ name: 'a.xlsx', bytes: async () => bytes, text: async () => '' })
  if (read.kind !== 'logs') throw new Error('Expected spreadsheet logs')
  expect(read.units).toBe(unit)
  const logs = logsIn(read, to)
  expect(logs.workouts[0].entries[0].sets.map((s) => [s.weight, s.reps])).toEqual([
    [weight, 8],
    [weight, 7],
  ])
  expect(logs.bodyweights[0].weight).toBe(weight)
  expect(logs.measurements[0].arm).toBe(arm)
  expect(logsIn(read, unit)).toBe(read)
})
