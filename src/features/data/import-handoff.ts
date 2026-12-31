import type { Backup } from '@/lib/backup'
import type { ImportWarning } from '@/lib/logic/import'
import type { BodyweightLog, MeasurementLog, Units, Workout } from '@/lib/types'

/** A file read in, on its way from the picker to the preview page. */
export type PendingImport =
  | { kind: 'backup'; name: string; backup: Backup }
  | {
      kind: 'logs'
      name: string
      layout: 'log' | 'tracker'
      /** The unit its headers name, when they do. */
      units?: Units
      workouts: Workout[]
      bodyweights: BodyweightLog[]
      measurements: MeasurementLog[]
      warnings: ImportWarning[]
    }

let pending: PendingImport | null = null

export function setImport(value: PendingImport | null): void {
  pending = value
}

export function getImport(): PendingImport | null {
  return pending
}
