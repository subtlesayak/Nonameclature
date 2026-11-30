import { useEffect, useRef, useState } from 'react'
import { sanitizeSettings, type Dataset, type Result } from '../../../packages/core/index.ts'
import type { Batch } from './batches.ts'
import type { WorkerRequest, WorkerResponse, WorkerTask } from './generation.worker.ts'

export function useGeneration() {
  const instance = useRef<Worker | null>(null)
  const sequence = useRef(0)
  const active = useRef<{ id: number; timer: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [batch, setBatch] = useState<Batch>()
  const [variation, setVariation] = useState<Batch>()
  const [preview, setPreview] = useState<Result[]>()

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

  function run(task: WorkerTask, { onComplete, custom }: { onComplete?: (batch: Batch) => void; custom?: Dataset } = {}) {
    if (active.current) stop()
    setPreview(undefined)
    setError('')
    setBusy(true)
    try {
      const worker = instance.current ??= new Worker(new URL('./generation.worker.ts', import.meta.url), { type: 'module' })
      const id = ++sequence.current
      const settings = sanitizeSettings(task.settings)
      const receive = (message: WorkerResponse, stopWorker = false) => {
        if (active.current?.id !== message.id || instance.current !== worker) return
        if (message.type === 'preview') {
          setPreview(message.results)
          return
        }
        if (stopWorker) stop()
        else clearRequest()
        setBusy(false)
        setPreview(undefined)
        if (message.type === 'error') {
          setError(message.error)
          return
        }
        const completed: Batch = {
          settings,
          weights: Object.fromEntries(task.datasets.map(({ dataset, weight }) => [dataset.id, weight])),
          custom,
          results: message.results,
          lexicalPacks: message.lexicalPacks,
          variationOf: task.type === 'mutate' ? task.name : undefined,
        }
        if (completed.variationOf) setVariation(completed)
        else {
          setBatch(completed)
          setVariation(undefined)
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
      setBusy(false)
      setError('Unable to start the generator. Try a browser that supports Web Workers.')
    }
  }

  function cancel() {
    if (active.current) stop()
    setBusy(false)
    setPreview(undefined)
  }
  function dismissVariation() { setVariation(undefined); setError('') }
  return { busy, error, batch, variation, preview, run, cancel, dismissVariation }
}
