import { packCatalog } from '../../../packages/lexical/catalog.ts'
import { semanticModels } from '../../../packages/lexical/semantic-models.ts'
import type { PackManifest } from '../../../packages/lexical/types.ts'
import type { PackReference } from './batches.ts'

export const downloadablePacks = [...packCatalog, ...semanticModels]

export function matchesPack(reference: PackReference, pack: PackManifest | undefined) {
  return pack?.id === reference.id && pack.version === reference.version
    && (!reference.sha256 || pack.sha256 === reference.sha256)
}

export function packRestoreStatus(reference: PackReference, installed: readonly PackManifest[] | undefined) {
  const local = installed?.find(pack => pack.id === reference.id)
  const download = downloadablePacks.find(pack => matchesPack(reference, pack))
  const title = download?.title ?? local?.title ?? downloadablePacks.find(pack => pack.id === reference.id)?.title ?? reference.id
  return { local, download, title, current: matchesPack(reference, local) }
}

export function uniquePackReferences(references: readonly PackReference[]) {
  const result = new Map<string, PackReference>()
  for (const { id, version, sha256 } of references) {
    if (!result.has(id)) result.set(id, { id, version, sha256 })
  }
  return [...result.values()]
}
