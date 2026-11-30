import { estimateSyllables, graphemes, normalize, similarity } from './text.ts'
import type { Candidate, Result, Scores, Settings } from './types.ts'

const clamp = (score: number) => Math.min(100, Math.max(0, Math.round(score)))

export function makeScorer(topics: readonly string[], corpus: readonly string[], settings: Settings) {
  const exact = new Set(corpus.map(normalize))
  const words = [...exact]
  const sampleCount = Math.min(words.length, 320)
  const corpusSamples = Array.from({ length: sampleCount }, (_, index) => graphemes(words[Math.floor(index * words.length / sampleCount)]))
  const topicSamples = topics.map(term => ({ term, letters: graphemes(term) }))
  const totalWeights = Object.values(settings.ranking).reduce((a, b) => a + b, 0)
  return (candidate: Candidate): Result => {
    const name = normalize(candidate.name)
    const letters = graphemes(name)
    const syllables = estimateSyllables(name)
    const plain = name.normalize('NFD').replace(/\p{M}/gu, '')
    const latin = /^[a-z '_’-]+$/u.test(plain)
    const awkward = (plain.match(/[^aeiouy '_’-]{4,}|[aeiouy]{4,}|(.)\1\1/g) ?? []).length
    const difficultSuffix = /(?<![aeiouy])(?:hip|que|llax)(?=[ _]|$)/u.test(plain)
    const strongestTopic = topicSamples.reduce((best, { term, letters: tokens }) => {
      const related = candidate.sources.some(source => normalize(source) === term)
      return Math.max(best, related || name.includes(term) ? 1 : similarity(letters, tokens))
    }, 0)
    const nearestCorpus = exact.has(name) ? 1 : corpusSamples.reduce((best, tokens) => {
      if (1 - Math.abs(letters.length - tokens.length) / Math.max(letters.length, tokens.length, 1) <= best) return best
      return Math.max(best, similarity(letters, tokens))
    }, 0)
    const targetLength = settings.mode === 'Username' ? 7 : settings.mode === 'Fantasy' ? 9 : 8
    const pronunciation = latin ? clamp(98 - 20 * awkward - (difficultSuffix ? 10 : 0) - 9 * Math.max(0, syllables - 3) - (syllables === 1 && letters.length > 7 ? 14 : 0)) : 65
    const scores: Scores = {
      relevance: topicSamples.length ? clamp(28 + 69 * strongestTopic + (candidate.method === 'wordplay' ? 6 : 0)) : 65,
      pronunciation,
      novelty: clamp(100 * (1 - nearestCorpus)),
      brevity: clamp(100 - 7 * Math.abs(letters.length - targetLength)),
      memorability: clamp(0.46 * pronunciation + 35 + 2 * Math.min(letters.length, 8) - 7 * Math.max(0, letters.length - 9)),
    }
    const weight = (key: keyof Scores) => totalWeights > 0 ? settings.ranking[key] / totalWeights : 0.2
    const score = clamp((Object.keys(scores) as (keyof Scores)[]).reduce((sum, key) => sum + scores[key] * weight(key), 0))
    return { ...candidate, scores, score }
  }
}
