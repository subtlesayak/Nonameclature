import type { PackManifest } from '../../../../packages/lexical/types.ts'
import type { PackReference } from '../batches.ts'
import { packRestoreStatus } from '../pack-restoration.ts'

export function BackupPackList({ references, installed, pending, install }: {
  references: readonly PackReference[]
  installed?: readonly PackManifest[]
  pending?: string
  install?: (pack: PackManifest, button: HTMLButtonElement) => void
}) {
  return <ul className="backup-packs" role="list">
    {references.map(reference => {
      const { local, download, title, current } = packRestoreStatus(reference, installed)
      const action = local ? `Replace with v${reference.version}` : `Download v${reference.version}`
      return <li key={reference.id}>
        <div>
          <strong tabIndex={-1}>{title} <span>v{reference.version}</span></strong>
          {current ? <p>Matching version installed.</p>
            : <>
              {local && <p>{local.version === reference.version ? 'The installed copy has a different checksum.' : `This device has v${local.version}.`}</p>}
              <p>{download ? 'Matching download available.' : 'Matching download unavailable in this build.'}</p>
            </>}
        </div>
        {!current && download && install && <button type="button" className="button secondary"
          aria-label={`${action} of ${title}`} disabled={installed === undefined || !!pending}
          onClick={event => install(download, event.currentTarget)}>
          {pending === reference.id ? 'Downloading…' : action}
        </button>}
      </li>
    })}
  </ul>
}
