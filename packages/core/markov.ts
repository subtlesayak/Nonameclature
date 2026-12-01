import { graphemes, normalize, pick, unique } from './text.ts'
import type { Random, Settings, WeightedDataset } from './types.ts'

export const maxNameParts = 8
const START = '\u0002'
const END = '\u0003'
const contextKey = (history: readonly string[], order: number) => order ? history.slice(-order).join('\u0001') : ''
type Counts = Map<string, number>
type Distribution = { tokens: string[]; cumulative: number[]; total: number }
type Contexts = Map<string, Distribution>
type Corpus = { words: readonly string[]; weight: number }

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

function combine(corpora: readonly Corpus[], order: number, weighted: boolean) {
  if (!weighted) return model(corpora.flatMap(({ words }) => words), order)
  const combined = new Map<string, Counts>()
  const totalWeight = corpora.reduce((sum, { weight }) => sum + weight, 0)
  for (const { words, weight } of corpora) {
    for (const [context, counts] of model(words, order)) {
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

function makeSampler(compiled: Contexts, order: number, prior: number, backoff: boolean) {
  const alphabet = compiled.get('')?.tokens ?? []
  return function generatePart(random: Random, limit: number, prefix: readonly string[] = []) {
    if (prefix.length > limit) return undefined
    const history = [...Array<string>(order).fill(START), ...prefix]
    const result = [...prefix]
    for (let index = prefix.length; index <= limit; index++) {
      let distribution: Distribution | undefined
      for (let level = order; level >= (backoff ? 0 : order); level--) {
        distribution = compiled.get(contextKey(history, level))
        if (distribution) break
      }
      if (!distribution) return undefined
      // Additive smoothing is a mixture of the observed distribution and a uniform prior.
      const priorMass = prior * alphabet.length
      const noise = priorMass && random() * (distribution.total + priorMass) < priorMass
      const token = noise ? alphabet[Math.floor(random() * alphabet.length)] : sample(distribution, random)
      if (token === END) return result.length ? { text: result.join(''), length: result.length } : undefined
      if (index === limit) return undefined
      result.push(token)
      history.push(token)
    }
    return undefined
  }
}

function toRows(corpora: readonly WeightedDataset[], mix: Settings['mix']): Corpus[] {
  const active = corpora.filter(({ dataset, weight }) => dataset.words.length && Number.isFinite(weight) && weight > 0)
  if (mix !== 'join' || active.length < 2) return active.map(({ dataset, weight }) => ({ words: dataset.words, weight }))
  const size = Math.min(...active.map(({ dataset }) => dataset.words.length))
  const words = Array.from({ length: size }, (_, i) => active.map(({ dataset }) => dataset.words[i]).join('_'))
    .filter(word => word.split('_', maxNameParts + 1).length <= maxNameParts)
  if (!words.length) throw new Error(`Join by position supports up to ${maxNameParts} parts per training row. Include fewer corpora or choose Weighted or Append words.`)
  return [{ words, weight: 1 }]
}

export function markovTrainingRows(corpora: readonly WeightedDataset[], mix: Settings['mix']) {
  return toRows(corpora, mix).flatMap(({ words }) => words)
}

export function trainMarkov(corpora: readonly WeightedDataset[], settings: Pick<Settings, 'order' | 'prior' | 'backoff' | 'mix'>,
  guidance: readonly string[] = []) {
  const order = Number.isFinite(settings.order) ? Math.max(1, Math.min(5, Math.trunc(settings.order))) : 2
  const prior = Number.isFinite(settings.prior) ? Math.max(0, Math.min(1, settings.prior)) : 0
  const columns: Corpus[][] = []
  for (const { words, weight } of toRows(corpora, settings.mix)) {
    const positions: string[][] = []
    for (const word of words) {
      const parts = word.split('_')
      if (parts.length > maxNameParts) continue
      parts.forEach((part, index) => {
        if (part) (positions[index] ??= []).push(part)
      })
    }
    positions.forEach((parts, index) => (columns[index] ??= []).push({ words: parts, weight }))
  }
  if (guidance.length && !columns[0]) columns[0] = []
  const isGuidedJoin = settings.mix === 'join' && guidance.length > 0 && columns.length > 1
  const samplers = columns.filter(Boolean).map((column, index) => {
    const contexts = combine(column, order, settings.mix === 'weighted')
    if (index === 0 && guidance.length) {
      for (const [context, observed] of model(guidance, order)) {
        const counts = contexts.get(context) ?? new Map<string, number>()
        const baseTotal = [...counts.values()].reduce((sum, count) => sum + count, 0)
        const observedTotal = [...observed.values()].reduce((sum, count) => sum + count, 0)
        const weight = (baseTotal ? baseTotal * .75 : 12) / observedTotal
        for (const [token, count] of observed) counts.set(token, (counts.get(token) ?? 0) + count * weight)
        contexts.set(context, counts)
      }
    }
    const compiled = new Map([...contexts].map(([context, counts]) => [context, compile(counts)]))
    const fallbacks = isGuidedJoin && index > 0
      ? unique(column.flatMap(({ words }) => words).map(normalize)).map(text => ({ text, letters: graphemes(text) }))
        .map(row => ({ ...row, length: row.letters.length }))
        .filter(item => item.length > 0 && item.length <= 64).sort((a, b) => a.length - b.length)
      : []
    const minimum = Math.min(3, fallbacks[0]?.length ?? 1)
    return { sample: makeSampler(compiled, order, prior, settings.backoff), fallbacks, minimum }
  })
  let requiredTail = 0
  const reserved = samplers.map(() => 0)
  for (let i = samplers.length - 1; i >= 0; i--) {
    reserved[i] = requiredTail
    requiredTail += samplers[i].minimum
  }
  function sampleName(random: Random, max: number, prefix?: readonly string[]) {
    if (!Number.isFinite(max) || max < 1 || !samplers.length) return undefined
    let remaining = Math.min(64, Math.trunc(max)) - (samplers.length - 1)
    const guided = isGuidedJoin && !!prefix?.length
    const parts: string[] = []
    for (let index = 0; index < samplers.length; index++) {
      const limit = remaining - (guided ? reserved[index] : samplers.length - index - 1)
      if (limit < 1) return undefined
      const sampler = samplers[index]
      const start = index === 0 ? prefix : undefined
      let part = sampler.sample(random, limit, start)
      if (guided && (!part || part.length < sampler.minimum)) {
        if (start && start.length <= limit) part = { text: start.join(''), length: start.length }
        else {
          // Clip an observed word from this position if a complete one will not fit.
          const source = pick(sampler.fallbacks.filter(item => item.length <= limit), random) ?? pick(sampler.fallbacks, random)
          if (source) part = { text: source.letters.slice(0, limit).join(''), length: Math.min(source.length, limit) }
        }
      }
      if (!part) return undefined
      parts.push(part.text)
      remaining -= part.length
    }
    return parts.join(' ')
  }
  return Object.assign(sampleName, {
    prefixBudget: (max: number) => isGuidedJoin ? max - (samplers.length - 1) - reserved[0] : max - 1,
  })
}

export class MarkovModelCache {
  private readonly models = new Map<string, ReturnType<typeof trainMarkov>>()

  get(corpora: readonly WeightedDataset[], settings: Pick<Settings, 'order' | 'prior' | 'backoff' | 'mix'>, guidance: readonly string[] = []) {
    const key = JSON.stringify([settings.order, settings.prior, settings.backoff, settings.mix,
      corpora.map(({ weight, dataset }) => [weight, dataset.words]), guidance])
    const cached = this.models.get(key)
    if (cached) this.models.delete(key)
    const model = cached ?? trainMarkov(corpora, settings, guidance)
    this.models.set(key, model)
    if (this.models.size > 3) this.models.delete(this.models.keys().next().value!)
    return model
  }
}
