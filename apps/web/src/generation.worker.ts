import { generate, scoreExternal, variants, type Result, type Settings, type WeightedDataset } from '../../../packages/core/index.ts'

export type WorkerRequest = { settings: Settings; datasets: WeightedDataset[] } & (
  { type: 'generate' } | { type: 'mutate'; name: string } | { type: 'external'; names: string[] }
)
export type WorkerResponse = { ok: true; results: Result[] } | { ok: false; error: string }

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  try {
    const { settings, datasets } = event.data
    const results = event.data.type === 'mutate' ? variants(event.data.name, settings, datasets)
      : event.data.type === 'external' ? scoreExternal(event.data.names, settings, datasets)
        : generate(settings, datasets)
    self.postMessage({ ok: true, results } satisfies WorkerResponse)
  } catch (error) {
    self.postMessage({ ok: false, error: error instanceof Error ? error.message : 'Generation failed. Try a simpler configuration.' } satisfies WorkerResponse)
  }
})
