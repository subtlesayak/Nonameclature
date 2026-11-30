import { graphemes, normalize } from './text.ts'
import type { Random, Settings, WeightedDataset } from './types.ts'

const START = '\u0002'
const END = '\u0003'
const contextKey = (history: readonly string[], order: number) => order ? history.slice(-order).join('\u0001') : ''
type Counts = Map<string, number>
type Distribution = { tokens: string[]; cumulative: number[]; total: number }
type Contexts = Map<string, Distribution>

function model(words: readonly string[], order: number) {
  const contexts = new Map<string, Counts>()
  for (const word of words) {
    const tokens = graphemes(normalize(word))
    if (!tokens.length || tokens.length > 64 || /\p{Cc}/u.test(word)) continue
    const history = Array<string>(order).fill(START)
    for (const token of [...tokens, END]) {
      for (let length = 0; length <= order; length++) {
        const key = contextKey(history, length)
        const counts = contexts.get(key) ?? new Map<string, number>()
        counts.set(token, (counts.get(token) ?? 0) + 1)
        contexts.set(key, counts)
      }
      history.push(token)
    }
  }
  return contexts
}

function combine(corpora: readonly WeightedDataset[], order: number, mode: Settings['mix']) {
  if (mode === 'join') {
    const size = corpora.length ? Math.min(...corpora.map(({ dataset }) => dataset.words.length)) : 0
    const joined = Array.from({ length: size }, (_, i) => corpora.map(({ dataset }) => dataset.words[i]).join('_'))
    return model(joined, order)
  }
  if (mode === 'append') return model(corpora.flatMap(({ dataset }) => dataset.words), order)
  const combined = new Map<string, Counts>()
  const totalWeight = corpora.reduce((sum, { weight }) => sum + weight, 0)
  for (const { dataset, weight } of corpora) {
    for (const [context, counts] of model(dataset.words, order)) {
      const total = [...counts.values()].reduce((sum, amount) => sum + amount, 0)
      const mixed = combined.get(context) ?? new Map<string, number>()
      for (const [token, count] of counts) mixed.set(token, (mixed.get(token) ?? 0) + 100 * weight / totalWeight * count / total)
      combined.set(context, mixed)
    }
  }
  return combined
}

function compile(counts: Counts): Distribution {
  const tokens = [...counts.keys()].sort()
  let total = 0
  const cumulative = tokens.map(token => total += counts.get(token)!)
  return { tokens, cumulative, total }
}

function sample(distribution: Distribution, random: Random) {
  const target = random() * distribution.total
  let low = 0
  let high = distribution.tokens.length - 1
  while (low < high) {
    const middle = (low + high) >>> 1
    if (target < distribution.cumulative[middle]) high = middle
    else low = middle + 1
  }
  return distribution.tokens[low]
}

export function trainMarkov(corpora: readonly WeightedDataset[], settings: Pick<Settings, 'order' | 'prior' | 'backoff' | 'mix'>) {
  const order = Number.isFinite(settings.order) ? Math.max(1, Math.min(5, Math.trunc(settings.order))) : 2
  const prior = Number.isFinite(settings.prior) ? Math.max(0, Math.min(1, settings.prior)) : 0
  const active = corpora.filter(({ dataset, weight }) => dataset.words.length && Number.isFinite(weight) && weight > 0)
  const compiled: Contexts = new Map(
    [...combine(active, order, settings.mix)].map(([context, counts]) => [context, compile(counts)]),
  )
  const alphabet = compiled.get('')?.tokens ?? []
  return function generateWord(random: Random, max: number): string | undefined {
    const history = Array<string>(order).fill(START)
    const result: string[] = []
    const limit = Math.max(1, Math.min(64, max))
    for (let index = 0; index <= limit; index++) {
      let distribution: Distribution | undefined
      for (let level = order; level >= (settings.backoff ? 0 : order); level--) {
        distribution = compiled.get(contextKey(history, level))
        if (distribution) break
      }
      if (!distribution) return undefined
      // Additive smoothing is a mixture of the observed distribution and a uniform prior.
      const priorMass = prior * alphabet.length
      const noise = priorMass && random() * (distribution.total + priorMass) < priorMass
      const token = noise ? alphabet[Math.floor(random() * alphabet.length)] : sample(distribution, random)
      if (token === END) return result.join('') || undefined
      if (index === limit) return undefined
      result.push(token)
      history.push(token)
    }
    return undefined
  }
}
