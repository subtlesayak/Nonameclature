import { findMeanings, generate, generateWordplay, scoreExternal, variants, type NameDnaInput, type Result, type Settings, type WeightedDataset, type WordplayMode } from '../../../packages/core/index.ts'
import { MarkovModelCache } from '../../../packages/core/markov.ts'
import { createSemanticScorer } from '../../../packages/core/semantic.ts'
import type { Batch } from './batches.ts'
import { loadInstalledIndex } from './lexicalPacks.ts'

export type WorkerTask = { settings: Settings; datasets: WeightedDataset[]; semanticRanking?: boolean } & (
  { type: 'generate'; familyNames?: string; nameDna?: NameDnaInput } | { type: 'mutate'; name: string } | { type: 'external'; names: string[] } | { type: 'wordplay'; mode: WordplayMode }
)
export type WorkerRequest = WorkerTask & { id: number }
export type WorkerResponse = { id: number } & (
  { type: 'preview'; results: Result[] }
  | { type: 'complete'; results: Result[]; lexicalPacks: Batch['lexicalPacks']; semanticModel?: Batch['semanticModel'] }
  | { type: 'error'; error: string }
)

const modelCache = new MarkovModelCache()
let installed: Awaited<ReturnType<typeof loadInstalledIndex>> | undefined

self.addEventListener('message', async (event: MessageEvent<WorkerRequest>) => {
  const task = event.data
  try {
    const { settings, datasets, id } = task
    const rankingSettings = task.type === 'wordplay' ? { ...settings, method: 'wordplay' as const } : settings
    const useSemantic = !!task.semanticRanking && task.type !== 'mutate'
      && rankingSettings.vocabularyLanguage === 'en' && rankingSettings.method !== 'family'
      && rankingSettings.semanticInfluence !== 0
    try { installed = await loadInstalledIndex(installed, useSemantic) } catch { installed = undefined }
    const lexical = installed?.index
    const model = installed?.semantic
    const semantic = useSemantic && model ? createSemanticScorer(model.model, rankingSettings) : undefined
    const results = task.type === 'mutate' ? variants(task.name, settings, datasets, lexical)
      : task.type === 'external' ? scoreExternal(task.names, settings, datasets, lexical, semantic)
      : task.type === 'wordplay' ? generateWordplay(settings, datasets, task.mode, { lexical, semantic })
        : generate(settings, datasets, undefined, {
          lexical, semantic, modelCache, familyNames: task.familyNames, nameDna: task.nameDna,
          onProgress: results => self.postMessage({ id, type: 'preview', results } satisfies WorkerResponse),
        })
    const semanticModel = model && results.some(item => item.semanticSimilarity !== undefined)
      ? { id: model.id, version: model.version } : undefined
    const annotated = results.map(item => {
      if (item.meanings?.length) return item
      const vocabularyEvidence = [item.evidence, ...(item.contributingEvidence ?? [])]
      const meanings = findMeanings(item.name, lexical).filter(meaning =>
        !(meaning.language === 'en' && item.wordplay?.readings?.some(reading => reading.source === meaning.source))
        && !vocabularyEvidence.some(match => match?.source === meaning.source && match.form?.language === meaning.language
          && match.form.form === meaning.form && match.form.gloss === meaning.gloss))
      return meanings.length ? { ...item, meanings } : item
    })
    self.postMessage({ id, type: 'complete', results: annotated, lexicalPacks: installed?.versions ?? [], semanticModel } satisfies WorkerResponse)
  } catch (error) {
    self.postMessage({ id: task.id, type: 'error', error: error instanceof Error ? error.message : 'Generation failed. Try a simpler configuration.' } satisfies WorkerResponse)
  }
})
