import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from '@jest/globals'
import { strToU8, unzipSync, zipSync } from 'fflate'
import { MAX_BACKUP_BYTES, parseBackup } from './backup'
import { backupFileName, unzipBackup, zipBackup } from './backup-zip'

const text = readFileSync(join(__dirname, '../db/__fixtures__/web-backup.json'), 'utf8')
const backup = parseBackup(text)

describe('the backup file', () => {
  it('comes back the same out of its zip, and is far smaller', () => {
    const zip = zipBackup(backup)
    expect(unzipBackup(zip)).toEqual(backup)
    expect(zip.length).toBeLessThan(JSON.stringify(backup).length / 2)
    expect(backupFileName(new Date(2026, 9, 23, 10))).toBe('ironkeep-backup-2026-10-23.zip')
  })

  it('restores the same with files for people beside it', () => {
    const zip = zipBackup(backup, { 'README.md': strToU8('hello') })
    expect(Object.keys(unzipSync(zip)).sort()).toEqual(['README.md', 'backup.json'])
    expect(unzipBackup(zip)).toEqual(backup)
  })

  it('is only ever a zip with a backup in it', () => {
    expect(unzipBackup(strToU8(text))).toBeNull()
    expect(unzipBackup(zipSync({ 'notes.txt': strToU8('hello') }))).toBeNull()
  })

  it('says what is wrong with one it cannot use', () => {
    expect(() => unzipBackup(zipBackup(backup).slice(0, 200))).toThrow('damaged')
    expect(() => unzipBackup(zipSync({ 'backup.json': strToU8('{}') }))).toThrow('not a supported')
    const huge = zipSync({ 'backup.json': new Uint8Array(MAX_BACKUP_BYTES + 1) })
    expect(huge.length).toBeLessThan(100_000)
    expect(() => unzipBackup(huge)).toThrow('20 MB')
  })
})
