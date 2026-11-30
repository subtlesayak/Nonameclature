import { generate, generateWordplay, scoreExternal, variants, type Result, type Settings, type WeightedDataset, type WordplayMode } from '../../../packages/core/index.ts'
import { MarkovModelCache } from '../../../packages/core/markov.ts'
import type { Batch } from './batches.ts'
import { loadInstalledIndex } from './lexicalPacks.ts'

export type WorkerTask = { settings: Settings; datasets: WeightedDataset[] } & (
  { type: 'generate'; familyNames?: string } | { type: 'mutate'; name: string } | { type: 'external'; names: string[] } | { type: 'wordplay'; mode: WordplayMode }
)
export type WorkerRequest = WorkerTask & { id: number }
export type WorkerResponse = { id: number } & (
  { type: 'preview'; results: Result[] }
  | { type: 'complete'; results: Result[]; lexicalPacks: Batch['lexicalPacks'] }
  | { type: 'error'; error: string }
)

const modelCache = new MarkovModelCache()
let installed: Awaited<ReturnType<typeof loadInstalledIndex>> | undefined

self.addEventListener('message', async (event: MessageEvent<WorkerRequest>) => {
  const task = event.data
  try {
    try { installed = await loadInstalledIndex(installed) } catch { installed = undefined }
    const { settings, datasets, id } = task
    const lexical = installed?.index
    const results = task.type === 'mutate' ? variants(task.name, settings, datasets, lexical)
      : task.type === 'external' ? scoreExternal(task.names, settings, datasets, lexical)
      : task.type === 'wordplay' ? generateWordplay(settings, datasets, task.mode, { lexical })
        : generate(settings, datasets, undefined, {
          lexical, modelCache, familyNames: task.familyNames,
          onProgress: results => self.postMessage({ id, type: 'preview', results } satisfies WorkerResponse),
        })
    self.postMessage({ id, type: 'complete', results, lexicalPacks: installed?.versions ?? [] } satisfies WorkerResponse)
  } catch (error) {
    self.postMessage({ id: task.id, type: 'error', error: error instanceof Error ? error.message : 'Generation failed. Try a simpler configuration.' } satisfies WorkerResponse)
  }
})
