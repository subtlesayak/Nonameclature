import { normalize, terms } from '../core/text.ts'
import type { LexicalMatch, LexicalPack, MetaphorPack, PartOfSpeech, PronunciationPack, SemanticPack, SenseLink, VocabularyScript, WordForm } from './types.ts'

const relationWeights: Record<SenseLink, number> = {
  related: .84, part: .75, narrower: .72, topic: .68, broader: .58,
}
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0
const firstByWeight = (a: LexicalMatch, b: LexicalMatch) =>
  b.weight - a.weight || compare(a.word, b.word) || compare(a.via, b.via)
const searchForms = (value: string) => {
  const word = normalize(value)
  const forms = [word]
  if (word.endsWith('ies')) forms.push(word.slice(0, -3) + 'y')
  if (word.endsWith('ing')) forms.push(word.slice(0, -3), word.slice(0, -3) + 'e')
  if (word.endsWith('ed')) forms.push(word.slice(0, -2), word.slice(0, -1))
  if (word.endsWith('s')) forms.push(word.slice(0, -1))
  if (word.endsWith('es')) forms.push(word.slice(0, -2))
  return forms
}

function phonemes(pronunciation: string) {
  return pronunciation.replace(/[012]/g, '')
}

function rhymeKey(pronunciation: string) {
  const phones = pronunciation.split(' ')
  for (const stress of [/[12]$/, /0$/]) {
    const last = phones.findLastIndex(phone => stress.test(phone))
    if (last >= 0) return phonemes(phones.slice(last).join(' '))
  }
  return ''
}

function plainLatin(value: string) {
  const word = normalize(value)
  return /^[\p{Script=Latin}\p{M} '\u2019-]+$/u.test(word)
    ? word.normalize('NFD').replace(/\p{M}/gu, '') : ''
}

export type WordSense = { part: PartOfSpeech; gloss: string; source: string; members: readonly string[] }
export class LexicalIndex {
  private readonly semantics: SemanticPack[]
  private readonly phonetics: PronunciationPack[]
  private readonly images: MetaphorPack[]
  private readonly vocabularyByTerm = new Map<string, { entry: WordForm; source: string }[]>()
  private readonly nearbyLatin = new Map<string, { entry: WordForm; source: string }[]>()
  private readonly vocabularyLanguages = new Set<string>()
  private readonly nativeScripts = new Set<string>()
  private bySound?: Map<string, Set<string>>
  private byRhyme?: Map<string, Set<string>>

  constructor(packs: readonly LexicalPack[]) {
    this.semantics = packs.filter(pack => pack.kind === 'semantics')
    this.phonetics = packs.filter(pack => pack.kind === 'pronunciation')
    this.images = packs.filter(pack => pack.kind === 'metaphors')
    for (const pack of packs) {
      if (pack.kind !== 'vocabulary') continue
      for (const entry of pack.forms) {
        const match = { entry, source: pack.id }
        this.vocabularyLanguages.add(entry.language)
        if (entry.native) this.nativeScripts.add(entry.language)
        const labels = new Set([...entry.labels, entry.form, entry.native, entry.reading]
          .filter((label): label is string => !!label).map(normalize))
        for (const label of labels) {
          const key = entry.language + '|' + label
          const entries = this.vocabularyByTerm.get(key)
          if (entries) entries.push(match)
          else this.vocabularyByTerm.set(key, [match])
        }
        const spelling = entry.reading ?? entry.form
        const plain = plainLatin(spelling)
        if (plain && plain !== normalize(spelling)) {
          const otherReadings = this.nearbyLatin.get(plain)
          if (otherReadings) otherReadings.push(match)
          else this.nearbyLatin.set(plain, [match])
        }
      }
    }
  }

  private references(pack: SemanticPack, word: string) {
    return searchForms(word).map(form => Object.hasOwn(pack.terms, form) ? pack.terms[form] : undefined).find(Boolean) ?? []
  }

  senses(word: string, { exact = false } = {}): WordSense[] {
    const senses = new Map<string, WordSense>()
    const term = normalize(word)
    for (const pack of this.semantics) {
      const references = exact ? (Object.hasOwn(pack.terms, term) ? pack.terms[term] : []) : this.references(pack, term)
      for (const id of references) {
        const [part, gloss, members] = pack.senses[id]
        senses.set(part + ':' + gloss, { part, gloss, source: pack.id, members })
      }
    }
    return [...senses.values()]
  }

  related(words: readonly string[], limit = 40, context: readonly string[] = []): LexicalMatch[] {
    const results = new Map<string, LexicalMatch>()
    const seeds = new Set(words.map(normalize))
    const contextWords = new Set([...context, ...words].flatMap(searchForms))
    for (const via of seeds) {
      const matches = new Map<string, LexicalMatch>()
      for (const pack of this.semantics) {
        const add = (word: string, relation: LexicalMatch['relation'], gloss: string, weight: number) => {
          if (seeds.has(word) || word.length > 22) return
          if ((matches.get(word)?.weight ?? 0) >= weight) return
          matches.set(word, { word, via, relation, gloss, source: pack.id, weight })
        }
        const senses = this.references(pack, via).slice(0, 4)
        senses.forEach((ref, rank) => {
          const [, gloss, members, links] = pack.senses[ref]
          const support = terms(gloss).filter(word => word !== via && contextWords.has(word)).length
          const confidence = Math.min(1, 1 - .075 * rank + .075 * support)
          for (const word of members) add(word, 'synonym', gloss, confidence)
          for (const [relation, target] of links) {
            const [, relatedGloss, linkedWords] = pack.senses[target]
            for (const word of linkedWords.slice(0, 4)) add(word, relation, relatedGloss, relationWeights[relation] * confidence)
          }
        })
      }
      for (const match of [...matches.values()].sort(firstByWeight).slice(0, 6)) {
        if ((results.get(match.word)?.weight ?? 0) < match.weight) results.set(match.word, match)
      }
    }
    return [...results.values()].sort(firstByWeight).slice(0, limit)
  }

  vocabulary(words: readonly string[], language: string, script: VocabularyScript, limit = 28): LexicalMatch[] {
    const native = script === 'native' && this.nativeScripts.has(language)
    const results = new Map<string, LexicalMatch>()
    for (const input of words) {
      const via = normalize(input)
      const labels = searchForms(via)
      const entries = [...labels, ...labels.map(label => 'to ' + label)]
        .map(label => this.vocabularyByTerm.get(language + '|' + label)).find(Boolean) ?? []
      for (const { entry, source } of entries.slice(0, 5)) {
        const value = native ? entry.native : entry.form
        if (!value) continue
        const word = normalize(value)
        if (!results.has(word)) results.set(word, { word, via, source, relation: 'vocabulary', gloss: entry.gloss, weight: .9, form: entry })
      }
    }
    return [...results.values()].slice(0, limit)
  }

  hasVocabulary(language: string) {
    return this.vocabularyLanguages.has(language)
  }

  vocabularyLanguageCodes() {
    return [...this.vocabularyLanguages]
  }

  exactVocabulary(word: string) {
    const normalized = normalize(word)
    return [...this.vocabularyLanguages].flatMap(language =>
      (this.vocabularyByTerm.get(language + '|' + normalized) ?? []).filter(({ entry }) =>
        [entry.form, entry.native, entry.reading].some(form => form && normalize(form) === normalized)))
  }

  similarLatinSpellings(word: string) {
    const normalized = normalize(word)
    const plain = plainLatin(word)
    if (!plain) return []
    const nearby = this.nearbyLatin.get(plain) ?? []
    return [...new Set(plain === normalized ? nearby : [...nearby, ...this.exactVocabulary(plain)])].filter(({ entry }) =>
      ![entry.form, entry.native, entry.reading].some(form => form && normalize(form) === normalized))
  }

  transliterations(word: string, language: string): { native: string; latin: string; source: string }[] {
    const normalized = normalize(word)
    const entries = this.vocabularyByTerm.get(language + '|' + normalized) ?? []
    const matches = new Map<string, { native: string; latin: string; source: string }>()
    for (const { entry, source } of entries) {
      if (!entry.native || ![entry.native, entry.form, entry.reading].some(value => value && normalize(value) === normalized)) continue
      const latin = entry.reading ?? entry.form
      if (!/\p{Script=Latin}/u.test(latin)) continue
      matches.set(entry.native + '|' + latin, { native: entry.native, latin, source })
    }
    return [...matches.values()]
  }

  metaphors(words: readonly string[], context: readonly string[] = [], limit = 12): LexicalMatch[] {
    const anchors = new Set(words.flatMap(searchForms))
    const topics = new Set([...context.flatMap(searchForms), ...anchors])
    const matches: LexicalMatch[] = []
    for (const pack of this.images) {
      for (const image of pack.metaphors) {
        const via = image.themes.find(theme => anchors.has(theme))
        if (!via || anchors.has(image.form)) continue
        const support = image.themes.filter(theme => topics.has(theme)).length
        matches.push({ word: image.form, via, relation: 'metaphor', gloss: image.gloss, source: pack.id,
          weight: .72 + Math.min(3, support - 1) * .06 })
      }
    }
    return matches.sort(firstByWeight).slice(0, limit)
  }

  pronunciations(word: string): string[] {
    const term = normalize(word)
    return [...new Set(this.phonetics.flatMap(pack =>
      Object.hasOwn(pack.pronunciations, term) ? pack.pronunciations[term] : [],
    ))]
  }

  syllables(word: string): number[] {
    return [...new Set(this.pronunciations(word).map(value => (value.match(/[012]/g) ?? []).length))]
  }

  containing(word: string, maxLength: number, limit = 12) {
    const term = normalize(word)
    if (!/^[a-z]{3,20}$/u.test(term) || maxLength < term.length + 2) return []
    const matches = new Set<string>()
    for (const pack of this.semantics) {
      for (const host in pack.terms) {
        if (host.length < term.length + 2 || host.length > maxLength || !host.includes(term) || !/^[a-z'-]+$/u.test(host)) continue
        matches.add(host)
      }
    }
    return [...matches].sort((a, b) => a.length - b.length || compare(a, b)).slice(0, limit)
  }

  private buildSoundIndexes() {
    if (this.bySound && this.byRhyme) return [this.bySound, this.byRhyme] as const
    const bySound = new Map<string, Set<string>>()
    const byRhyme = new Map<string, Set<string>>()
    const add = (group: Map<string, Set<string>>, key: string, word: string) => {
      if (!key) return
      const words = group.get(key) ?? new Set<string>()
      words.add(word)
      group.set(key, words)
    }
    for (const pack of this.phonetics) {
      for (const [word, pronunciations] of Object.entries(pack.pronunciations)) {
        for (const pronunciation of pronunciations) {
          add(bySound, phonemes(pronunciation), word)
          add(byRhyme, rhymeKey(pronunciation), word)
        }
      }
    }
    this.bySound = bySound
    this.byRhyme = byRhyme
    return [bySound, byRhyme] as const
  }

  homophones(word: string, limit = 12): string[] {
    return this.soundMatches(word, 'homophones', limit)
  }

  rhymes(word: string, limit = 12): string[] {
    return this.soundMatches(word, 'rhymes', limit)
  }

  soundEvidence(word: string, other: string, relation: 'homophone' | 'rhyme') {
    const key = relation === 'homophone' ? (value: string) => value : rhymeKey
    const first = normalize(word)
    const second = normalize(other)
    for (const pack of this.phonetics) {
      const a = Object.hasOwn(pack.pronunciations, first) ? pack.pronunciations[first] : []
      const b = Object.hasOwn(pack.pronunciations, second) ? pack.pronunciations[second] : []
      for (const original of a) {
        const pattern = key(original)
        if (!pattern) continue
        const replacement = b.find(value => key(value) === pattern)
        if (replacement) return { source: pack.id, original, replacement, relation }
      }
    }
  }

  private soundMatches(word: string, mode: 'homophones' | 'rhymes', limit: number) {
    const pronunciations = this.pronunciations(word)
    if (!pronunciations.length) return []
    const [bySound, byRhyme] = this.buildSoundIndexes()
    const matches = new Set<string>()
    for (const pronunciation of pronunciations) {
      const group = mode === 'homophones' ? bySound.get(phonemes(pronunciation)) : byRhyme.get(rhymeKey(pronunciation))
      for (const match of group ?? []) matches.add(match)
    }
    matches.delete(normalize(word))
    return [...matches].sort(compare).slice(0, limit)
  }
}
