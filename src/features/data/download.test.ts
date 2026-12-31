import { afterEach, beforeEach, expect, it, jest } from '@jest/globals'
import { Directory } from 'expo-file-system'
import { setDbForTests } from '@/db/handle'
import { getPref } from '@/db/prefs'
import * as repo from '@/db/repo'
import { openTestDb } from '@/db/test-db'
import { folderName, sendBackup } from './files'

let closeDb: () => void = () => {}

beforeEach(async () => {
  const { db, close } = openTestDb()
  setDbForTests(db)
  closeDb = close
  await repo.saveSettings({ units: 'kg', setupDone: true })
})

afterEach(() => {
  jest.restoreAllMocks()
  setDbForTests(undefined)
  closeDb()
})

it('saves the backup in the folder picked, says which, and counts it as a backup', async () => {
  const write = jest.fn()
  const createFile = jest.fn((_name: string, _type: string) => ({ write }))
  const dir = { uri: 'content://tree/primary%3ADownload%2FIronkeep', createFile } as unknown as Directory
  jest.spyOn(Directory, 'pickDirectoryAsync').mockResolvedValue(dir)
  expect(await sendBackup('download', new Date(2026, 11, 31, 10))).toBe('Ironkeep')
  expect(createFile).toHaveBeenCalledWith('ironkeep-backup-2026-12-31.zip', 'application/zip')
  expect(write).toHaveBeenCalledTimes(1)
  expect(await getPref('lastBackupAt')).not.toBeNull()
})

it('is no backup when the folder picker is closed', async () => {
  jest.spyOn(Directory, 'pickDirectoryAsync').mockRejectedValue(new Error('cancelled'))
  expect(await sendBackup('download')).toBeNull()
  expect(await getPref('lastBackupAt')).toBeNull()
})

it('names a folder by its last part', () => {
  expect(folderName('content://tree/primary%3ADownload%2FIronkeep')).toBe('Ironkeep')
  expect(folderName('content://tree/primary%3ADownload%2FIronkeep/')).toBe('Ironkeep')
})
