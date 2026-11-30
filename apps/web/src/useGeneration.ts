import { useEffect, useRef, useState } from 'react'
import { sanitizeSettings, type Result } from '../../../packages/core/index.ts'
import type { WorkerRequest, WorkerResponse } from './generation.worker.ts'

export function useGeneration() {
  const active = useRef<{ worker: Worker; timer: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [results, setResults] = useState<Result[]>([])
  const [runCount, setRunCount] = useState(0)

  function stop() {
    if (!active.current) return
    active.current.worker.terminate()
    window.clearTimeout(active.current.timer)
    active.current = null
  }

  useEffect(() => stop, [])

  function run(request: WorkerRequest) {
    stop()
    setError('')
    setBusy(true)
    try {
      const worker = new Worker(new URL('./generation.worker.ts', import.meta.url), { type: 'module' })
      const done = (message: WorkerResponse) => {
        if (active.current?.worker !== worker) return
        stop()
        setBusy(false)
        if (message.ok) { setResults(message.results); setRunCount(count => count + 1) }
        else setError(message.error)
      }
      const settings = sanitizeSettings(request.settings)
      const timer = window.setTimeout(() => done({
        ok: false, error: 'Generation reached the time limit. Raise the processing limit or simplify the filters.',
      }), settings.timeLimit * 1000)
      active.current = { worker, timer }
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => done(event.data)
      worker.onerror = event => {
        event.preventDefault()
        done({ ok: false, error: 'Unable to start the generator. Reload the page and try again.' })
      }
      worker.postMessage({ ...request, settings })
    } catch {
      stop()
      setBusy(false)
      setError('Unable to start the generator. Try a browser that supports Web Workers.')
    }
  }

  function cancel() {
    stop()
    setBusy(false)
  }
  return { busy, error, results, runCount, run, cancel }
}
