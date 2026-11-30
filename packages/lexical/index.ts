import { normalize, terms } from '../core/text.ts'
import type { LexicalMatch, LexicalPack, PartOfSpeech, PronunciationPack, Relationship, SemanticPack } from './types.ts'

const relationWeights: Record<Relationship, number> = {
  synonym: 1, related: .84, part: .75, narrower: .72, topic: .68, broader: .58,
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

export type WordSense = { part: PartOfSpeech; gloss: string; source: string; members: readonly string[] }
export class LexicalIndex {
  private readonly semantics: SemanticPack[]
  private readonly phonetics: PronunciationPack[]
  private bySound?: Map<string, Set<string>>
  private byRhyme?: Map<string, Set<string>>

  constructor(packs: readonly LexicalPack[]) {
    this.semantics = packs.filter(pack => pack.kind === 'semantics')
    this.phonetics = packs.filter(pack => pack.kind === 'pronunciation')
  }

  private references(pack: SemanticPack, word: string) {
    return searchForms(word).map(form => Object.hasOwn(pack.terms, form) ? pack.terms[form] : undefined).find(Boolean) ?? []
  }

  senses(word: string): WordSense[] {
    const senses = new Map<string, WordSense>()
    for (const pack of this.semantics) {
      for (const id of this.references(pack, word)) {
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
        const add = (word: string, relation: Relationship, gloss: string, weight: number) => {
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

  pronunciations(word: string): string[] {
    const term = normalize(word)
    return [...new Set(this.phonetics.flatMap(pack =>
      Object.hasOwn(pack.pronunciations, term) ? pack.pronunciations[term] : [],
    ))]
  }

  syllables(word: string): number[] {
    return [...new Set(this.pronunciations(word).map(value => (value.match(/[012]/g) ?? []).length))]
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
