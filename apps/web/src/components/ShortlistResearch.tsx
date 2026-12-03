import { useEffect, useId, useRef, useState } from 'react'
import { researchLinks, type ResearchLink } from '../../../../packages/integrations/research.ts'
import { shortlistSourceIds, shortlistSources, type ResearchEvidence, type ShortlistSource } from '../shortlist-research.ts'

type NameEvidence = Partial<Record<ShortlistSource, ResearchEvidence[]>>

function ResearchLinks({ links }: { links: ResearchLink[] }) {
  return <ul className="shortlist-links" role="list">
    {links.map(link => <li key={link.url}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a></li>)}
  </ul>
}

function NameResearch({ name, sources, evidence }: { name: string; sources: ShortlistSource[]; evidence?: NameEvidence }) {
  const id = useId()
  return <article className="shortlist-name" aria-labelledby={id}>
    <h3 id={id}><bdi>{name}</bdi></h3>
    {sources.length > 0 && <ul className="shortlist-source-list" role="list">{sources.map(source => {
      const entry = shortlistSources[source]
      const query = entry.query(name)
      return <li key={source}>
        <h4>{entry.label}</h4>
        {query ? <p>Query <code><bdi>{query}</bdi></code></p> : <p>This spelling has no supported query.</p>}
        {evidence?.[source]?.map(result => <div className="shortlist-evidence" key={result.provider}>
          {source === 'social' && <p className="shortlist-provider">{result.provider}</p>}
          <p><strong>{result.status}</strong></p>
          <p>{result.detail}</p>
          {!!result.links.length && <ResearchLinks links={result.links} />}
        </div>)}
      </li>
    })}</ul>}
  </article>
}

export function ShortlistResearch({ names, online }: { names: string[]; online: boolean }) {
  const [selected, setSelected] = useState<ShortlistSource[]>([])
  const [evidence, setEvidence] = useState(new Map<string, NameEvidence>())
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState('')
  const active = useRef<AbortController | null>(null)
  const startButton = useRef<HTMLButtonElement>(null)
  const stopButton = useRef<HTMLButtonElement>(null)
  const sources = shortlistSourceIds.filter(id => selected.includes(id))
  const hasQuery = names.some(name => sources.some(id => !!shortlistSources[id].query(name)))
  const trademarks = researchLinks(names[0]).trademark.links.slice(0, 3)

  useEffect(() => () => active.current?.abort(), [])
  useEffect(() => {
    if (running) stopButton.current?.focus()
    else if (document.activeElement === document.body || document.activeElement === startButton.current?.closest('dialog')) {
      if (status) startButton.current?.focus()
    }
  }, [running])

  async function run() {
    if (active.current || !online || !hasQuery) return
    const controller = new AbortController()
    active.current = controller
    setEvidence(new Map())
    setRunning(true)
    setStatus('Checking public records…')
    const requests = new Map<string, Promise<ResearchEvidence[]>>()

    for (const name of names) {
      if (controller.signal.aborted) break
      await Promise.all(sources.map(async id => {
        const source = shortlistSources[id]
        const query = source.query(name)
        if (!query) return
        const key = JSON.stringify([id, query])
        let request = requests.get(key)
        if (!request) {
          request = source.check(name, controller.signal).catch(() => [{
            provider: source.label, status: 'Unknown', detail: 'The source did not return a verifiable response.', links: [],
          }])
          requests.set(key, request)
        }
        const records = await request
        if (active.current !== controller || controller.signal.aborted) return
        setEvidence(previous => new Map(previous).set(name, { ...previous.get(name), [id]: records }))
      }))
    }
    if (active.current !== controller || controller.signal.aborted) return
    active.current = null
    setRunning(false)
    setStatus('Public record checks finished.')
  }

  function stop() {
    active.current?.abort()
    active.current = null
    setRunning(false)
    setStatus('Public record checks stopped.')
  }

  return <div className="dialog-content stack shortlist-research">
    <form className="stack" onSubmit={event => { event.preventDefault(); void run() }}>
      <fieldset disabled={running} aria-describedby="shortlist-privacy">
        <legend>Choose sources</legend>
        <div className="shortlist-sources">{shortlistSourceIds.map(id => <label className="check" key={id}>
          <input type="checkbox" checked={selected.includes(id)} onChange={event => {
            setSelected(previous => event.target.checked ? [...previous, id] : previous.filter(item => item !== id))
          }} />
          {shortlistSources[id].label}
        </label>)}</div>
      </fieldset>
      <p id="shortlist-privacy">Running checks sends the displayed queries to the selected services. Results stay in this dialog.</p>
      <div className="button-row">
        <button type="submit" className="button primary" ref={startButton} disabled={!hasQuery || !online || running}>Check public records</button>
        {running && <button type="button" className="button secondary" ref={stopButton} onClick={stop}>Stop checks</button>}
        {!online && <p>Connect to the internet to run these checks.</p>}
      </div>
      <p role="status" className="shortlist-status">{status}</p>
    </form>
    <div className="shortlist-grid">{names.map(name => <NameResearch key={name} name={name} sources={sources} evidence={evidence.get(name)} />)}</div>
    <p>Missing public records leave availability and trademark clearance unverified.</p>
    <details className="disclosure">
      <summary>Official trademark registers</summary>
      <div className="disclosure-content"><ResearchLinks links={trademarks} /></div>
    </details>
  </div>
}
