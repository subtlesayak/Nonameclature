import type { Dataset, Settings } from '../../../packages/core/index.ts'
import { datasets, presetCategories, studioDatasets, themedPresets, type PresetCategory } from '../../../packages/datasets/index.ts'

export type CorpusDraft = { name: string; words: string }
export type CorpusCombination = { id: string; name: string; mix: Settings['mix']; weights: Record<string, number> }

export const corpusMixLabels = { weighted: 'Weighted', append: 'Append words', join: 'Join by position' } as const
export const builtInCorpusIds = datasets.map(dataset => dataset.id)
const builtInCorpora = new Set(builtInCorpusIds)

export const presetCatalog = [
  ...studioDatasets.map(dataset => ({ category: 'studio' as const, dataset })),
  ...themedPresets,
]

export function presetSearchText(value: string) {
  return value.trim().toLowerCase().normalize('NFD').replace(/(?<=\p{Script=Latin})\p{M}+/gu, '')
}

export function matchesPreset({ category, dataset }: { category: PresetCategory; dataset: Dataset }, query: string) {
  if (!query) return true
  const labels = presetSearchText(dataset.name + ' ' + presetCategories[category])
  return query.split(/\s+/u).every(term => labels.includes(term))
    || dataset.words.some(word => presetSearchText(word.replaceAll('_', ' ')) === query)
}

export function isCustomCorpusId(id: string) {
  return id === 'custom' || /^custom:[\da-f-]{36}$/u.test(id)
}

export function localCorpora(active: readonly Dataset[]) {
  return active.filter(dataset => !builtInCorpora.has(dataset.id))
}

export function corpusDraftFor({ customCorpora, corpusDrafts }: {
  customCorpora: readonly Dataset[]; corpusDrafts: Record<string, CorpusDraft>
}, id: string): CorpusDraft {
  const corpus = customCorpora.find(item => item.id === id)
  return corpusDrafts[id] ?? { name: corpus?.name ?? '', words: corpus?.words.join('\n') ?? '' }
}
