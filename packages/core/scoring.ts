import type { LexicalIndex } from '../lexical/index.ts'
import type { LexicalMatch } from '../lexical/types.ts'
import { CorpusSimilarity } from './corpus-similarity.ts'
import { readingGuide } from './reading-guide.ts'
import type { SemanticScorer } from './semantic.ts'
import { estimateSyllables, graphemes, normalize, similarity } from './text.ts'
import type { Candidate, Result, Scores, Settings } from './types.ts'

const clamp = (score: number) => Math.min(100, Math.max(0, Math.round(score)))
const targetLengths: Record<Settings['mode'], number> = { Brand: 8, Project: 8, Username: 7, Fantasy: 9, Person: 7, Place: 10 }

function memorability(name: string, length: number, syllables: number, awkward: number, supportsEnglish: boolean) {
  const parts = name.split(/[\s_'’-]+/u).filter(Boolean)
  const letters = parts.flatMap(graphemes)
  const base = 86 - 4 * Math.max(0, length - 9) - 7 * Math.max(0, parts.length - 2)
  const repeated = letters.length >= 5 && new Set(letters).size / letters.length < .48 ? 9 : 0
  const rhythm = supportsEnglish ? 7 * Math.max(0, syllables - 3) + 10 * awkward : 0
  const echo = parts.length === 2 && (parts[0][0] === parts[1][0] && parts[0] !== parts[1]) ? 5 : 0
  return clamp(base - repeated - rhythm + echo)
}

function sourceRetention(name: string, term: readonly string[]) {
  const longest = term.length - 1
  const minimum = Math.max(3, Math.ceil(term.length / 2))
  for (let size = longest; size >= minimum; size--) {
    if (name.includes(term.slice(0, size).join('')) || name.includes(term.slice(-size).join(''))) return size / term.length
  }
  return 0
}

export function makeScorer(topics: readonly string[], corpus: readonly string[], settings: Settings,
  { lexical, matches = [], semantic }: {
    lexical?: LexicalIndex; matches?: readonly LexicalMatch[]; semantic?: SemanticScorer
  } = {}) {
  const corpusIndex = new CorpusSimilarity(corpus)
  const topicSamples = topics.map(term => ({ term, letters: graphemes(term) }))
  const relatedTopics = new Map(matches.map(match => [match.word, match.weight]))
  return (candidate: Candidate, assumeEnglish = true): Result => {
    const name = normalize(candidate.name)
    const letters = graphemes(name)
    const sourceForm = candidate.evidence?.form
    const discoveredLanguage = candidate.method === 'meaning' ? candidate.meanings?.[0]?.language : undefined
    const otherLanguage = !assumeEnglish || (discoveredLanguage !== undefined && discoveredLanguage !== 'en') || !!sourceForm && (sourceForm.language !== 'en'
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
    const nearestCorpus = corpusIndex.nearest(name, letters)
    const guide = readingGuide(candidate)
    const targetLength = targetLengths[settings.mode]
    const pronunciation = otherLanguage ? null : pronunciations.length ? clamp(98 - 7 * Math.max(0, syllables - 3))
      : latin && candidate.method !== 'dna' ? clamp(98 - 20 * awkward - (difficultSuffix ? 10 : 0) - 9 * Math.max(0, syllables - 3) - (syllables === 1 && letters.length > 7 ? 14 : 0)) : null
    const semanticSimilarity = settings.semanticInfluence === 0 || (otherLanguage && !semantic?.supportsMultilingual)
      ? undefined : semantic?.(candidate)
    const adjustment = semanticSimilarity === undefined ? 0
      : Math.max(-12, Math.min(12, 32 * (semanticSimilarity - .38))) * (settings.semanticInfluence / 50)
    const scores: Scores = {
      relevance: clamp((topicSamples.length ? 28 + 69 * strongestTopic + (candidate.method === 'wordplay' ? 6 : 0) : 65) + adjustment),
      pronunciation,
      novelty: clamp(100 * (1 - nearestCorpus)),
      brevity: clamp(100 - 7 * Math.abs(letters.length - targetLength)),
      memorability: memorability(name, letters.length, syllables, awkward, pronunciation !== null),
    }
    const keys = (Object.keys(scores) as (keyof Scores)[]).filter(key => scores[key] !== null)
    const totalWeights = keys.reduce((sum, key) => sum + settings.ranking[key], 0)
    const score = clamp(keys.reduce((sum, key) => sum + scores[key]!
      * (totalWeights > 0 ? settings.ranking[key] / totalWeights : 1 / keys.length), 0))
    return { ...candidate, scores, score, ...(pronunciations.length ? { pronunciations } : {}),
      ...(guide ? { readingGuide: guide } : {}),
      ...(semanticSimilarity === undefined ? {} : { semanticSimilarity }) }
  }
}
