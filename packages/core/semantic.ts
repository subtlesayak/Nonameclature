import type { WordEmbeddings } from '../lexical/embeddings.ts'
import { normalize, terms, unique } from './text.ts'
import type { Candidate, Settings } from './types.ts'

const stop = new Set('about across after all alone also and any are because being both can could does each for from had has have how into its made many more most name names only other our should some than that the their them these they this through two use used using want was what when where which while will with would you your'.split(' '))

function englishWords(value: string) {
  return terms(value.normalize('NFD').replace(/\p{M}/gu, ''))
    .filter(word => /^[a-z]{2,28}$/u.test(word) && !stop.has(word))
}

export type SemanticScorer = (candidate: Candidate) => number | undefined

export function createSemanticScorer(model: WordEmbeddings, settings: Settings): SemanticScorer | undefined {
  if (settings.vocabularyLanguage !== 'en' || settings.method === 'family' || settings.semanticInfluence === 0) return
  const anchors = unique(englishWords(settings.words)).slice(0, 24)
  const brief = unique(englishWords(settings.brief)).slice(0, 32)
  const query = model.encode([...brief, ...anchors, ...anchors])
  if (!query) return
  return candidate => {
    if (candidate.evidence?.form && candidate.evidence.form.language !== 'en') return
    const surface = englishWords(candidate.name)
    const visibleName = normalize(candidate.name).normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z]/gu, '')
    if (!visibleName) return
    const retained = unique(candidate.sources.flatMap(englishWords)).filter(word => {
      const size = Math.max(3, Math.ceil(word.length * .6))
      return visibleName.includes(word) || visibleName.includes(word.slice(0, size)) || visibleName.includes(word.slice(-size))
    })
    const evidence = candidate.evidence && evidenceVisible(candidate.evidence.word, visibleName)
      ? englishWords(candidate.evidence.gloss).slice(0, 8) : []
    const vector = model.encode([...surface, ...surface, ...retained, ...evidence])
    if (!vector) return
    const cosine = vector.reduce((sum, value, i) => sum + value * query[i], 0)
    return Math.round(1000 * Math.max(-1, Math.min(1, cosine))) / 1000
  }
}

function evidenceVisible(word: string, name: string) {
  const key = normalize(word).replace(/[^a-z]/gu, '')
  return key.length >= 3 && name.includes(key)
}
