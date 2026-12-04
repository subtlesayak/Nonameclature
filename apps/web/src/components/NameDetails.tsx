import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Copy, Shuffle, Volume2 } from 'lucide-react'
import { resultMethodName } from '../../../../packages/core/index.ts'
import { checkComDomain, checkGitHubProfile, researchLinks, searchGitHub } from '../../../../packages/integrations/research.ts'
import { packCatalog } from '../../../../packages/lexical/catalog.ts'
import { normalize } from '../../../../packages/core/text.ts'
import { inCollection, type Collection } from '../store.ts'
import type { StudioResult } from '../name-genealogy.ts'
import { Dialog } from './Dialog.tsx'
import type { ExplorationView } from './NameExplorer.tsx'
import { scoreLabels } from './scoreLabels.ts'
import { SocialResearch } from './SocialResearch.tsx'

const researchTitles = { domain: 'Domains', github: 'GitHub', username: 'Usernames', trademark: 'Trademark' }
const fonts = { editorial: 'Editorial', modern: 'Modern', mono: 'Monospace' }
const sourceTitle = (id: string) => packCatalog.find(pack => pack.id === id)?.title ?? id
const languageNames = new Intl.DisplayNames('en', { type: 'language' })
const NameExplorer = lazy(async () => ({ default: (await import('./NameExplorer.tsx')).NameExplorer }))

export function NameDetails({ item, close, mutate, copy, notify, collections, toggle }: {
  item: StudioResult; close: () => void; mutate: () => void; copy: (text: string) => Promise<boolean>; notify: (message: string) => void
  collections: Collection[]; toggle: (id: string) => void
}) {
  const [copyStatus, setCopyStatus] = useState('')
  const [font, setFont] = useState<keyof typeof fonts>('editorial')
  const [exploration, setExploration] = useState<ExplorationView>()
  const semanticButton = useRef<HTMLButtonElement>(null)
  const genealogyButton = useRef<HTMLButtonElement>(null)
  const [research, setResearch] = useState<Partial<Record<keyof typeof researchTitles, { status: string; detail: string; links?: { label: string; url: string }[] }>>>({})
  const [searching, setSearching] = useState<keyof typeof researchTitles>()
  const references = researchLinks(item.name)
  const matches = [item.evidence, ...(item.contributingEvidence ?? [])].filter(match => !!match)
  const trainingLists = [...new Set(item.trainingLists ?? [])]
  const evidence = matches.flatMap(match => match.form ? [{ form: match.form, source: match.source }] : [])
  const namedForm = item.evidence?.form
  const exactForm = namedForm && [namedForm.form, namedForm.native].some(form => form && normalize(form) === normalize(item.name))
  const hasExactIpa = (exactForm && !!namedForm.ipa?.length)
    || item.meanings?.some(meaning => meaning.match === 'exact' && !!meaning.ipa?.length)
  const checks = {
    domain: { label: 'Check .com registry', run: checkComDomain },
    github: { label: 'Search public repos', run: searchGitHub },
    username: { label: 'Check GitHub profile', run: checkGitHubProfile },
  }
  useEffect(() => () => window.speechSynthesis?.cancel(), [])
  function speak() {
    const voices = window.speechSynthesis?.getVoices().filter(voice => voice.localService)
    if (!voices?.length) { notify('No offline pronunciation voice is available in this browser.'); return }
    const discovered = item.method === 'meaning' ? item.meanings?.[0] : undefined
    const announcement = new SpeechSynthesisUtterance(discovered?.native || (exactForm && namedForm.native) || item.name)
    const language = discovered?.language ?? item.readingGuide?.language
      ?? (exactForm ? namedForm.language : /\p{Script=Malayalam}/u.test(item.name) ? 'ml' : 'en')
    const voice = voices.find(voice => voice.lang.toLowerCase().startsWith(language))
    if (!voice) { notify('No offline voice is available for this language.'); return }
    announcement.voice = voice
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(announcement)
  }
  return <Dialog title={exploration ? 'Explore this name' : 'Name details'} close={close}>
    {exploration ? <Suspense fallback={<div className="dialog-content" role="status">Opening explorer…</div>}>
      <NameExplorer item={item} initialView={exploration} back={() => {
        setExploration(undefined)
        requestAnimationFrame(() => (exploration === 'semantic' ? semanticButton : genealogyButton).current?.focus())
      }} />
    </Suspense> : <>
    <div className="detail-preview">
      <span className={'method method-' + item.method}>{resultMethodName(item)}</span>
      <div className={'type-preview font-' + font} dir="auto">{item.name}</div>
      {(item.method !== 'markov' || item.sources.length > 0 || !trainingLists.length) && <p dir="auto">{item.explanation}</p>}
      {matches.filter(match => !match.form).map(match => <p key={match.source + ':' + match.word}>
        {match.relation === 'metaphor'
          ? <>Metaphor for <bdi>{match.via}</bdi> · {sourceTitle(match.source)}. {match.gloss}</>
          : <>Lexical evidence from {sourceTitle(match.source)} · {match.relation} of <bdi>{match.via}</bdi></>}
      </p>)}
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
      <div className="button-row">
        <button ref={semanticButton} type="button" className="button secondary" onClick={() => setExploration('semantic')}>Semantic Explorer</button>
        <button ref={genealogyButton} type="button" className="button secondary" onClick={() => setExploration('genealogy')}>Name Genealogy</button>
      </div>
    </div>
    <div className="detail-body stack">
      {trainingLists.length > 0 && <section aria-labelledby="training-lists-title">
        <h3 id="training-lists-title">Training lists used</h3>
        <p>{trainingLists.map((list, index) => <span key={list}>{index > 0 ? ' · ' : ''}<bdi>{list}</bdi></span>)}</p>
      </section>}
      {(item.method === 'family' || (item.method === 'markov' && !!item.sources.length)) && <section>
        <h3>{item.method === 'family' ? 'Family names used' : 'Inspiration used'}</h3>
        <p>{item.sources.map((name, index) => <span key={name}>{index > 0 ? ' · ' : ''}<bdi>{name}</bdi></span>)}</p>
      </section>}
      {!!evidence.length && <section>
        <h3>Vocabulary sources</h3>
        <ul className="wordplay-readings">
          {evidence.map(({ form, source }) => {
            const pack = packCatalog.find(entry => entry.id === source)
            const language = pack?.languages?.find(language => language.code === form.language)?.label ?? form.language
            return <li key={JSON.stringify([form.record, form.gloss, source])}>
              <bdi lang={form.language}>{form.native ?? form.form}</bdi> · {language} · {form.gloss}
              {form.native && (form.reading || form.form !== form.native) && <p>Latin spelling <bdi>{form.reading ?? form.form}</bdi></p>}
              {!!form.ipa?.length && <p>Recorded IPA <code>{form.ipa.join(' · ')}</code></p>}
              {form.origin && <p>Recorded borrowing from {form.origin.language} <bdi>{form.origin.form}</bdi></p>}
              <small>{pack?.title ?? source} · Record {form.record}
                {(form.sourceUrl || pack) && <> · <a href={form.sourceUrl ?? pack?.source.url} target="_blank" rel="noreferrer">
                  {form.sourceUrl ? 'Source entry' : 'Source dataset'}
                </a></>}</small>
            </li>
          })}
        </ul>
      </section>}
      {!!item.meanings?.length && <section>
        <h3>Recorded meanings</h3>
        <ul className="wordplay-readings">
          {item.meanings.map(meaning => {
            const url = meaning.sourceUrl ?? packCatalog.find(pack => pack.id === meaning.source)?.source.url
            const language = languageNames.of(meaning.language) ?? meaning.language
            return <li key={JSON.stringify([meaning.language, meaning.native, meaning.form, meaning.gloss, meaning.source])}>
              <bdi lang={meaning.language}>{meaning.native ?? meaning.form}</bdi>
              {meaning.native && (meaning.reading || meaning.form !== meaning.native) && <> (<bdi>{meaning.reading ?? meaning.form}</bdi>)</>}
              {' · '}{language}{' · '}{meaning.gloss}
              {!!meaning.ipa?.length && <p>Recorded IPA <code>{meaning.ipa.join(' · ')}</code></p>}
              <small>{meaning.match === 'related' ? 'Related spelling · ' : 'Recorded spelling · '}
                {url ? <a href={url} target="_blank" rel="noreferrer">{sourceTitle(meaning.source)}</a> : sourceTitle(meaning.source)}</small>
            </li>
          })}
        </ul>
      </section>}
      {item.wordplay && <section>
        <h3>Wordplay sources</h3>
        <p>{item.sources.map((word, index) => <span key={index}>{index > 0 ? ' · ' : ''}<bdi>{word}</bdi></span>)}</p>
        {item.wordplay.readings && <ul className="wordplay-readings">
          {item.wordplay.readings.map(({ gloss, source }) => <li key={gloss}><span dir="auto">{gloss}</span> <small>{sourceTitle(source)}</small></li>)}
        </ul>}
        {item.wordplay.sound && <p>Dictionary {item.wordplay.sound.relation} in {sourceTitle(item.wordplay.sound.source)}.{' '}
          <code>{item.wordplay.sound.original}</code> and <code>{item.wordplay.sound.replacement}</code> (ARPAbet).</p>}
      </section>}
      {item.readingGuide && <section>
        <h3>Reading guide</h3>
        <p>{item.readingGuide.language === 'zh' ? 'Mandarin' : languageNames.of(item.readingGuide.language)} · {item.readingGuide.units.length}{' '}
          {item.readingGuide.kind === 'mora' ? item.readingGuide.units.length === 1 ? 'mora' : 'moras'
            : item.readingGuide.units.length === 1 ? 'syllable' : 'syllables'}</p>
        <p><code>{item.readingGuide.units.map((unit, index) =>
          index === item.readingGuide!.stress ? unit.toUpperCase() : unit).join(' · ')}</code>
          {item.readingGuide.stress !== undefined && <> · Capitals mark usual stress</>}
          {item.readingGuide.language === 'zh' && <> · Pinyin tone numbers</>}</p>
      </section>}
      <section>
        <h3>Heuristic scores <strong>{item.score}/100</strong></h3>
        <div className="score-line-list">
          {scoreLabels.map(([key, label]) => {
            const value = item.scores[key]
            return <div className="score-line" key={key}>
              <span>{label}</span>
              {value === null ? <span className="unassessed-score">Not assessed</span>
                : <><meter min={0} max={100} value={value} aria-label={label} /><span>{value}</span></>}
            </div>
          })}
        </div>
        {item.semanticSimilarity !== undefined && <p>Local semantic similarity <strong>{item.semanticSimilarity.toFixed(2)}</strong> on a −1 to 1 scale.</p>}
        {item.styleFit !== undefined && <p>Name DNA fit <strong>{item.styleFit}/100</strong> for patterns drawn from your examples.</p>}
        {item.pronunciations?.length ? <p>CMU Dictionary pronunciation (ARPAbet) <code>{item.pronunciations.join(' · ')}</code></p>
          : !item.readingGuide && !hasExactIpa && <p>{item.scores.pronunciation === null ? 'Pronunciation information is unavailable for this spelling.'
            : 'Pronounceability uses an English spelling estimate.'}</p>}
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
        })}
          <SocialResearch name={item.name} />
        </div>
        <p>These checks are for research. They do not establish ownership, registrability, or trademark clearance.</p>
      </section>
      <button type="button" className="button primary align-start" onClick={mutate}><Shuffle size={17} aria-hidden="true" /> Generate variations</button>
    </div>
    </>}
  </Dialog>
}
