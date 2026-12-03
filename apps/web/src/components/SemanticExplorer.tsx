import { useEffect, useId, useRef, useState } from 'react'
import { normalize } from '../../../../packages/core/text.ts'
import { packCatalog } from '../../../../packages/lexical/catalog.ts'
import type { LexicalMatch, RecordedMeaning } from '../../../../packages/lexical/types.ts'
import { lexicalNeighborhood, type LexicalRequest, type LexicalResponse } from '../lexical-exploration.ts'
import type { StudioResult } from '../name-genealogy.ts'
import { RelationshipGraph, type GraphNode } from './RelationshipGraph.tsx'

const labels: Record<LexicalMatch['relation'], string> = {
  synonym: 'Synonym', broader: 'Broader term', narrower: 'Narrower term', related: 'Related term',
  part: 'Part relationship', topic: 'Related topic', metaphor: 'Metaphor', vocabulary: 'Vocabulary match',
}
const languageNames = new Intl.DisplayNames('en', { type: 'language' })
const distinct = <T,>(values: T[], key: (value: T) => string) => [...new Map(values.map(value => [key(value), value])).values()]
const relationshipLabel = (relation: LexicalMatch['relation']) => Object.hasOwn(labels, relation) ? labels[relation] : 'Lexical relationship'

function languageLabel(language: string) {
  try { return languageNames.of(language) ?? language } catch { return language }
}

function attribution(id: string, url?: string) {
  const pack = packCatalog.find(entry => entry.id === id)
  return { title: pack?.title ?? id, url: url ?? pack?.source.url }
}

function useLocalLookup(term: string) {
  const worker = useRef<Worker | null>(null)
  const task = useRef({ id: 0, term })
  const [response, setResponse] = useState<LexicalResponse>()

  useEffect(() => {
    let instance: Worker
    try {
      instance = new Worker(new URL('../exploration.worker.ts', import.meta.url), { type: 'module' })
    } catch { return }
    worker.current = instance
    instance.onmessage = ({ data }: MessageEvent<LexicalResponse>) => {
      if (data.id === task.current.id) setResponse(data)
    }
    instance.onerror = event => {
      event.preventDefault()
      instance.terminate()
      worker.current = null
      setResponse({ id: task.current.id, data: lexicalNeighborhood(task.current.term), packError: true })
    }
    return () => { instance.terminate(); worker.current = null }
  }, [])

  useEffect(() => {
    const request: LexicalRequest = { id: task.current.id + 1, term }
    task.current = request
    if (worker.current) worker.current.postMessage(request)
    else setResponse({ id: request.id, data: lexicalNeighborhood(term), packError: true })
  }, [term])

  return task.current.term === term && response?.id === task.current.id ? response : undefined
}

type SourceEvidence = Pick<StudioResult, 'sources' | 'evidence' | 'contributingEvidence' | 'meanings' | 'wordplay' | 'pronunciations'>

export function SemanticExplorer({ term, origin, follow }: { term: string; origin?: SourceEvidence; follow: (term: string) => void }) {
  const [query, setQuery] = useState(term)
  const [error, setError] = useState(false)
  const errorId = useId()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { setQuery(term); setError(false) }, [term])
  const response = useLocalLookup(term)
  const found = response?.data
  const safeTerm = normalize(term)
  const link = (target: string) => normalize(target) !== safeTerm ? () => follow(target) : undefined
  const related = (match: LexicalMatch): GraphNode => {
    const reverse = normalize(match.word) === safeTerm
    const target = reverse ? match.via : match.word
    const relation = reverse && match.relation === 'broader' ? 'narrower'
      : reverse && match.relation === 'narrower' ? 'broader' : match.relation
    return {
      key: JSON.stringify([match.relation, match.source, match.via, match.word]),
      title: target, relation: relationshipLabel(relation), follow: link(target),
      evidence: <><bdi>{match.word}</bdi> · {relationshipLabel(match.relation).toLowerCase()} for <bdi>{match.via}</bdi>.
        {match.gloss && <> <bdi>{match.gloss}</bdi></>}</>,
      source: attribution(match.source),
    }
  }
  const meaning = (entry: RecordedMeaning): GraphNode => ({
    key: JSON.stringify([entry.language, entry.form, entry.gloss, entry.source]),
    title: entry.native ?? entry.form, language: entry.language, follow: link(entry.native ?? entry.form),
    relation: `${languageLabel(entry.language)} · ${entry.match === 'related' ? 'Related spelling' : 'Recorded meaning'}`,
    evidence: <>{entry.native && <><bdi>{entry.reading ?? entry.form}</bdi> · </>}<bdi>{entry.gloss}</bdi></>,
    source: attribution(entry.source, entry.sourceUrl),
  })
  const archived = [origin?.evidence, ...(origin?.contributingEvidence ?? [])].filter(match => !!match)
  const forms = archived.flatMap(({ form, source }): RecordedMeaning[] => form ? [{
    language: form.language, form: form.form, gloss: form.gloss, native: form.native, reading: form.reading, source,
    match: [form.form, form.native, form.reading].some(value => value && normalize(value) === safeTerm) ? 'exact' : 'related',
  }] : [])
  const dictionary = distinct([...archived.filter(match => match.relation !== 'metaphor'), ...(found?.relationships ?? [])].map(related), node => node.key)
  const images = distinct([...archived.filter(match => match.relation === 'metaphor'), ...(found?.metaphors ?? [])].map(related), node => node.key)
  const recordedSound = origin?.wordplay?.sound
  const sounds: GraphNode[] = (found?.sounds ?? []).map(sound => ({
    key: sound.relation + ':' + sound.word, title: sound.word, relation: sound.relation === 'homophone' ? 'Homophone' : 'Rhyme',
    follow: link(sound.word), evidence: <code>{sound.original} · {sound.replacement}</code>, source: attribution(sound.source),
  }))
  if (recordedSound && origin && origin.sources.length >= 2) {
    const [first, second] = origin.sources
    const target = normalize(first) === safeTerm ? second : first
    sounds.unshift({
      key: 'generation-sound', title: target, relation: recordedSound.relation === 'homophone' ? 'Homophone used' : 'Rhyme used',
      follow: link(target), evidence: <><bdi>{first}</bdi> and <bdi>{second}</bdi> · <code>{recordedSound.original} · {recordedSound.replacement}</code></>,
      source: attribution(recordedSound.source),
    })
  }
  const pronunciations = [...new Set([...(origin?.pronunciations ?? []), ...(found?.pronunciations ?? [])])]
  return <>
    <form className="explorer-search" onSubmit={event => {
      event.preventDefault()
      if (!normalize(query)) { setError(true); input.current?.focus(); return }
      setError(false)
      follow(query.trim())
    }}>
      <label>Word to explore<input ref={input} type="search" value={query} maxLength={256} aria-invalid={error || undefined}
        aria-describedby={error ? errorId : undefined} onChange={event => { setQuery(event.target.value); setError(false) }} dir="auto" /></label>
      <button type="submit" className="button primary">Explore word</button>
      {error && <p className="error" id={errorId}>Enter a word or name to explore.</p>}
    </form>
    <p className="explorer-status" role="status">{!response ? 'Looking in local dictionaries…' : response.packError ? 'Installed packs could not be read. Showing recorded and built-in evidence.' : ''}</p>
    <RelationshipGraph anchor={term} focusKey={term} context="Word being explored"
      empty={response ? 'No relationships or meanings were found for this spelling in your local dictionaries. Try a source word or add a lexical pack in Corpora.' : undefined}
      branches={[
        { label: 'Source words', nodes: [...new Set(origin?.sources ?? [])].map(word => ({
          key: word, title: word, relation: 'Used in generation', follow: link(word),
        })) },
        { label: 'Meanings', nodes: [
          ...distinct([...(origin?.meanings ?? []), ...forms, ...(found?.meanings ?? [])].map(meaning), node => node.key),
          ...(origin?.wordplay?.readings ?? []).map((reading, index) => ({
            key: 'reading:' + index, title: term, relation: 'Reading used in wordplay', evidence: <bdi>{reading.gloss}</bdi>, source: attribution(reading.source),
          })),
        ] },
        { label: 'Dictionary relationships', nodes: dictionary },
        { label: 'Metaphors', nodes: images },
        { label: 'Sound relationships', nodes: sounds },
        { label: 'Dictionary pronunciations', nodes: pronunciations.map(pronunciation => ({
          key: pronunciation, title: pronunciation, relation: 'ARPAbet', source: attribution('cmudict'),
        })) },
      ]} />
  </>
}
