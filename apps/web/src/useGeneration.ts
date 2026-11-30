import { useEffect, useRef, useState } from 'react'
import { sanitizeSettings, type Result } from '../../../packages/core/index.ts'
import type { WorkerRequest, WorkerResponse, WorkerTask } from './generation.worker.ts'

export function useGeneration() {
  const instance = useRef<Worker | null>(null)
  const sequence = useRef(0)
  const active = useRef<{ id: number; timer: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [results, setResults] = useState<Result[]>([])
  const [runCount, setRunCount] = useState(0)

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

  function run(task: WorkerTask) {
    if (active.current) stop()
    setError('')
    setBusy(true)
    try {
      const worker = instance.current ??= new Worker(new URL('./generation.worker.ts', import.meta.url), { type: 'module' })
      const id = ++sequence.current
      const done = (message: WorkerResponse, stopWorker = false) => {
        if (active.current?.id !== message.id || instance.current !== worker) return
        if (stopWorker) stop()
        else clearRequest()
        setBusy(false)
        if (message.ok) { setResults(message.results); setRunCount(count => count + 1) }
        else setError(message.error)
      }
      const settings = sanitizeSettings(task.settings)
      const timer = window.setTimeout(() => done({
        id, ok: false, error: 'Generation reached the time limit. Raise the processing limit or simplify the filters.',
      }, true), settings.timeLimit * 1000)
      active.current = { id, timer }
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => done(event.data)
      worker.onerror = event => {
        event.preventDefault()
        done({ id, ok: false, error: 'Unable to start the generator. Reload the page and try again.' }, true)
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
  }
  return { busy, error, results, runCount, run, cancel }
}
