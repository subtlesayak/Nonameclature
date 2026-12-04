import { useEffect, useRef, useState } from 'react'
import { sanitizeSettings, type Result, type Settings } from '../../../packages/core/index.ts'
import { generationDraftKey, type Batch, type ResultView } from './batches.ts'
import { localCorpora } from './corpus-library.ts'
import type { WorkerRequest, WorkerResponse, WorkerTask } from './generation.worker.ts'
import type { StudioResult } from './name-genealogy.ts'

// Keep private draft inputs outside the batch used by history, exports, and share links.
type LiveBatch = { batch: Batch; draftKey: string; kind: WorkerTask['type']; presetRun: boolean }

export function useGeneration() {
  const instance = useRef<Worker | null>(null)
  const sequence = useRef(0)
  const active = useRef<{ id: number; timer: number } | null>(null)
  const [running, setRunning] = useState<{ view: ResultView; automatic: boolean }>()
  const [requestView, setRequestView] = useState<ResultView>('studio')
  const [error, setError] = useState('')
  const [batches, setBatches] = useState<Partial<Record<ResultView, LiveBatch>>>({})
  const [variation, setVariation] = useState<{ batch: Batch; view: ResultView }>()
  const [preview, setPreview] = useState<StudioResult[]>()

  function clearRequest() {
    if (active.current) window.clearTimeout(active.current.timer)
    active.current = null
  }

  function stop() {
    clearRequest()
    instance.current?.terminate()
    instance.current = null
  }

  useEffect(() => stop, [])

  function run(task: WorkerTask, { automatic = false, onComplete, draftSettings = task.settings, presetRun = false,
    view = task.type === 'wordplay' ? 'wordplay' : 'studio' }:
    { automatic?: boolean; onComplete?: (batch: Batch) => void; draftSettings?: Settings; presetRun?: boolean; view?: ResultView } = {}) {
    if (active.current) stop()
    setPreview(undefined)
    setError('')
    setRunning({ view, automatic })
    setRequestView(view)
    try {
      const worker = instance.current ??= new Worker(new URL('./generation.worker.ts', import.meta.url), { type: 'module' })
      const id = ++sequence.current
      const settings = sanitizeSettings(task.type === 'wordplay' ? { ...task.settings, method: 'wordplay' } : task.settings)
      const trainingLists = task.datasets.map(({ dataset }) => dataset.name)
      const addTrainingLists = (item: Result): StudioResult => presetRun || item.method === 'markov' ? { ...item, trainingLists } : item
      const receive = (message: WorkerResponse, stopWorker = false) => {
        if (active.current?.id !== message.id || instance.current !== worker) return
        if (message.type === 'preview') {
          setPreview(message.results.map(addTrainingLists))
          return
        }
        if (stopWorker) stop()
        else clearRequest()
        setRunning(undefined)
        setPreview(undefined)
        if (message.type === 'error') {
          setError(message.error)
          return
        }
        const completed: Batch = {
          settings,
          weights: Object.fromEntries(task.datasets.map(({ dataset, weight }) => [dataset.id, weight])),
          customCorpora: localCorpora(task.datasets.map(({ dataset }) => dataset)),
          results: message.results.map(item => ({ ...addTrainingLists(item), originId: crypto.randomUUID() })),
          lexicalPacks: message.lexicalPacks,
          semanticModel: message.semanticModel,
          variationOf: task.type === 'mutate' ? task.name : undefined,
          wordplayMode: task.type === 'wordplay' ? task.mode : undefined,
        }
        if (completed.variationOf) setVariation({ batch: completed, view })
        else {
          const draftKey = generationDraftKey({
            settings: draftSettings,
            semanticRanking: task.semanticRanking,
            wordplayMode: completed.wordplayMode,
            familyNames: task.type === 'generate' ? task.familyNames : undefined,
            nameDna: task.type === 'generate' ? task.nameDna : undefined,
          })
          setBatches(previous => ({ ...previous, [view]: { batch: completed, draftKey, kind: task.type, presetRun } }))
          setVariation(previous => previous?.view === view ? undefined : previous)
        }
        onComplete?.(completed)
      }
      const timer = window.setTimeout(() => receive({
        id, type: 'error', error: 'Generation reached the time limit. Raise the processing limit or simplify the filters.',
      }, true), settings.timeLimit * 1000)
      active.current = { id, timer }
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => receive(event.data)
      worker.onerror = event => {
        event.preventDefault()
        receive({ id, type: 'error', error: 'Unable to start the generator. Reload the page and try again.' }, true)
      }
      worker.postMessage({ ...task, settings, id } satisfies WorkerRequest)
    } catch {
      stop()
      setRunning(undefined)
      setError('Unable to start the generator. Try a browser that supports Web Workers.')
    }
  }

  function cancel() {
    if (active.current) stop()
    setRunning(undefined)
    setPreview(undefined)
  }
  function dismissVariation() { setVariation(undefined); setError('') }
  function reset() { cancel(); dismissVariation(); setBatches({}) }
  return { busy: !!running, runningView: running?.view, automatic: running?.automatic, requestView, error, batches, variation, preview, run, cancel, dismissVariation, reset }
}
