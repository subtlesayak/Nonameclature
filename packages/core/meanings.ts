import type { LexicalIndex } from '../lexical/index.ts'
import { starterMeanings } from '../lexical/meaning-starter.ts'
import type { RecordedMeaning, WordForm } from '../lexical/types.ts'
import { normalize, seededRandom, terms, unique } from './text.ts'
import type { Candidate, Settings } from './types.ts'

const themes = 'arrow dawn dusk light moon star fire forest river rain sea sky wind stone flower leaf seed snow mountain song voice path cloud sun'.split(' ')
const exact = (name: string, entry: Omit<RecordedMeaning, 'match'>) =>
  [entry.form, entry.native, entry.reading].some(form => form && normalize(form) === name)

export function vocabularyMeaning({ language, form, native, reading, gloss, sourceUrl, ipa }: WordForm,
  source: string, match: RecordedMeaning['match'] = 'exact'): RecordedMeaning {
  return { language, form, native, reading, gloss, source, match,
    ...(sourceUrl ? { sourceUrl } : {}), ...(ipa?.length ? { ipa } : {}) }
}

export function findMeanings(name: string, lexical?: LexicalIndex): RecordedMeaning[] {
  const word = normalize(name)
  if (!word) return []
  const matching = starterMeanings.filter(entry => exact(word, entry))
  const groups = new Set(matching.map(entry => entry.family).filter(Boolean))
  const curated = (entries: typeof starterMeanings, match: RecordedMeaning['match']) =>
    entries.map(({ language, form, gloss, source, sourceUrl, native, reading }) =>
      ({ language, form, gloss, source, sourceUrl, native, reading, match }))
  const entries = lexical?.exactVocabulary(word) ?? []
  const languages = new Map<string, typeof entries[number]>()
  for (const entry of entries) {
    if (!languages.has(entry.entry.language)) languages.set(entry.entry.language, entry)
  }
  const vocabulary = unique([...languages.values(), ...entries]).slice(0, 8).map(({ entry, source }) => vocabularyMeaning(entry, source))
  const english = lexical?.senses(word, { exact: true }).slice(0, 3).map(({ gloss, source }): RecordedMeaning =>
    ({ language: 'en', form: word, gloss, source, match: 'exact' })) ?? []
  const related = starterMeanings.filter(entry => entry.family && groups.has(entry.family) && !matching.includes(entry))
  return [...curated(matching, 'exact'), ...vocabulary, ...english, ...curated(related, 'related')]
}

export function discoveryCandidates(settings: Settings, cues: readonly string[], lexical?: LexicalIndex): Candidate[] {
  const random = seededRandom(settings.seed + '|meanings')
  const explicit = unique(settings.words.split(/[,;\n]/u).map(normalize).filter(Boolean))
  const focus = new Set(cues)
  const shown = settings.meaningLanguage
  const languageAllowed = (language: string) => shown === 'any' || language === shown
  const wantsNative = settings.vocabularyScript === 'native'
  const pool = new Map<string, { item: Candidate; topical: number; order: number }>()
  function add(name: string, reading: RecordedMeaning, tags: readonly string[]) {
    if (!languageAllowed(reading.language)) return
    const word = normalize(name)
    const topical = (explicit.some(value => exact(value, reading)) ? 20 : 0)
      + Math.min(8, tags.filter(cue => focus.has(cue)).length)
    if ((pool.get(word)?.topical ?? -1) >= topical) return
    const matches = findMeanings(name, lexical)
    const readings = matches.filter(match => match.language !== reading.language || match.source !== reading.source || match.gloss !== reading.gloss)
    pool.set(word, { topical, order: random(), item: {
      name, method: 'meaning', sources: [], explanation: reading.gloss, meanings: [reading, ...readings],
    } })
  }
  for (const { cues: tags, family: _family, ...reading } of starterMeanings) {
    add(wantsNative ? reading.native ?? reading.form : reading.form, { ...reading, match: 'exact' }, tags)
  }
  for (const spelling of explicit) {
    for (const { entry, source } of lexical?.exactVocabulary(spelling) ?? []) {
      const shown = wantsNative ? entry.native ?? entry.form : entry.form
      add(normalize(shown), vocabularyMeaning(entry, source), unique([...entry.labels.flatMap(terms), ...terms(entry.gloss)]))
    }
  }
  const sampleThemes = themes.map(word => ({ word, key: random() })).sort((a, b) => a.key - b.key).map(item => item.word)
  const inputs = unique([...explicit, ...cues, ...sampleThemes]).slice(0, 65)
  for (const language of lexical?.vocabularyLanguageCodes() ?? []) {
    if (!languageAllowed(language)) continue
    for (const candidate of lexical!.vocabulary(inputs, language, settings.vocabularyScript, 120)) {
      const entry = candidate.form!
      add(candidate.word, vocabularyMeaning(entry, candidate.source),
      unique([candidate.via, ...entry.labels.flatMap(terms), ...terms(entry.gloss)]))
    }
  }
  if (lexical && languageAllowed('en')) {
    const related = lexical.related(inputs.slice(0, 18), 65, cues)
    for (const word of unique([...explicit, ...cues, ...related.map(item => item.word)])) {
      const match = lexical.senses(word, { exact: true })[0]
      const relation = related.find(item => item.word === word)
      if (match) add(word, { language: 'en', form: word, gloss: match.gloss, source: match.source, match: 'exact' },
        unique([word, ...(relation ? [relation.via] : []), ...terms(match.gloss)]))
    }
  }
  const ordered = [...pool.values()].sort((a, b) => b.topical - a.topical || a.order - b.order)
  return ordered.map(({ item }) => item)
}
