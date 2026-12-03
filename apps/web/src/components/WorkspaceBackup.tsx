import { useState } from 'react'
import { downloadText } from '../sharing.ts'
import { currentWorkspace, type Workspace } from '../store.ts'
import { createWorkspaceBackup, parseWorkspaceBackup } from '../workspace-backup.ts'
import { Dialog } from './Dialog.tsx'

const countLabel = (count: number, singular: string, plural = singular + 's') => `${count} ${count === 1 ? singular : plural}`

export function WorkspaceBackup({ close, restore }: { close: () => void; restore: (workspace: Workspace) => Promise<boolean> }) {
  const [preview, setPreview] = useState<{ filename: string; workspace: Workspace }>()
  const [reading, setReading] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [error, setError] = useState('')

  async function browse(file: File) {
    setPreview(undefined)
    setError('')
    setReading(true)
    try { setPreview({ filename: file.name, workspace: parseWorkspaceBackup(await file.text()) }) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to read the backup file.') }
    finally { setReading(false) }
  }

  return <Dialog title="Workspace backup" close={() => { if (!restoring) close() }}>
    <div className="dialog-content stack" aria-busy={reading || restoring}>
      <p>The backup file contains your drafts, custom corpora, combinations, saved names, and history. It stays on this device until you share it.</p>
      <div className="button-row">
        <button className="button secondary" type="button" disabled={restoring} onClick={() => {
          downloadText('nonameclature-workspace.json', createWorkspaceBackup(currentWorkspace()), 'application/json')
        }}>Download backup</button>
        <label className="button secondary file-button">Choose backup file
          <input type="file" accept=".json,application/json" disabled={reading || restoring} onChange={event => {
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
        <div className="button-row">
          <button className="button secondary" type="button" disabled={restoring} onClick={() => { setPreview(undefined); setError('') }}>Cancel restore</button>
          <button className="button primary" type="button" disabled={restoring} onClick={async () => {
            setRestoring(true)
            setError('')
            if (!await restore(preview.workspace)) {
              setRestoring(false)
              setError('The backup could not be saved. Your current workspace is still open.')
            }
          }}>{restoring ? 'Restoring…' : 'Replace workspace'}</button>
        </div>
      </section>}
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  </Dialog>
}
