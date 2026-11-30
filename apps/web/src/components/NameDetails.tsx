import { useEffect, useState } from 'react'
import { ArrowUpRight, Copy, Shuffle, Volume2 } from 'lucide-react'
import { resultMethodName, type Result } from '../../../../packages/core/index.ts'
import { checkComDomain, checkGitHubProfile, researchLinks, searchGitHub } from '../../../../packages/integrations/research.ts'
import { packCatalog } from '../../../../packages/lexical/catalog.ts'
import { inCollection, type Collection } from '../store.ts'
import { Dialog } from './Dialog.tsx'
import { scoreLabels } from './scoreLabels.ts'

const researchTitles = { domain: 'Domains', github: 'GitHub', username: 'Usernames', trademark: 'Trademark' }
const fonts = { editorial: 'Editorial', modern: 'Modern', mono: 'Monospace' }
const sourceTitle = (id: string) => packCatalog.find(pack => pack.id === id)?.title ?? id

export function NameDetails({ item, close, mutate, copy, notify, collections, toggle }: {
  item: Result; close: () => void; mutate: () => void; copy: (text: string) => Promise<boolean>; notify: (message: string) => void
  collections: Collection[]; toggle: (id: string) => void
}) {
  const [copyStatus, setCopyStatus] = useState('')
  const [font, setFont] = useState<keyof typeof fonts>('editorial')
  const [research, setResearch] = useState<Partial<Record<keyof typeof researchTitles, { status: string; detail: string; links?: { label: string; url: string }[] }>>>({})
  const [searching, setSearching] = useState<keyof typeof researchTitles>()
  const references = researchLinks(item.name)
  const checks = {
    domain: { label: 'Check .com registry', run: checkComDomain },
    github: { label: 'Search public repos', run: searchGitHub },
    username: { label: 'Check GitHub profile', run: checkGitHubProfile },
  }
  useEffect(() => () => window.speechSynthesis?.cancel(), [])
  function speak() {
    const voices = window.speechSynthesis?.getVoices().filter(voice => voice.localService)
    if (!voices?.length) { notify('No offline pronunciation voice is available in this browser.'); return }
    const announcement = new SpeechSynthesisUtterance(item.name)
    const language = /\p{Script=Malayalam}/u.test(item.name) ? 'ml' : 'en'
    const voice = voices.find(voice => voice.lang.toLowerCase().startsWith(language))
    if (!voice) { notify('No offline voice is available for this language.'); return }
    announcement.voice = voice
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(announcement)
  }
  return <Dialog title="Name details" close={close}>
    <div className="detail-preview">
      <span className={'method method-' + item.method}>{resultMethodName(item)}</span>
      <div className={'type-preview font-' + font} dir="auto">{item.name}</div>
      <p dir="auto">{item.explanation}</p>
      {item.evidence && <p>Lexical evidence from {sourceTitle(item.evidence.source)} · {item.evidence.relation} of <bdi>{item.evidence.via}</bdi></p>}
      <div className="button-row">
        <label className="sr-only" htmlFor="preview-font">Preview font</label>
        <select id="preview-font" value={font} onChange={event => setFont(event.target.value as keyof typeof fonts)}>
          {Object.entries(fonts).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select>
        <button type="button" className="button secondary" onClick={speak}><Volume2 size={17} aria-hidden="true" /> Speak</button>
        <button type="button" className="button secondary" onClick={async () => setCopyStatus(await copy(item.name) ? 'Copied to clipboard.' : 'Select and copy the name below.')}><Copy size={16} aria-hidden="true" /> Copy</button>
      </div>
      <div className="copy-status" role="status">{copyStatus}</div>
      {copyStatus.startsWith('Select') && <label>Name to copy<input readOnly value={item.name} onFocus={event => event.target.select()} /></label>}
    </div>
    <div className="detail-body stack">
      {item.wordplay && <section>
        <h3>Wordplay sources</h3>
        <p>{item.sources.map((word, index) => <span key={index}>{index > 0 ? ' · ' : ''}<bdi>{word}</bdi></span>)}</p>
        {item.wordplay.readings && <ul className="wordplay-readings">
          {item.wordplay.readings.map(({ gloss, source }) => <li key={gloss}><span dir="auto">{gloss}</span> <small>{sourceTitle(source)}</small></li>)}
        </ul>}
        {item.wordplay.sound && <p>Dictionary {item.wordplay.sound.relation} in {sourceTitle(item.wordplay.sound.source)}.{' '}
          <code>{item.wordplay.sound.original}</code> and <code>{item.wordplay.sound.replacement}</code> (ARPAbet).</p>}
      </section>}
      <section>
        <h3>Heuristic scores <strong>{item.score}/100</strong></h3>
        <div className="score-line-list">
          {scoreLabels.map(([key, label]) => <div className="score-line" key={key}>
            <span>{label}</span>
            <meter min={0} max={100} value={item.scores[key]} aria-label={label} />
            <span>{item.scores[key]}</span>
          </div>)}
        </div>
        {item.pronunciations?.length ? <p>CMU Dictionary pronunciation (ARPAbet) <code>{item.pronunciations.join(' · ')}</code></p>
          : <p>Pronounceability and syllables use Latin-script rules for this name. Other scripts receive a neutral pronounceability score.</p>}
      </section>
      <section>
        <h3>Save to a collection</h3>
        <div className="button-row">{collections.map(collection => <button type="button" key={collection.id} className="button secondary"
          aria-pressed={inCollection(collection, item)} onClick={() => toggle(collection.id)}>{collection.name}</button>)}</div>
      </section>
      <section>
        <h3>Research this name</h3>
        <div className="research-list">{(Object.keys(researchTitles) as (keyof typeof researchTitles)[]).map(key => {
          const entry = { ...references[key], ...research[key] }
          const check = key === 'trademark' ? undefined : checks[key]
          return <details className="disclosure" key={key}>
            <summary>{researchTitles[key]} <span className="research-status">{entry.status}</span></summary>
            <div className="disclosure-content">
              <p role="status">{entry.detail}</p>
              {check && <button type="button" className="button secondary align-start" disabled={searching !== undefined} onClick={async () => {
                setSearching(key)
                const result = await check.run(item.name)
                setResearch(current => ({ ...current, [key]: result }))
                setSearching(undefined)
              }}>{searching === key ? 'Checking…' : check.label}</button>}
              {entry.links.map(link => <a key={link.url} href={link.url} rel="noopener noreferrer" target="_blank">{link.label} <ArrowUpRight size={14} aria-hidden="true" /></a>)}
            </div>
          </details>
        })}</div>
        <p>These checks are for research. They do not establish ownership, registrability, or trademark clearance.</p>
      </section>
      <button type="button" className="button primary align-start" onClick={mutate}><Shuffle size={17} aria-hidden="true" /> Generate variations</button>
    </div>
  </Dialog>
}
