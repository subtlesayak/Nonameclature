import type { Dataset, Settings } from '../../../packages/core/index.ts'
import { datasets } from '../../../packages/datasets/index.ts'

export type CorpusDraft = { name: string; words: string }
export type CorpusCombination = { id: string; name: string; mix: Settings['mix']; weights: Record<string, number> }

export const corpusMixLabels = { weighted: 'Weighted', append: 'Append words', join: 'Join by position' } as const
export const builtInCorpusIds = datasets.map(dataset => dataset.id)
const builtInCorpora = new Set(builtInCorpusIds)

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
