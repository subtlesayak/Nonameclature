import { nameDnaAdherence, sanitizeSettings, type Dataset, type NameDnaInput, type Result, type Settings, type WeightedDataset, type WordplayMode } from '../../../packages/core/index.ts'

export type ResultView = 'studio' | 'wordplay' | 'shared'
export type PackVersion = { id: string; version: string }

export type Batch = {
  settings: Settings
  weights: Record<string, number>
  custom?: Dataset
  results: Result[]
  lexicalPacks: PackVersion[]
  semanticModel?: PackVersion
  variationOf?: string
  wordplayMode?: WordplayMode
}

export type HistoryEntry = Omit<Batch, 'custom' | 'variationOf'> & {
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
  if (active.length !== Object.keys(batch.weights).length || active.some(({ dataset, weight }) => batch.weights[dataset.id] !== weight)) return true
  const custom = active.find(({ dataset }) => dataset.id === 'custom')?.dataset
  if (!batch.custom || !custom || batch.custom.words === custom.words) return false
  return batch.custom.words.length !== custom.words.length || batch.custom.words.some((word, index) => word !== custom.words[index])
}

export function nextSeed(seed: string) {
  const previous = /^(.*)~([1-9]\d{0,8})$/su.exec(seed)
  const root = previous?.[1] ?? seed
  const suffix = '~' + (Number(previous?.[2] ?? 0) + 1)
  return root.slice(0, 120 - suffix.length).replace(/[\uD800-\uDBFF]$/u, '') + suffix
}
