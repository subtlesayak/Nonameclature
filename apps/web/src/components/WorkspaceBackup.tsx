import { useEffect, useRef, useState } from 'react'
import type { PackManifest } from '../../../../packages/lexical/types.ts'
import { installPack, listInstalledPacks } from '../lexicalPacks.ts'
import { packRestoreStatus } from '../pack-restoration.ts'
import { downloadText } from '../sharing.ts'
import { currentWorkspace, useStudio, type Workspace } from '../store.ts'
import { createWorkspaceBackup, parseWorkspaceBackup } from '../workspace-backup.ts'
import { BackupPackList } from './BackupPackList.tsx'
import { Dialog } from './Dialog.tsx'

const countLabel = (count: number, singular: string, plural = singular + 's') => `${count} ${count === 1 ? singular : plural}`

export function WorkspaceBackup({ close, restore }: { close: () => void; restore: (workspace: Workspace) => Promise<boolean> }) {
  const [preview, setPreview] = useState<{ filename: string; workspace: Workspace }>()
  const [reading, setReading] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [installed, setInstalled] = useState<PackManifest[]>()
  const [inventoryError, setInventoryError] = useState(false)
  const [pending, setPending] = useState('')
  const [packStatus, setPackStatus] = useState('')
  const [packError, setPackError] = useState('')
  const [error, setError] = useState('')
  const restorePacks = useStudio(state => state.packRestore)
  const clearPackRestore = useStudio(state => state.clearPackRestore)
  const fileInput = useRef<HTMLInputElement>(null)
  const checklistTitle = useRef<HTMLHeadingElement>(null)
  const focusChecklist = useRef(false)
  const packFocus = useRef<HTMLLIElement | null>(null)
  const busy = reading || restoring || downloading || !!pending

  async function readInventory() {
    try {
      const packs = await listInstalledPacks()
      setInstalled(packs)
      setInventoryError(false)
      return packs
    } catch {
      setInstalled(undefined)
      setInventoryError(true)
    }
  }

  useEffect(() => { void readInventory() }, [])
  useEffect(() => {
    if (!preview && !restoring && focusChecklist.current) {
      focusChecklist.current = false
      checklistTitle.current?.focus()
    }
  }, [preview, restoring])
  useEffect(() => {
    if (pending) return
    const row = packFocus.current
    packFocus.current = null
    const focused = document.activeElement
    if (row?.isConnected && (focused === document.body || focused === row.closest('dialog'))) {
      (row.querySelector('button') ?? row.querySelector('strong'))?.focus()
    }
  }, [pending])

  async function backup() {
    setDownloading(true)
    setError('')
    const snapshot = currentWorkspace()
    const packs = await readInventory()
    downloadText('nonameclature-workspace.json', createWorkspaceBackup(snapshot, packs), 'application/json')
    setDownloading(false)
    if (!packs) setError('The workspace backup was downloaded. Installed pack versions could not be read.')
  }

  async function browse(file: File) {
    setPreview(undefined)
    setError('')
    setReading(true)
    try { setPreview({ filename: file.name, workspace: parseWorkspaceBackup(await file.text()) }) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to read the backup file.') }
    finally { setReading(false) }
  }

  async function replace(workspace: Workspace) {
    setRestoring(true)
    setError('')
    setPackStatus('')
    setPackError('')
    try {
      if (!await restore(workspace)) {
        setError('The backup could not be saved. Your current workspace is still open.')
        return
      }
      if (workspace.packRestore?.some(reference => !packRestoreStatus(reference, installed).current)) {
        setPreview(undefined)
        focusChecklist.current = true
      } else close()
    } finally {
      setRestoring(false)
    }
  }

  async function restorePack(pack: PackManifest, button: HTMLButtonElement) {
    packFocus.current = button.closest('li')
    setPending(pack.id)
    setPackStatus('')
    setPackError('')
    try {
      await installPack(pack)
      setInstalled(current => [...(current ?? []).filter(item => item.id !== pack.id), pack])
      setPackStatus(`${pack.title} v${pack.version} is available offline.`)
    } catch (reason) {
      setPackError(reason instanceof Error ? reason.message : 'The pack could not be restored. Try again.')
    } finally {
      setPending('')
    }
  }

  return <Dialog title="Workspace backup" close={() => { if (!restoring) close() }}>
    <div className="dialog-content stack" aria-busy={reading || restoring}>
      <p>The backup file contains your drafts, custom corpora, saved names, history, and a list of lexical pack versions. It stays on this device until you share it.</p>
      <div className="button-row">
        <button className="button secondary" type="button" disabled={busy} onClick={() => void backup()}>
          {downloading ? 'Preparing backup…' : 'Download backup'}
        </button>
        <label className="button secondary file-button">Choose backup file
          <input ref={fileInput} type="file" accept=".json,application/json" disabled={busy} onChange={event => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void browse(file)
          }} />
        </label>
      </div>
      {reading && <p role="status">Reading backup…</p>}
      {preview && <section className="stack" aria-labelledby="backup-preview">
        <h3 id="backup-preview">Restore from <bdi>{preview.filename}</bdi></h3>
        <p>Replace the current workspace with this backup? Use Download backup first if you want to keep a copy of your current work.</p>
        <ul>
          <li>{countLabel(preview.workspace.customCorpora.length, 'custom corpus', 'custom corpora')}</li>
          <li>{countLabel(preview.workspace.corpusCombinations.length, 'corpus combination')}</li>
          <li>{countLabel(preview.workspace.collections.length, 'saved name collection')}</li>
          <li>{countLabel(preview.workspace.history.length, 'history entry', 'history entries')}</li>
        </ul>
        {!!preview.workspace.packRestore?.length && <>
          <h4>Lexical pack versions</h4>
          <p>After restoring the workspace, you can download matching versions from the checklist.</p>
          <BackupPackList references={preview.workspace.packRestore} installed={installed} />
        </>}
        <div className="button-row">
          <button className="button secondary" type="button" disabled={busy} onClick={() => {
            setPreview(undefined); setError(''); fileInput.current?.focus()
          }}>Cancel restore</button>
          <button className="button primary" type="button" disabled={busy} onClick={() => void replace(preview.workspace)}>
            {restoring ? 'Restoring…' : 'Replace workspace'}
          </button>
        </div>
      </section>}
      {!preview && !!restorePacks?.length && <section className="stack" aria-labelledby="backup-pack-checklist">
        <h3 id="backup-pack-checklist" ref={checklistTitle} tabIndex={-1}>Restore lexical packs</h3>
        {!installed && !inventoryError && <p role="status">Checking installed pack versions…</p>}
        {inventoryError && <div className="button-row">
          <p role="status">Installed pack versions could not be read.</p>
          <button type="button" className="button secondary" disabled={busy} onClick={() => void readInventory()}>Check again</button>
        </div>}
        <BackupPackList references={restorePacks} installed={installed} pending={pending} install={restorePack} />
        <p className="sr-only" role="status">{packStatus}</p>
        {packError && <p className="error" role="alert">{packError}</p>}
        <div className="button-row">
          <button type="button" className="button secondary" onClick={close}>Close backup</button>
          <button type="button" className="button quiet" disabled={busy} onClick={() => {
            clearPackRestore(); fileInput.current?.focus()
          }}>Clear pack checklist</button>
        </div>
      </section>}
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  </Dialog>
}
