import { graphemes, normalize, pick, unique } from './text.ts'
import type { Random, Settings, WeightedDataset } from './types.ts'

export const maxNameParts = 8
const START = '\u0002'
const END = '\u0003'
const contextKey = (history: readonly string[], order: number) => order ? history.slice(-order).join('\u0001') : ''
type Counts = Map<string, number>
type Distribution = { tokens: string[]; cumulative: number[]; total: number }
type Contexts = Map<string, Distribution>
type Corpus = { words: readonly string[]; weight: number; english: boolean }
type MarkovSettings = Pick<Settings, 'order' | 'prior' | 'backoff' | 'mix'> & Partial<Pick<Settings, 'mode'>>
const observesRowLength = ({ mode, mix }: MarkovSettings) => mix !== 'join' && (mode === 'Person' || mode === 'Place')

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

function makeSampler(compiled: Contexts, order: number, prior: number, backoff: boolean, english: boolean,
  englishTransitions?: Map<string, Counts>, otherTransitions?: Map<string, Counts>) {
  const alphabet = compiled.get('')?.tokens ?? []
  function context(history: readonly string[]) {
    for (let level = order; level >= (backoff ? 0 : order); level--) {
      const key = contextKey(history, level)
      if (compiled.has(key)) return key
    }
  }
  return function generatePart(random: Random, limit: number, prefix: readonly string[] = []) {
    if (prefix.length > limit) return undefined
    const history = Array<string>(order).fill(START)
    const result = [...prefix]
    let englishPaths = english
    let distinctEnglish = false
    // Use the selected context as spelling evidence. The sampler still uses the combined distribution.
    function observe(key: string | undefined, token: string) {
      if (!englishPaths) return
      if (key === undefined) { englishPaths = false; return }
      englishPaths = englishTransitions ? !!englishTransitions.get(key)?.has(token)
        : !!compiled.get(key)?.tokens.includes(token)
      if (englishPaths && !otherTransitions?.get(key)?.has(token)) distinctEnglish = true
    }
    for (const token of prefix) {
      if (englishPaths) observe(context(history), token)
      history.push(token)
    }
    for (let index = prefix.length; index <= limit; index++) {
      const key = context(history)
      if (key === undefined) return undefined
      const distribution = compiled.get(key)!
      // Additive smoothing is a mixture of the observed distribution and a uniform prior.
      const priorMass = prior * alphabet.length
      const noise = priorMass && random() * (distribution.total + priorMass) < priorMass
      const token = noise ? alphabet[Math.floor(random() * alphabet.length)] : sample(distribution, random)
      observe(key, token)
      if (token === END) return result.length
        ? { text: result.join(''), length: result.length, englishSupported: englishPaths && distinctEnglish } : undefined
      if (index === limit) return undefined
      result.push(token)
      history.push(token)
    }
    return undefined
  }
}

function toRows(corpora: readonly WeightedDataset[], mix: Settings['mix']): Corpus[] {
  const active = corpora.filter(({ dataset, weight }) => dataset.words.length && Number.isFinite(weight) && weight > 0)
  if (mix !== 'join' || active.length < 2) return active.map(({ dataset, weight }) =>
    ({ words: dataset.words, weight, english: dataset.language === 'en' }))
  const size = Math.min(...active.map(({ dataset }) => dataset.words.length))
  const words = Array.from({ length: size }, (_, i) => active.map(({ dataset }) => dataset.words[i]).join('_'))
    .filter(word => word.split('_', maxNameParts + 1).length <= maxNameParts)
  if (!words.length) throw new Error(`Join by position supports up to ${maxNameParts} parts per training row. Include fewer corpora or choose Weighted or Append words.`)
  return [{ words, weight: 1, english: active.every(({ dataset }) => dataset.language === 'en') }]
}

export function markovTrainingRows(corpora: readonly WeightedDataset[], mix: Settings['mix']) {
  return toRows(corpora, mix).flatMap(({ words }) => words)
}

export function trainMarkov(corpora: readonly WeightedDataset[], settings: MarkovSettings,
  guidance: readonly string[] = []) {
  const order = Number.isFinite(settings.order) ? Math.max(1, Math.min(5, Math.trunc(settings.order))) : 2
  const prior = Number.isFinite(settings.prior) ? Math.max(0, Math.min(1, settings.prior)) : 0
  const columns: Corpus[][] = []
  const rowLengths: Counts | undefined = observesRowLength(settings) ? new Map() : undefined
  for (const { words, weight, english } of toRows(corpora, settings.mix)) {
    const positions: string[][] = []
    const rowWeight = settings.mix === 'weighted' ? weight / words.length : 1
    for (const word of words) {
      const parts = word.split('_')
      if (parts.length > maxNameParts) continue
      if (rowLengths && parts.every(Boolean)) {
        const length = String(parts.length)
        rowLengths.set(length, (rowLengths.get(length) ?? 0) + rowWeight)
      }
      parts.forEach((part, index) => {
        if (part) (positions[index] ??= []).push(part)
      })
    }
    positions.forEach((parts, index) => (columns[index] ??= []).push({ words: parts, weight, english }))
  }
  if (guidance.length && !columns[0]) columns[0] = []
  const isGuidedJoin = settings.mix === 'join' && guidance.length > 0 && columns.length > 1
  const samplers = columns.filter(Boolean).map((column, index) => {
    const contexts = combine(column, order, settings.mix === 'weighted')
    const english = column.filter(corpus => corpus.english)
    const other = column.filter(corpus => !corpus.english).flatMap(corpus => corpus.words)
    if (index === 0) other.push(...guidance)
    const mixed = english.length > 0 && other.length > 0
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
    const englishTransitions = mixed ? model(english.flatMap(corpus => corpus.words), order) : undefined
    const otherTransitions = mixed ? model(other, order) : undefined
    return {
      sample: makeSampler(compiled, order, prior, settings.backoff, english.length > 0, englishTransitions, otherTransitions),
      fallbacks, minimum,
    }
  })
  // A few multi-part place names should not force every result to have the longest row's shape.
  const lengths = rowLengths?.size ? compile(rowLengths) : undefined
  let requiredTail = 0
  const reserved = samplers.map(() => 0)
  for (let i = samplers.length - 1; i >= 0; i--) {
    reserved[i] = requiredTail
    requiredTail += samplers[i].minimum
  }
  function sampleName(random: Random, max: number, prefix?: readonly string[], requestedParts?: Settings['markovParts']) {
    if (!Number.isFinite(max) || max < 1 || !samplers.length) return undefined
    const partsToSample = requestedParts ?? (lengths ? Number(lengths.tokens.length === 1 ? lengths.tokens[0] : sample(lengths, random)) : samplers.length)
    let remaining = Math.min(64, Math.trunc(max)) - (partsToSample - 1)
    const guided = isGuidedJoin && !!prefix?.length && partsToSample === samplers.length
    const parts: string[] = []
    let englishSupported = true
    for (let index = 0; index < partsToSample; index++) {
      const limit = remaining - (guided ? reserved[index] : partsToSample - index - 1)
      if (limit < 1) return undefined
      const sampler = samplers[index] ?? samplers[0]
      const start = index === 0 ? prefix : undefined
      let part = sampler.sample(random, limit, start)
      if (guided && (!part || part.length < sampler.minimum)) {
        if (start && start.length <= limit) part = { text: start.join(''), length: start.length, englishSupported: false }
        else {
          // Clip an observed word from this position if a complete one will not fit.
          const source = pick(sampler.fallbacks.filter(item => item.length <= limit), random) ?? pick(sampler.fallbacks, random)
          if (source) part = { text: source.letters.slice(0, limit).join(''), length: Math.min(source.length, limit), englishSupported: false }
        }
      }
      if (!part || requestedParts && /[\s_]/u.test(part.text)) return undefined
      parts.push(part.text)
      englishSupported &&= part.englishSupported
      remaining -= part.length
    }
    return { name: parts.join(' '), englishSupported }
  }
  return Object.assign((random: Random, max: number, prefix?: readonly string[]) => sampleName(random, max, prefix)?.name, {
    sampleName,
    prefixBudget: (max: number) => isGuidedJoin ? max - (samplers.length - 1) - reserved[0] : max - 1,
  })
}

export class MarkovModelCache {
  private readonly models = new Map<string, ReturnType<typeof trainMarkov>>()

  get(corpora: readonly WeightedDataset[], settings: MarkovSettings, guidance: readonly string[] = []) {
    const key = JSON.stringify([settings.order, settings.prior, settings.backoff, settings.mix, observesRowLength(settings),
      corpora.map(({ weight, dataset }) => [weight, dataset.language, dataset.words]), guidance])
    const cached = this.models.get(key)
    if (cached) this.models.delete(key)
    const model = cached ?? trainMarkov(corpora, settings, guidance)
    this.models.set(key, model)
    if (this.models.size > 3) this.models.delete(this.models.keys().next().value!)
    return model
  }
}
