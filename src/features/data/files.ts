import { getDocumentAsync } from 'expo-document-picker'
import { Directory, File, Paths } from 'expo-file-system'
import * as MailComposer from 'expo-mail-composer'
import * as Sharing from 'expo-sharing'
import * as XLSX from 'xlsx'

import { type Backup, dataCounts, exportBackup } from '@/db/backup'
import { getPref, setPref } from '@/db/prefs'
import { backupFileName, unzipBackup, ZIP_TYPE, zipBackup } from '@/lib/backup-zip'
import { longDate } from '@/lib/format'
import { backupMail, type ExportLayout, exportFileName } from '@/lib/logic/export'
import type { Units } from '@/lib/types'
import { backupZip, logsWorkbook, setsCsv, xlsxBytes } from './backup-file'

/*
 * The files of Your data: the snapshots the app keeps on its own, the backup and the logs shared out,
 * the mail, and the folder a copy of each snapshot goes to. expo-file-system's File and Directory,
 * expo-sharing for the share sheet, expo-mail-composer for the mail.
 */

/** Snapshots live in the app's own documents, out of sight; eight are kept, one a week. */
const SNAPSHOT_DIR = 'backups'
export const SNAPSHOTS_KEPT = 8
export const SNAPSHOT_EVERY_DAYS = 7
export const PREF_FOLDER = 'backupFolder'
export const PREF_EMAIL = 'email'
const PREF_LAST = 'lastBackupAt'

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const CSV_TYPE = 'text/csv'

function snapshotDir(): Directory {
  const dir = new Directory(Paths.document, SNAPSHOT_DIR)
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true })
  return dir
}

export interface Snapshot {
  file: File
  name: string
  /** When it was written, ISO. */
  at: string
  bytes: number
}

/** The snapshots on the phone, newest first. */
export function listSnapshots(): Snapshot[] {
  return snapshotDir()
    .list()
    .filter((f): f is File => f instanceof File && f.name.endsWith('.zip'))
    .map((file) => ({
      file,
      name: file.name,
      at: new Date(file.modificationTime ?? 0).toISOString(),
      bytes: file.size ?? 0,
    }))
    .sort((a, b) => b.at.localeCompare(a.at))
}

/** Only delete a current entry in the private snapshot directory. Shared copies and the weekly schedule stay intact. */
export function deleteSnapshot(snapshot: Snapshot): void {
  const current = listSnapshots().find((s) => s.name === snapshot.name)
  if (!current || current.at !== snapshot.at || current.bytes !== snapshot.bytes) {
    throw new Error('This snapshot has changed or is no longer available.')
  }
  current.file.delete()
}

/** When the last backup was made, by the app or by hand; null before the first. */
export async function lastBackupAt(): Promise<string | null> {
  return (await getPref(PREF_LAST)) ?? listSnapshots()[0]?.at ?? null
}

/** Writes a snapshot of everything now, mirrors it to the folder when one is set, and keeps the newest eight. */
export async function writeSnapshot(now = new Date()): Promise<Snapshot> {
  const file = new File(snapshotDir(), `ironkeep-snapshot-${now.toISOString().replace(/[:.]/g, '-')}.zip`)
  file.write(zipBackup(await exportBackup(now)))
  await setPref(PREF_LAST, now.toISOString())
  for (const old of listSnapshots().slice(SNAPSHOTS_KEPT)) old.file.delete()
  await mirrorToFolder(now)
  return { file, name: file.name, at: now.toISOString(), bytes: file.size ?? 0 }
}

/** A snapshot a week, taken on a launch once seven days have passed since the last backup. */
export async function autoSnapshot(now = new Date()): Promise<void> {
  const last = await lastBackupAt()
  if (last && now.getTime() - new Date(last).getTime() < SNAPSHOT_EVERY_DAYS * 86_400_000) return
  const counts = await dataCounts(now)
  if (counts.sessions === 0 && counts.weighIns === 0 && counts.tapeDays === 0) return
  await writeSnapshot(now)
}

/** Reads a snapshot back. */
export async function readSnapshot(s: Snapshot): Promise<Backup> {
  const backup = unzipBackup(await s.file.bytes())
  if (!backup) throw new Error('This snapshot is damaged.')
  return backup
}

// ---------------------------------------------------------------- the folder

/** The folder a copy of every snapshot goes to, picked once through the system's folder picker. */
export async function backupFolder(): Promise<Directory | null> {
  const uri = await getPref(PREF_FOLDER)
  if (!uri) return null
  try {
    const dir = new Directory(uri)
    return dir.exists ? dir : null
  } catch {
    return null
  }
}

/** Where the folder picker opens: Download/Ironkeep. Android refuses Download itself; without the folder it opens elsewhere. */
const START_FOLDER = 'content://com.android.externalstorage.documents/document/primary%3ADownload%2FIronkeep'

/** The system's folder picker; null when it was closed without one. */
async function pickFolder(): Promise<Directory | null> {
  try {
    return await Directory.pickDirectoryAsync(START_FOLDER)
  } catch {
    return null
  }
}

export async function pickBackupFolder(): Promise<void> {
  const dir = await pickFolder()
  if (dir) await setPref(PREF_FOLDER, dir.uri)
}

/** The folder's last path part: "Ironkeep" from a content URI. */
export function folderName(uri: string): string {
  const tail = decodeURIComponent(uri).split(/[/:]/).filter(Boolean).pop()
  return tail ?? 'the folder you picked'
}

export async function forgetBackupFolder(): Promise<void> {
  await setPref(PREF_FOLDER, null)
}

async function mirrorToFolder(now: Date): Promise<void> {
  const dir = await backupFolder()
  if (!dir) return
  try {
    const name = backupFileName(now)
    const zip = await backupZip(now)
    // A picked folder is a content URI: files in it are made through the folder, not by joining a path.
    for (const old of dir.list()) if (old instanceof File && old.name === name) old.delete()
    dir.createFile(name, ZIP_TYPE).write(zip)
  } catch {
    // A folder that is gone or no longer allowed is left for the next pick; the phone's own snapshot stands.
  }
}

// ---------------------------------------------------------------- sharing out

/** Writes `content` to the cache under `name` and hands it to the share sheet. */
export async function shareBytes(name: string, content: string | Uint8Array, mimeType: string): Promise<void> {
  const file = new File(Paths.cache, name)
  if (file.exists) file.delete()
  file.write(content)
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name })
}

/** Saves `content` on the phone: in the backup folder when one is set, else in a folder picked now. */
async function downloadBytes(name: string, content: string | Uint8Array, mimeType: string): Promise<string | null> {
  const dir = (await backupFolder()) ?? (await pickFolder())
  if (!dir) return null
  dir.createFile(name, mimeType).write(content)
  return folderName(dir.uri)
}

/** Where an export goes: the share sheet, or a folder on the phone. */
export type Destination = 'share' | 'download'

/** Hands the file over. Gives the folder's name after a download, and null when the folder picker was closed. */
async function deliver(to: Destination, name: string, content: string | Uint8Array, mimeType: string) {
  if (to === 'download') return downloadBytes(name, content, mimeType)
  await shareBytes(name, content, mimeType)
  return null
}

/** The backup file out of the app; it counts as a backup unless the folder picker was closed. */
export async function sendBackup(to: Destination, now = new Date()): Promise<string | null> {
  const folder = await deliver(to, backupFileName(now), await backupZip(now), ZIP_TYPE)
  if (to === 'share' || folder) await setPref(PREF_LAST, now.toISOString())
  return folder
}

export async function shareBackup(): Promise<void> {
  await sendBackup('share')
}

/** The sessions as a spreadsheet: Excel in either layout, or the sets alone as CSV, one row per set. */
export async function sendSheet(
  to: Destination,
  kind: ExportLayout | 'csv',
  units: Units,
  now = new Date(),
): Promise<string | null> {
  if (kind === 'csv') return deliver(to, exportFileName('csv', now), await setsCsv(units), CSV_TYPE)
  const bytes = xlsxBytes(await logsWorkbook(kind, units))
  return deliver(to, exportFileName('xlsx', now, kind), bytes, XLSX_TYPE)
}

/** The backup file mailed to the address kept in prefs, through the phone's mail app. */
export async function emailBackup(to: string, now = new Date()): Promise<boolean> {
  if (!(await MailComposer.isAvailableAsync())) return false
  const [zip, counts] = await Promise.all([backupZip(now), dataCounts(now)])
  const file = new File(Paths.cache, backupFileName(now))
  if (file.exists) file.delete()
  file.write(zip)
  const day = longDate(now.toISOString())
  await MailComposer.composeAsync({
    recipients: [to],
    subject: `IronKeep backup, ${day}`,
    body: backupMail({ day, ...counts }),
    attachments: [file.uri],
  })
  await setPref(PREF_LAST, now.toISOString())
  return true
}

// ---------------------------------------------------------------- reading a file in

export interface PickedFile {
  name: string
  text: () => Promise<string>
  bytes: () => Promise<Uint8Array>
}

/** The system's file picker, for a backup, an Excel file or a CSV. Null when nothing was picked. */
export async function pickFile(): Promise<PickedFile | null> {
  const picked = await getDocumentAsync({ copyToCacheDirectory: true, multiple: false })
  if (picked.canceled) return null
  const asset = picked.assets[0]
  if (!asset) throw new Error('The selected file could not be opened.')
  const file = new File(asset.uri)
  return { name: asset.name || file.name || 'file', text: () => file.text(), bytes: () => file.bytes() }
}

/** Every sheet of a workbook as rows keyed by its headers. */
export function sheetsOf(bytes: Uint8Array): { name: string; rows: Record<string, unknown>[] }[] {
  const wb = XLSX.read(bytes, { type: 'array', cellDates: false })
  return wb.SheetNames.map((name) => {
    const sheet = wb.Sheets[name]
    return { name, rows: sheet ? XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' }) : [] }
  })
}

/** The raw database file, for the migration-failed screen: every byte of it, to the share sheet. */
export async function shareRawDatabase(): Promise<void> {
  const db = new File(Paths.document, 'SQLite', 'ironkeep.db')
  if (!db.exists) return
  await Sharing.shareAsync(db.uri, { mimeType: 'application/octet-stream', dialogTitle: 'ironkeep.db' })
}
