import { useRef, useState } from 'react'
import { Copy, Sparkles } from 'lucide-react'
import type { Settings } from '../../../../packages/core/index.ts'
import { providers, suggestNames, type Provider } from '../../../../packages/integrations/ai.ts'
import { exportNames, makeNamesShareUrl, makeShareUrl } from '../sharing.ts'
import { Dialog } from './Dialog.tsx'

export function ShareDialog({ close, settings, weights, copy, names }: {
  close: () => void; settings: Settings; weights: Record<string, number>; copy: (text: string) => Promise<boolean>; names?: string[]
}) {
  const [includeBrief, setIncludeBrief] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const url = names ? makeNamesShareUrl(names) : makeShareUrl(settings, weights, includeBrief)
  return <Dialog title={names ? 'Share results' : 'Share configuration'} close={close}>
    <div className="dialog-content stack">
      {names ? <p>The link contains the names in this batch. Your settings, brief, and corpora stay on this device.</p> : <>
        <p>The link includes the seed, controls, and built-in corpus weights from this batch. Custom corpora stay on this device. Use Share results to send the exact names.</p>
        <label className="check"><input type="checkbox" checked={includeBrief} onChange={event => setIncludeBrief(event.target.checked)} /> Include the brief and inspiration words</label>
      </>}
      {url ? <>
        <label>Share link<input ref={input} readOnly dir="ltr" value={url} onFocus={event => event.target.select()} /></label>
        <button type="button" className="button primary align-start" onClick={async () => {
          const copied = await copy(url)
          setCopyStatus(copied ? 'Copied to clipboard.' : 'Copy the selected link to share it.')
          if (!copied) input.current?.focus()
        }}><Copy size={16} aria-hidden="true" /> Copy link</button>
      </> : names && <>
        <p>This batch exceeds the size limit for a link. Download the names to share them as a file.</p>
        <button type="button" className="button primary align-start" onClick={() => exportNames(names)}>Download TXT</button>
      </>}
      <div className="copy-status" role="status">{copyStatus}</div>
    </div>
  </Dialog>
}

export function CollectionDialog({ close, create }: { close: () => void; create: (name: string) => void }) {
  const [value, setValue] = useState('')
  return <Dialog title="New collection" close={close}>
    <form className="dialog-content stack" onSubmit={event => { event.preventDefault(); if (value.trim()) create(value.trim()) }}>
      <label>Collection name<input value={value} onChange={event => setValue(event.target.value)} maxLength={72} required /></label>
      <button className="button primary align-start" type="submit">Create collection</button>
    </form>
  </Dialog>
}

export function AIDialog({ close, settings, done }: { close: () => void; settings: Settings; done: (names: string[]) => void }) {
  const [provider, setProvider] = useState<Provider>('openai')
  const [endpoint, setEndpoint] = useState(providers.openai.endpoint)
  const [model, setModel] = useState(providers.openai.model)
  const [key, setKey] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  function dismiss() { request.current?.abort(); close() }
  return <Dialog title="AI-assisted suggestions" close={dismiss}>
    <form className="dialog-content stack" onSubmit={async event => {
      event.preventDefault()
      if (loading) return
      setLoading(true)
      setError('')
      const controller = new AbortController()
      request.current = controller
      try {
        const names = await suggestNames({ provider, endpoint, model, key }, settings, AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]))
        if (!controller.signal.aborted) {
          if (names.length) done(names)
          else setError('No names were returned. Try a different brief or model.')
        }
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof TypeError ? 'The endpoint could not be reached. Check its URL and browser access settings.'
          : error instanceof Error ? error.message : 'Unable to reach the provider. Try again.')
      } finally { if (!controller.signal.aborted) setLoading(false) }
    }}>
      <p>Send the current brief and inspiration words to a provider you choose. The key stays in this dialog.</p>
      <label>Provider<select value={provider} disabled={loading} onChange={event => {
        const value = event.target.value as Provider
        setProvider(value); setEndpoint(providers[value].endpoint); setModel(providers[value].model); setKey('')
      }}>{Object.entries(providers).map(([value, info]) => <option key={value} value={value}>{info.label}</option>)}</select></label>
      <label>Endpoint<input type="url" required disabled={loading} value={endpoint} onChange={event => setEndpoint(event.target.value)} /></label>
      <label>Model<input required disabled={loading} autoComplete="off" value={model} onChange={event => setModel(event.target.value)} /></label>
      <label>API key (if required)<input type="password" disabled={loading} autoComplete="off" value={key} onChange={event => setKey(event.target.value)} /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit" className="button primary align-start" disabled={loading}><Sparkles size={17} aria-hidden="true" />{loading ? 'Requesting names…' : 'Request AI suggestions'}</button>
    </form>
  </Dialog>
}
