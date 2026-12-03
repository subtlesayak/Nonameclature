import { transliterateIndic } from '../lexical/indic-transliteration.ts'
import type { LexicalIndex } from '../lexical/index.ts'
import { starterMeaningLanguages } from '../lexical/meaning-starter.ts'
import type { RecordedMeaning } from '../lexical/types.ts'
import { findMeanings, vocabularyMeaning } from './meanings.ts'

type LanguageMeanings = {
  language: string
  exact: RecordedMeaning[]
  related: RecordedMeaning[]
  similarLatin: RecordedMeaning[]
}

export function checkMeaningsByLanguage(name: string, lexical?: LexicalIndex) {
  const languages = new Set([...starterMeaningLanguages.keys(), ...(lexical?.vocabularyLanguageCodes() ?? [])])
  const exactAndRelated = [
    ...findMeanings(name, lexical),
    ...(lexical?.exactVocabulary(name).map(({ entry, source }) => vocabularyMeaning(entry, source)) ?? []),
  ]
  const similarLatin = lexical?.similarLatinSpellings(name)
    .map(({ entry, source }) => vocabularyMeaning(entry, source, 'related')) ?? []
  const rows = new Map<string, LanguageMeanings>()
  for (const language of languages) rows.set(language, { language, exact: [], related: [], similarLatin: [] })
  const added = new Set<string>()
  function record(entry: RecordedMeaning, category: 'exact' | 'related' | 'similarLatin') {
    const key = JSON.stringify([category, entry.language, entry.form, entry.native, entry.gloss, entry.source])
    const list = rows.get(entry.language)?.[category]
    if (!list || list.length >= 5 || added.has(key)) return
    added.add(key)
    list.push(entry)
  }
  for (const meaning of exactAndRelated) record(meaning, meaning.match)
  for (const meaning of similarLatin) record(meaning, 'similarLatin')
  return { languages: [...rows.values()], scriptGuide: transliterateIndic(name) }
}
