import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { type Backup, MAX_BACKUP_BYTES, parseBackup } from './backup'
import { dayKey } from './logic/stats'

/*
 * The backup file: a zip holding the backup as `backup.json`, a small part of the JSON's own size. The web app and
 * the Android app hold the same copy of this file, so either opens what the other wrote.
 */

export const ZIP_TYPE = 'application/zip'
const ENTRY = 'backup.json'
const TOO_BIG = 'Backup files must be 20 MB or smaller.'

/** `ironkeep-backup-2026-10-22.zip`: the backup file's name, by the day. */
export const backupFileName = (now = new Date()) => `ironkeep-backup-${dayKey(now)}.zip`

/** `extras` are files for people to open, like a spreadsheet of the sessions; a restore reads only the backup. */
export function zipBackup(backup: object, extras: Record<string, Uint8Array> = {}) {
  return zipSync({ ...extras, [ENTRY]: strToU8(JSON.stringify(backup)) })
}

/** The backup in a file, or null when the file is no zip or holds none: an Excel workbook is a zip too. */
export function unzipBackup(bytes: Uint8Array): Backup | null {
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return null
  if (bytes.length > MAX_BACKUP_BYTES) throw new Error(TOO_BIG)
  let json: Uint8Array | undefined
  let size = 0
  try {
    const files = unzipSync(bytes, {
      filter: (file) => {
        if (file.name !== ENTRY) return false
        // Read before it is unpacked: a small zip can hold a huge file.
        size = file.originalSize
        return size <= MAX_BACKUP_BYTES
      },
    })
    json = files[ENTRY]
  } catch {
    throw new Error('This zip file is damaged.')
  }
  if (size > MAX_BACKUP_BYTES) throw new Error(TOO_BIG)
  return json ? parseBackup(strFromU8(json)) : null
}
