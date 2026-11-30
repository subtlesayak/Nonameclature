import type { Dataset, Result, Settings, WordplayMode } from '../../../packages/core/index.ts'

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

export function nextSeed(seed: string) {
  const previous = /^(.*)~([1-9]\d{0,8})$/su.exec(seed)
  const root = previous?.[1] ?? seed
  const suffix = '~' + (Number(previous?.[2] ?? 0) + 1)
  return root.slice(0, 120 - suffix.length).replace(/[\uD800-\uDBFF]$/u, '') + suffix
}
