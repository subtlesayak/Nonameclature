import type { WordEmbeddings } from '../lexical/embeddings.ts'
import { normalize, terms, unique } from './text.ts'
import type { Candidate, Settings } from './types.ts'

const stop = new Set('about across after all alone also and any are because being both can could does each for from had has have how into its made many more most name names only other our should some than that the their them these they this through two use used using want was what when where which while will with would you your'.split(' '))

function englishWords(value: string) {
  return terms(value.normalize('NFD').replace(/\p{M}/gu, ''))
    .filter(word => /^[a-z]{2,28}$/u.test(word) && !stop.has(word))
}

export type SemanticScorer = ((candidate: Candidate) => number | undefined) & { supportsMultilingual?: true }

export function createSemanticScorer(model: WordEmbeddings, settings: Settings,
  { multilingual = false }: { multilingual?: boolean } = {}): SemanticScorer | undefined {
  if (settings.method === 'family' || settings.semanticInfluence === 0) return
  if (multilingual) return multilingualScorer(model, settings)
  if (settings.vocabularyLanguage !== 'en') return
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
    return cosineSimilarity(vector, query)
  }
}

function cosineSimilarity(vector: Float32Array, query: Float32Array) {
  const cosine = vector.reduce((sum, value, i) => sum + value * query[i], 0)
  return Math.round(1000 * Math.max(-1, Math.min(1, cosine))) / 1000
}

function multilingualScorer(model: WordEmbeddings, settings: Settings): SemanticScorer | undefined {
  const anchors = unique(terms(settings.words)).slice(0, 24)
  const brief = unique(terms(settings.brief)).filter(word => !stop.has(word)).slice(0, 32)
  const query = model.encode([...brief, ...anchors, ...anchors])
  if (!query) return
  const supported = new Set(['en', 'hi', 'ml'])
  const score = (candidate: Candidate) => {
    const name = normalize(candidate.name)
    const language = candidate.evidence?.form?.language ?? (candidate.method === 'meaning' ? candidate.meanings?.[0]?.language : undefined)
    if (language && !supported.has(language)) return
    const form = [candidate.evidence?.form, ...(candidate.meanings ?? [])].find(value =>
      value && supported.has(value.language) && (!('match' in value) || value.match === 'exact')
      && [value.form, value.native, value.reading].some(spelling => spelling && normalize(spelling) === name))
    const surface = terms(candidate.name)
    const retained = unique(candidate.sources.flatMap(terms)).filter(word => word.length >= 3 && name.includes(word))
    const exactWords = form ? [...terms(form.native ?? form.form), ...terms(form.gloss).slice(0, 8)] : []
    const vector = model.encode([...surface, ...surface, ...exactWords, ...retained])
    return vector ? cosineSimilarity(vector, query) : undefined
  }
  return Object.assign(score, { supportsMultilingual: true as const })
}

function evidenceVisible(word: string, name: string) {
  const key = normalize(word).replace(/[^a-z]/gu, '')
  return key.length >= 3 && name.includes(key)
}
