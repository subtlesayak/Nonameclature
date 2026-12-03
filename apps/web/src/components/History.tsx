import { useState } from 'react'
import type { HistoryEntry } from '../batches.ts'
import { Dialog } from './Dialog.tsx'

export function History({ entries, close, open, clear }: {
  entries: HistoryEntry[]; close: () => void; open: (entry: HistoryEntry) => void; clear: () => void
}) {
  const [confirmClear, setConfirmClear] = useState(false)
  return <Dialog title="Generation history" close={close}><div className="dialog-content history-content">
    {entries.length ? <>
      <p>Up to 20 batches are stored on this device.</p>
      <ol className="history-list" role="list">
        {entries.map(entry => <li key={entry.id}>
          <button type="button" className="button secondary" onClick={() => open(entry)}>
            <span>{entry.variationOf ? <>Variations of <bdi>{entry.variationOf}</bdi> · </>
              : entry.wordplayMode ? 'Wordplay Lab · ' : entry.settings.method === 'family' ? 'Family tree · ' : ''}
              {entry.settings.mode} · {entry.results.length} {entry.results.length === 1 ? 'name' : 'names'}</span>
            <span>Seed <bdi>{entry.settings.seed || '(empty)'}</bdi></span>
            <time dateTime={new Date(entry.createdAt).toISOString()}>{new Date(entry.createdAt).toLocaleString()}</time>
          </button>
        </li>)}
      </ol>
      {confirmClear ? <>
        <p>Delete all batches and their unsaved genealogy branches? Saved names and their ancestors will stay in your workspace.</p>
        <div className="button-row">
          <button type="button" className="button secondary" onClick={() => setConfirmClear(false)}>Keep history</button>
          <button type="button" className="button secondary" onClick={() => { clear(); close() }}>Delete history</button>
        </div>
      </> : <button type="button" className="button quiet" onClick={() => setConfirmClear(true)}>Clear history</button>}
    </> : <p>Completed runs will appear here after you choose Generate names.</p>}
  </div></Dialog>
}
