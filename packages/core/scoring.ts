import type { LexicalIndex } from '../lexical/index.ts'
import type { LexicalMatch } from '../lexical/types.ts'
import type { SemanticScorer } from './semantic.ts'
import { estimateSyllables, graphemes, normalize, similarity } from './text.ts'
import type { Candidate, Result, Scores, Settings } from './types.ts'

const clamp = (score: number) => Math.min(100, Math.max(0, Math.round(score)))

function sourceRetention(name: string, term: readonly string[]) {
  const longest = term.length - 1
  const minimum = Math.max(3, Math.ceil(term.length / 2))
  for (let size = longest; size >= minimum; size--) {
    if (name.includes(term.slice(0, size).join('')) || name.includes(term.slice(-size).join(''))) return size / term.length
  }
  return 0
}

export function makeScorer(topics: readonly string[], corpus: readonly string[], settings: Settings,
  { lexical, matches = [], semantic }: { lexical?: LexicalIndex; matches?: readonly LexicalMatch[]; semantic?: SemanticScorer } = {}) {
  const exact = new Set(corpus.map(normalize))
  const words = [...exact]
  const sampleCount = Math.min(words.length, 320)
  const corpusSamples = Array.from({ length: sampleCount }, (_, index) => graphemes(words[Math.floor(index * words.length / sampleCount)]))
  const topicSamples = topics.map(term => ({ term, letters: graphemes(term) }))
  const relatedTopics = new Map(matches.map(match => [match.word, match.weight]))
  return (candidate: Candidate): Result => {
    const name = normalize(candidate.name)
    const letters = graphemes(name)
    const sourceForm = candidate.evidence?.form
    const discoveredLanguage = candidate.method === 'meaning' ? candidate.meanings?.[0]?.language : undefined
    const otherLanguage = (discoveredLanguage !== undefined && discoveredLanguage !== 'en') || !!sourceForm && (sourceForm.language !== 'en'
      || (!!sourceForm.origin && normalize(sourceForm.origin.form) === name && name !== sourceForm.form))
    const pronunciations = otherLanguage ? [] : lexical?.pronunciations(name).slice(0, 3) ?? []
    const syllables = pronunciations.length ? (pronunciations[0].match(/[012]/g) ?? []).length : estimateSyllables(name)
    const plain = name.normalize('NFD').replace(/\p{M}/gu, '')
    const latin = /^[a-z '_’-]+$/u.test(plain)
    const awkward = (plain.match(/[^aeiouy '_’-]{4,}|[aeiouy]{4,}|(.)\1\1/g) ?? []).length
    const difficultSuffix = /(?<![aeiouy])(?:hip|que|llax)(?=[ _]|$)/u.test(plain)
    const semanticMatch = [name, ...candidate.sources.map(normalize)].reduce((best, word) => {
      const relation = relatedTopics.get(word) ?? 0
      return Math.max(best, (name.includes(word) ? .85 : .66) * relation)
    }, 0)
    const strongestTopic = topicSamples.reduce((best, { term, letters: tokens }) => {
      const related = candidate.sources.some(source => normalize(source) === term)
      if ((lexical || candidate.method === 'markov') && related) {
        const carried = name.includes(term) ? 1 : .94 * sourceRetention(name, tokens)
        return Math.max(best, carried, similarity(letters, tokens))
      }
      return Math.max(best, related || name.includes(term) ? 1 : similarity(letters, tokens))
    }, semanticMatch)
    const nearestCorpus = exact.has(name) ? 1 : corpusSamples.reduce((best, tokens) => {
      if (1 - Math.abs(letters.length - tokens.length) / Math.max(letters.length, tokens.length, 1) <= best) return best
      return Math.max(best, similarity(letters, tokens))
    }, 0)
    const targetLength = settings.mode === 'Username' ? 7 : settings.mode === 'Fantasy' ? 9 : 8
    const pronunciation = otherLanguage ? null : pronunciations.length ? clamp(98 - 7 * Math.max(0, syllables - 3))
      : latin && candidate.method !== 'dna' ? clamp(98 - 20 * awkward - (difficultSuffix ? 10 : 0) - 9 * Math.max(0, syllables - 3) - (syllables === 1 && letters.length > 7 ? 14 : 0)) : null
    const semanticSimilarity = otherLanguage ? undefined : semantic?.(candidate)
    const adjustment = semanticSimilarity === undefined ? 0 : Math.max(-12, Math.min(12, 32 * (semanticSimilarity - .38)))
    const retention = 35 + 2 * Math.min(letters.length, 8) - 7 * Math.max(0, letters.length - 9)
    const scores: Scores = {
      relevance: clamp((topicSamples.length ? 28 + 69 * strongestTopic + (candidate.method === 'wordplay' ? 6 : 0) : 65) + adjustment),
      pronunciation,
      novelty: clamp(100 * (1 - nearestCorpus)),
      brevity: clamp(100 - 7 * Math.abs(letters.length - targetLength)),
      memorability: pronunciation === null ? clamp(retention / .54)
        : clamp(0.46 * pronunciation + 35 + 2 * Math.min(letters.length, 8) - 7 * Math.max(0, letters.length - 9)),
    }
    const keys = (Object.keys(scores) as (keyof Scores)[]).filter(key => scores[key] !== null)
    const totalWeights = keys.reduce((sum, key) => sum + settings.ranking[key], 0)
    const score = clamp(keys.reduce((sum, key) => sum + scores[key]!
      * (totalWeights > 0 ? settings.ranking[key] / totalWeights : 1 / keys.length), 0))
    return { ...candidate, scores, score, ...(pronunciations.length ? { pronunciations } : {}),
      ...(semanticSimilarity === undefined ? {} : { semanticSimilarity }) }
  }
}
