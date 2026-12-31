import { afterEach, beforeEach, expect, it } from '@jest/globals'
import { strFromU8, unzipSync } from 'fflate'
import * as XLSX from 'xlsx'
import { exportBackup } from '@/db/backup'
import { setDbForTests } from '@/db/handle'
import * as repo from '@/db/repo'
import { openTestDb } from '@/db/test-db'
import { unzipBackup } from '@/lib/backup-zip'
import { must } from '@/lib/must'
import { backupZip, setsCsv } from './backup-file'

const now = new Date(2026, 9, 24, 10)
let closeDb: () => void = () => {}

beforeEach(async () => {
  const { db, close } = openTestDb()
  setDbForTests(db)
  closeDb = close
  await repo.saveSettings({ units: 'kg', setupDone: true })
  await repo.logPastWorkout('legs-a', '2026-10-20T12:00:00.000Z', [
    { exerciseId: 'leg-curl', sets: [{ weight: 25, reps: 14, done: true }, { done: false }] },
  ])
})

afterEach(() => {
  setDbForTests(undefined)
  closeDb()
})

it('holds the backup a restore reads and the files people open, as the web zip does', async () => {
  const zip = await backupZip(now)
  const files = unzipSync(zip)
  expect(Object.keys(files).sort()).toEqual([
    'README.md',
    'backup.json',
    'plan.xlsx',
    'sessions.csv',
    'tape.csv',
    'weigh-ins.csv',
  ])
  expect(unzipBackup(zip)).toEqual(await exportBackup(now))

  const readme = strFromU8(must(files['README.md'], 'readme'))
  expect(readme).toContain('1 finished session (1 set)')
  // Every file is explained, and none is that the zip does not hold.
  const listed = [...readme.matchAll(/^\| (\S+\.\w+) \|/gm)].map((m) => m[1])
  expect(listed.sort()).toEqual(
    Object.keys(files)
      .filter((n) => n !== 'README.md')
      .sort(),
  )

  const [head, ...rows] = strFromU8(must(files['sessions.csv'], 'sessions')).trim().split('\n')
  expect(head).toContain('Weight (kg)')
  expect(rows).toHaveLength(1)
  expect(await setsCsv('kg')).toBe(strFromU8(must(files['sessions.csv'], 'sessions')))
  expect(XLSX.read(must(files['plan.xlsx'], 'plan'), { type: 'array' }).SheetNames).toContain('Plan')
})
