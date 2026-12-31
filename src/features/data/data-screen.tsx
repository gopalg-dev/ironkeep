import { useFocusEffect, useRouter } from 'expo-router'
import {
  ArrowLeft,
  ChevronRight,
  Download,
  FileArchive,
  FileSpreadsheet,
  FolderOpen,
  History,
  Mail,
  Share2,
  Upload,
  X,
} from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { View } from 'react-native'

import { BTN, BTN_GHOST, BTN_GHOST_TEXT, BTN_TEXT } from '@/components/button-styles'
import { Card } from '@/components/card'
import { Dialog } from '@/components/dialog'
import { IconButton } from '@/components/icon-button'
import { INPUT } from '@/components/input-styles'
import { BigTitle } from '@/components/page-bar'
import { Group, Row, RowBody, RowSub, RowTitle } from '@/components/row'
import { Screen } from '@/components/screen'
import { SectionTitle } from '@/components/section-title'
import { Stat } from '@/components/stat-tile'
import { BODY, H2, NUMBER, SECONDARY, TITLE } from '@/components/typography'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Input } from '@/components/ui/input'
import { Text } from '@/components/ui/text'
import { type DataCounts, dataCounts } from '@/db/backup'
import { getPref, setPref } from '@/db/prefs'
import * as repo from '@/db/repo'
import { setPick } from '@/features/stats/pick-sheet'
import { errorMessage, relativeDay } from '@/lib/format'
import type { ExportLayout } from '@/lib/logic/export'
import type { Settings } from '@/lib/types'
import { cn } from '@/lib/utils'
import {
  backupFolder,
  type Destination,
  emailBackup,
  folderName,
  forgetBackupFolder,
  lastBackupAt,
  listSnapshots,
  PREF_EMAIL,
  pickBackupFolder,
  pickFile,
  sendBackup,
  sendSheet,
} from './files'
import { setImport } from './import-handoff'
import { readImport } from './read-file'

const SESSIONS = 'Spreadsheet'
const EMAIL = 'Email to me'
const FOLDER = 'Backup folder'
const IMPORT_FILE = 'Import a file'
const IMPORT_SUB = 'Backup, Excel or CSV'
const SNAPSHOTS = 'Snapshots on this phone'
const SHEETS = [
  { id: 'log', label: 'Excel, one row per set' },
  { id: 'tracker', label: 'Excel, a sheet per day' },
  { id: 'csv', label: 'CSV, one row per set' },
]

interface Loaded {
  settings: Settings
  counts: DataCounts
  backupAt: string | null
  folder: string | null
  email: string | null
  snapshots: { count: number; newest: string | null }
}

/**
 * Your data (canvas: SettingsData, DataDeleteAll): what the phone holds, the ways out (backup file,
 * the sessions as a spreadsheet, mail, a folder), the ways in (a file, the snapshots), and Delete everything behind a
 * typed phrase. The `/data` page, from Settings and from Stats.
 */
export function DataScreen() {
  const router = useRouter()
  const [data, setData] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [askEmail, setAskEmail] = useState(false)
  const [email, setEmail] = useState('')

  const load = useCallback(async () => {
    const [settings, counts, backupAt, folder, mail] = await Promise.all([
      repo.getSettings(),
      dataCounts(),
      lastBackupAt(),
      backupFolder(),
      getPref(PREF_EMAIL),
    ])
    const snaps = listSnapshots()
    setData({
      settings,
      counts,
      backupAt,
      folder: folder?.uri ?? null,
      email: mail,
      snapshots: { count: snaps.length, newest: snaps[0]?.at ?? null },
    })
  }, [])
  useFocusEffect(
    useCallback(() => {
      load()
    }, [load]),
  )

  /** Runs one of the file actions, one at a time, and shows what went wrong when it did. */
  async function run(action: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setProblem(null)
    setSaved(null)
    try {
      await action()
      await load()
    } catch (err) {
      setProblem(errorMessage(err, 'That did not work.'))
    } finally {
      setBusy(false)
    }
  }

  const bar = {
    title: 'Your data',
    left: <IconButton as={ArrowLeft} tone="surface" accessibilityLabel="Back" onPress={() => router.back()} />,
  }
  if (!data) return <Screen bar={bar}>{null}</Screen>
  const { settings, counts, backupAt, folder, snapshots } = data
  const units = settings.units
  const backupLine = backupAt
    ? `Last backup ${relativeDay(backupAt)}${folder ? `, in ${folderName(folder)}` : ''}`
    : 'No backup yet'
  const snapshotLine =
    snapshots.count === 0 ? 'None yet' : `${snapshots.count} kept, newest ${relativeDay(snapshots.newest ?? '')}`

  /** Sends a file out, and says where a download went. */
  const send = (file: () => Promise<string | null>) =>
    run(async () => {
      const place = await file()
      if (place) setSaved(`Saved in ${place}.`)
    })

  function pickSheet(to: Destination) {
    setPick({
      title: SESSIONS,
      options: SHEETS,
      current: undefined,
      onPick: (id) => void send(() => sendSheet(to, id as ExportLayout | 'csv', units)),
    })
    router.push('/pick')
  }

  async function importFile() {
    await run(async () => {
      const file = await pickFile()
      if (!file) return
      setImport(await readImport(file))
      router.push('/data/import')
    })
  }

  async function sendMail() {
    const to = email.trim()
    if (!to) return
    setAskEmail(false)
    await run(async () => {
      await setPref(PREF_EMAIL, to)
      if (!(await emailBackup(to))) throw new Error('No mail app on this phone.')
    })
  }

  return (
    <Screen bar={bar}>
      <View className="min-h-11" />
      <BigTitle className="mt-4">
        <Text accessibilityRole="header" className={TITLE}>
          Your data
        </Text>
      </BigTitle>

      <Card className="mt-4">
        <View className="flex-row gap-2">
          <Stat value={counts.sessions.toLocaleString()} label="sessions" />
          <Stat value={counts.sets.toLocaleString()} label="sets" />
          <Stat value={String(counts.months)} label="months" />
        </View>
        <Text className={cn(SECONDARY, NUMBER, 'mt-3')}>{backupLine}</Text>
      </Card>
      {problem ? <Text className={cn(BODY, 'mt-3 px-1 text-destructive')}>{problem}</Text> : null}
      {saved ? (
        <Text accessibilityLiveRegion="polite" className={cn(BODY, 'mt-3 px-1')}>
          {saved}
        </Text>
      ) : null}

      <SectionTitle className="mt-6">Export</SectionTitle>
      <Group className="mt-2">
        <ExportRow
          icon={FileArchive}
          title="Backup file"
          sub="All in one zip"
          busy={busy}
          onSend={(to) => send(() => sendBackup(to))}
        />
        <ExportRow icon={FileSpreadsheet} title={SESSIONS} sub="Excel or CSV" busy={busy} onSend={pickSheet} />
      </Group>
      <Group className="mt-2">
        <Row
          accessibilityLabel={EMAIL}
          onPress={() => {
            setEmail(data.email ?? '')
            setAskEmail(true)
          }}
        >
          <Icon as={Mail} strokeWidth={1.75} className="size-5.5 text-foreground" />
          <RowBody>
            <RowTitle>{EMAIL}</RowTitle>
            <RowSub>{data.email ?? 'Pick an address'}</RowSub>
          </RowBody>
          <Icon as={ChevronRight} strokeWidth={1.75} className="size-5.5 text-muted-foreground" />
        </Row>
        <Row
          accessibilityLabel={FOLDER}
          onPress={() => run(async () => (folder ? forgetBackupFolder() : pickBackupFolder()))}
        >
          <Icon as={FolderOpen} strokeWidth={1.75} className="size-5.5 text-foreground" />
          <RowBody>
            <RowTitle>{FOLDER}</RowTitle>
            <RowSub className={NUMBER}>
              {folder ? `${folderName(folder)}, every 7 days` : 'None, snapshots stay in the app'}
            </RowSub>
          </RowBody>
          {folder ? (
            <Icon as={X} strokeWidth={1.75} className="size-5.5 text-muted-foreground" />
          ) : (
            <Icon as={ChevronRight} strokeWidth={1.75} className="size-5.5 text-muted-foreground" />
          )}
        </Row>
      </Group>

      <SectionTitle className="mt-6">Import</SectionTitle>
      <Group className="mt-2">
        <Row tall accessibilityLabel={IMPORT_FILE} onPress={importFile}>
          <Icon as={Upload} strokeWidth={1.75} className="size-5.5 text-foreground" />
          <RowBody>
            <RowTitle>{IMPORT_FILE}</RowTitle>
            <RowSub>{IMPORT_SUB}</RowSub>
          </RowBody>
          <Icon as={ChevronRight} strokeWidth={1.75} className="size-5.5 text-muted-foreground" />
        </Row>
        <Row tall accessibilityLabel={SNAPSHOTS} onPress={() => router.push('/data/snapshots')}>
          <Icon as={History} strokeWidth={1.75} className="size-5.5 text-foreground" />
          <RowBody>
            <RowTitle>{SNAPSHOTS}</RowTitle>
            <RowSub className={NUMBER}>{snapshotLine}</RowSub>
          </RowBody>
          <Icon as={ChevronRight} strokeWidth={1.75} className="size-5.5 text-muted-foreground" />
        </Row>
      </Group>

      <Dialog open={askEmail} onClose={() => setAskEmail(false)}>
        <Text accessibilityRole="header" className={H2}>
          {EMAIL}
        </Text>
        <Input
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoFocus
          accessibilityLabel="Email address"
          className={cn(BODY, INPUT)}
        />
        <View className="gap-2">
          <Button className={BTN} disabled={!email.trim() || busy} onPress={sendMail}>
            <Icon as={Mail} className="size-4.5 text-primary-foreground" />
            <Text className={BTN_TEXT}>Send the backup</Text>
          </Button>
          <Button variant="ghost" className={BTN_GHOST} onPress={() => setAskEmail(false)}>
            <Text className={BTN_GHOST_TEXT}>Cancel</Text>
          </Button>
        </View>
      </Dialog>
    </Screen>
  )
}

/** One export: what it is, then share and download on the right, as icons so the words fit a 360 dp phone. */
function ExportRow({
  icon,
  title,
  sub,
  busy,
  onSend,
}: {
  icon: typeof FileArchive
  title: string
  sub: string
  busy: boolean
  onSend: (to: Destination) => void
}) {
  return (
    <Row tall accessibilityLabel={title}>
      <Icon as={icon} strokeWidth={1.75} className="size-5.5 text-foreground" />
      <RowBody>
        <RowTitle>{title}</RowTitle>
        <RowSub>{sub}</RowSub>
      </RowBody>
      <IconButton as={Share2} accessibilityLabel={`Share ${title}`} disabled={busy} onPress={() => onSend('share')} />
      <IconButton
        as={Download}
        accessibilityLabel={`Download ${title}`}
        disabled={busy}
        onPress={() => onSend('download')}
      />
    </Row>
  )
}
