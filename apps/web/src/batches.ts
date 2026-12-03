import { nameDnaAdherence, sanitizeSettings, type Dataset, type NameDnaInput, type Settings, type WeightedDataset, type WordplayMode } from '../../../packages/core/index.ts'
import type { StudioResult } from './name-genealogy.ts'

export type ResultView = 'studio' | 'wordplay' | 'shared'
export type PackVersion = { id: string; version: string }
export type PackReference = PackVersion & { sha256?: string }

export type Batch = {
  settings: Settings
  weights: Record<string, number>
  customCorpora: Dataset[]
  results: StudioResult[]
  lexicalPacks: PackVersion[]
  semanticModel?: PackVersion
  variationOf?: string
  wordplayMode?: WordplayMode
}

export type HistoryEntry = Omit<Batch, 'customCorpora'> & {
  id: string
  createdAt: number
  usedCustom: boolean
}

export function generationDraftKey({ settings, semanticRanking, wordplayMode, familyNames, nameDna }: {
  settings: Settings; semanticRanking?: boolean; wordplayMode?: WordplayMode; familyNames?: string; nameDna?: NameDnaInput
}) {
  const clean = sanitizeSettings(wordplayMode ? { ...settings, method: 'wordplay' } : settings)
  return JSON.stringify({
    settings: clean,
    semanticRanking: !!semanticRanking,
    wordplayMode,
    familyNames: clean.method === 'family' ? familyNames ?? '' : undefined,
    nameDna: clean.method === 'dna'
      ? [nameDna?.examples ?? '', nameDna?.favorites ?? [], nameDna?.avoid ?? '', nameDnaAdherence(nameDna?.adherence)] : undefined,
  })
}

export function corpusSelectionChanged(batch: Batch, active: readonly WeightedDataset[]) {
  const ids = Object.keys(batch.weights)
  if (active.length !== ids.length || active.some(({ dataset, weight }, index) => ids[index] !== dataset.id || batch.weights[dataset.id] !== weight)) return true
  const selected = new Map(active.map(({ dataset }) => [dataset.id, dataset]))
  return batch.customCorpora.some(original => {
    const current = selected.get(original.id)!
    return original.name !== current.name || original.source !== current.source
      || (original.words !== current.words && (original.words.length !== current.words.length
        || original.words.some((word, index) => word !== current.words[index])))
  })
}

export function nextSeed(seed: string) {
  const previous = /^(.*)~([1-9]\d{0,8})$/su.exec(seed)
  const root = previous?.[1] ?? seed
  const suffix = '~' + (Number(previous?.[2] ?? 0) + 1)
  return root.slice(0, 120 - suffix.length).replace(/[\uD800-\uDBFF]$/u, '') + suffix
}
