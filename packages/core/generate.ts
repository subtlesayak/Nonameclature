import type { LexicalIndex } from '../lexical/index.ts'
import { createEngines, inspiration, mutateName } from './engines.ts'
import { familyProposals } from './family.ts'
import { markovTrainingRows, trainMarkov, type MarkovModelCache } from './markov.ts'
import { discoveryCandidates } from './meanings.ts'
import { nameDnaProposals, nameDnaStyleWeight, type NameDnaInput } from './name-dna.ts'
import { readingGuide } from './reading-guide.ts'
import { makeScorer } from './scoring.ts'
import type { SemanticScorer } from './semantic.ts'
import { estimateSyllables, graphemes, normalize, pick, seededRandom, similarity, titleCase, unique } from './text.ts'
import { defaultSettings, methods, namingModes, type Candidate, type Dataset, type Engine, type Mode, type Result, type Settings, type WeightedDataset, type WordplayMode, type WordplayTechnique } from './types.ts'
import { wordplayProposals } from './wordplay.ts'

const tones = ['Clever & playful', 'Clean & direct', 'Elegant & warm', 'Bold & unusual'] as const
const mixes = ['weighted', 'append', 'join'] as const
const range = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback
const string = (value: unknown, fallback: string, max: number) => typeof value === 'string' ? value.slice(0, max) : fallback
const option = <T extends string>(values: readonly T[], value: unknown, fallback: T) =>
  values.includes(value as T) ? value as T : fallback
const canonicalName = (name: string, mode: Mode) => normalize(name).replace(/[\s_]+/gu, mode === 'Username' ? '_' : ' ')
const displayName = (name: string, mode: Mode) => mode === 'Username' ? name : name.split(' ').map(titleCase).join(' ')

export function sanitizeSettings(value: unknown): Settings {
  const raw = (value && typeof value === 'object' ? value : {}) as Partial<Settings>
  const d = defaultSettings
  const min = Math.trunc(range(raw.min, d.min, 1, 40))
  const ranking = { ...d.ranking }
  for (const key of Object.keys(ranking) as (keyof typeof ranking)[]) ranking[key] = range(raw.ranking?.[key], d.ranking[key], 0, 100)
  return {
    brief: string(raw.brief, d.brief, 1500), words: string(raw.words, d.words, 600),
    seed: string(raw.seed, d.seed, 120), mode: option(namingModes, raw.mode, d.mode), tone: option(tones, raw.tone, d.tone),
    method: option(methods, raw.method, d.method), mix: option(mixes, raw.mix, d.mix), ranking,
    ...(raw.markovParts === 1 || raw.markovParts === 2 ? { markovParts: raw.markovParts } : {}),
    vocabularyLanguage: typeof raw.vocabularyLanguage === 'string' && /^[a-z]{2,3}$/u.test(raw.vocabularyLanguage)
      ? raw.vocabularyLanguage : d.vocabularyLanguage,
    vocabularyScript: raw.vocabularyScript === 'native' ? 'native' : d.vocabularyScript,
    meaningLanguage: typeof raw.meaningLanguage === 'string' && /^[a-z]{2,3}$/u.test(raw.meaningLanguage)
      ? raw.meaningLanguage : d.meaningLanguage,
    count: Math.trunc(range(raw.count, d.count, 1, 48)), timeLimit: range(raw.timeLimit, d.timeLimit, 1, 20),
    order: Math.trunc(range(raw.order, d.order, 1, 5)),
    prior: range(raw.prior, d.prior, 0, 1), backoff: typeof raw.backoff === 'boolean' ? raw.backoff : d.backoff,
    min, max: Math.trunc(range(raw.max, Math.max(d.max, min), min, 48)),
    starts: string(raw.starts, d.starts, 48), ends: string(raw.ends, d.ends, 48),
    includes: string(raw.includes, d.includes, 48), excludes: string(raw.excludes, d.excludes, 48),
    regex: string(raw.regex, d.regex, 120), target: string(raw.target, d.target, 48),
    novelty: range(raw.novelty, d.novelty, 0, 100), similarity: range(raw.similarity, d.similarity, 0, 100),
    syllables: Math.trunc(range(raw.syllables, d.syllables, 0, 6)),
    semanticInfluence: range(raw.semanticInfluence, d.semanticInfluence, 0, 100),
  }
}

export function nameConstraints(settings: Settings, lexical?: LexicalIndex, englishMarkov = true) {
  let regex: RegExp | undefined
  try {
    if (settings.regex) regex = new RegExp(settings.regex, 'iu')
  } catch {
    throw new Error('Enter a valid regular expression in Advanced controls.')
  }
  const prefix = canonicalName(settings.starts, settings.mode)
  const suffix = canonicalName(settings.ends, settings.mode)
  const include = canonicalName(settings.includes, settings.mode)
  const exclude = canonicalName(settings.excludes, settings.mode)
  const target = graphemes(canonicalName(settings.target, settings.mode))
  return (candidate: string, evidence?: Candidate, allowMarkovEstimate = englishMarkov) => {
    const name = canonicalName(candidate, settings.mode)
    const tokens = graphemes(name)
    const matches = tokens.length >= settings.min && tokens.length <= settings.max
      && name.startsWith(prefix) && name.endsWith(suffix) && name.includes(include)
      && (!exclude || !name.includes(exclude)) && (!regex || regex.test(name))
      && (!target.length || 100 * similarity(tokens, target) >= settings.similarity)
    if (!matches || !settings.syllables) return matches
    if (evidence) {
      const guide = readingGuide(evidence)
      if (guide) return guide.kind === 'syllable' && guide.units.length === settings.syllables
      const language = evidence.method === 'meaning' ? evidence.meanings?.[0]?.language : evidence.evidence?.form?.language
      if ((language && language !== 'en') || (evidence.method === 'markov' && !allowMarkovEstimate)) return false
    }
    const known = lexical?.syllables(name)
    return known?.length ? known.includes(settings.syllables) : estimateSyllables(name) === settings.syllables
  }
}

const hybridMethods: Record<Settings['mode'], Exclude<Engine, 'family' | 'meaning' | 'dna'>[]> = {
  Brand: ['blend', 'wordplay', 'markov', 'roots', 'phonetic', 'syllable'],
  Project: ['blend', 'wordplay', 'markov', 'roots', 'phonetic', 'blend', 'syllable'],
  Username: ['blend', 'phonetic', 'markov', 'syllable', 'wordplay', 'phonetic'],
  Fantasy: ['markov', 'syllable', 'phonetic', 'roots', 'markov', 'blend'],
  Person: ['markov', 'blend', 'markov', 'markov'],
  Place: ['markov', 'wordplay', 'markov', 'blend', 'markov'],
}

export type GenerateOptions = {
  lexical?: LexicalIndex
  semantic?: SemanticScorer
  modelCache?: MarkovModelCache
  onProgress?: (preview: Result[]) => void
  familyNames?: string
  nameDna?: NameDnaInput
}

export function generate(input: Settings, corpora: readonly WeightedDataset[], shouldCancel = () => false,
  { lexical, semantic, modelCache, onProgress, familyNames = '', nameDna }: GenerateOptions = {}): Result[] {
  const settings = sanitizeSettings(input)
  const active = corpora.filter(({ weight }) => weight > 0 && Number.isFinite(weight))
  const training = unique(active.flatMap(({ dataset }) => dataset.words))
  if (settings.method === 'family') return rankFamily(familyNames, settings, training, lexical, shouldCancel)
  const vocabulary = inspiration(settings.brief, settings.words, lexical, settings)
  const topics = unique([...vocabulary.explicit, ...vocabulary.topical])
  if (settings.method === 'dna') {
    if (!nameDna) return []
    const valid = nameConstraints(settings, lexical)
    const score = makeScorer(topics, training.map(name => canonicalName(name, settings.mode)), settings, {
      lexical, matches: vocabulary.matches, semantic,
    })
    const target = graphemes(canonicalName(settings.target, settings.mode))
    const styleWeight = nameDnaStyleWeight(nameDna.adherence)
    const ranked = new Map<Result, number>()
    for (const { name: raw, fit, documentedSound, avoidance } of nameDnaProposals(nameDna, settings.seed, settings.count, {
      lexical, shouldCancel, fitsFilters: name => valid(canonicalName(name, settings.mode)),
    })) {
      if (shouldCancel()) break
      const name = canonicalName(raw, settings.mode)
      const candidate = score({ name: displayName(name, settings.mode), method: 'dna', sources: [],
        explanation: documentedSound ? 'Shaped by example structure and recorded stress' : 'Shaped by the spelling patterns in your examples' })
      if (candidate.scores.novelty < settings.novelty) continue
      const styleFit = Math.round(100 * fit)
      ranked.set({ ...candidate, styleFit }, styleWeight * styleFit + (1 - styleWeight) * candidate.score - 32 * avoidance
        + (target.length ? 18 * similarity(graphemes(normalize(candidate.name)), target) : 0))
    }
    return variedShortlist([...ranked.keys()], settings.count, result => ranked.get(result)!)
  }
  if (settings.method === 'meaning') {
    const valid = nameConstraints(settings, lexical)
    const score = makeScorer(topics, training.map(name => canonicalName(name, settings.mode)), settings, { lexical, semantic })
    const results: Result[] = []
    const added = new Set<string>()
    for (const candidate of discoveryCandidates(settings, topics, lexical)) {
      if (shouldCancel() || results.length >= settings.count) break
      const name = canonicalName(candidate.name, settings.mode)
      if (added.has(name) || !valid(name, candidate)) continue
      const ranked = score({ ...candidate, name: displayName(name, settings.mode) })
      if (ranked.scores.novelty >= settings.novelty) {
        added.add(name)
        results.push(ranked)
      }
    }
    return results
  }
  const random = seededRandom(settings.seed)
  const engine = createEngines(vocabulary, training, settings.tone, settings.syllables)
  const useMarkov = settings.method === 'markov' || settings.method === 'hybrid'
  const markovParts = settings.method === 'markov' ? settings.markovParts : undefined
  const guidance = settings.method === 'markov' ? vocabulary.explicit : []
  const prompts: Dataset = { id: 'prompt', name: 'Inspiration words', language: 'und', source: 'Current brief', license: 'User-provided', words: topics }
  const markovInputs = !guidance.length && topics.length && (!active.length || (settings.method === 'hybrid' && settings.mix === 'weighted'))
    ? [...active, { dataset: prompts, weight: active.length ? 12 : 100 }] : active
  const markov = useMarkov ? modelCache?.get(markovInputs, settings, guidance) ?? trainMarkov(markovInputs, settings, guidance) : undefined
  const prefixBudget = markov?.prefixBudget(settings.max) ?? 0
  const anchors = guidance.map(word => {
    const letters = graphemes(word)
    const length = Math.min(Math.max(2, letters.length - 1), prefixBudget, Math.max(3, Math.ceil(letters.length * .6)))
    return { word, prefix: length >= 2 ? letters.slice(0, length) : [] }
  }).filter(item => item.prefix.length >= 2)
  const requiredPrefix = canonicalName(settings.starts, settings.mode)
  const preferred = anchors.filter(({ prefix }) => {
    const fragment = prefix.join('')
    return fragment.startsWith(requiredPrefix) || requiredPrefix.startsWith(fragment)
  })
  const unlabelledMarkov = active.every(({ dataset }) => !dataset.words.length || dataset.language === 'und')
  const valid = nameConstraints(settings, lexical)
  const scoreContext = { lexical, matches: vocabulary.matches, semantic }
  const score = makeScorer(topics, training.map(name => canonicalName(name, settings.mode)), settings, scoreContext)
  const markovScore = useMarkov ? makeScorer(topics, unique([...markovTrainingRows(markovInputs, settings.mix), ...training, ...guidance])
    .map(name => canonicalName(name, settings.mode)), settings, scoreContext) : score
  const pool = new Set<string>()
  const results: Result[] = []
  const target = graphemes(canonicalName(settings.target, settings.mode))
  function compare(a: Result, b: Result) {
    if (target.length) {
      const difference = similarity(graphemes(normalize(b.name)), target) - similarity(graphemes(normalize(a.name)), target)
      if (difference) return difference
    }
    if (guidance.length && settings.ranking.relevance > 0) {
      const difference = Number(b.sources.length > 0) - Number(a.sources.length > 0)
      if (difference) return difference
    }
    return b.score - a.score
  }
  let nextPreview = Math.min(4, settings.count)
  const attempts = Math.min(720, Math.max(100, settings.count * 30))
  const hasPurposeLists = (settings.mode === 'Person' || settings.mode === 'Place') && active.length > 0
  const hybridChoices = hasPurposeLists && !topics.length ? ['markov'] as const : hybridMethods[settings.mode]
  for (let attempt = 0; attempt < attempts && results.length < settings.count * 7; attempt++) {
    if (shouldCancel()) break
    const method = settings.method === 'hybrid' ? pick(hybridChoices, random)! : settings.method
    let candidate: Candidate | undefined
    let englishSupported = true
    if (method === 'markov') {
      const anchor = preferred.length && attempt % 5 !== 0 ? pick(preferred, random) : undefined
      const sampled = markov?.sampleName(random, settings.max, anchor?.prefix, markovParts)
      if (sampled) {
        const { name } = sampled
        englishSupported = sampled.englishSupported
        const sources = anchors.filter(({ prefix }) => name.includes(prefix.join(''))).map(({ word }) => word)
        candidate = { name, method, sources, explanation: sources.length ? 'Shaped by your inspiration words'
          : guidance.length ? 'Sampled from the Markov model' : 'Learned from the active corpora' }
      }
    } else if (method !== 'ai' && method !== 'mutation') candidate = engine[method](random)
    if (!candidate) continue
    const name = canonicalName(candidate.name, settings.mode)
    if (pool.has(name) || !valid(name, candidate, englishSupported || unlabelledMarkov)) continue
    const scorer = method === 'markov' ? markovScore : score
    const ranked = scorer({ ...candidate, name: displayName(name, settings.mode) }, englishSupported)
    if (ranked.scores.novelty >= settings.novelty) {
      pool.add(name)
      results.push(ranked)
      if (onProgress && results.length === nextPreview) {
        onProgress(results.slice().sort(compare).slice(0, settings.count))
        nextPreview += settings.count * 2
      }
    }
  }
  const ranked = results.sort(compare)
  if (target.length) {
    return variedShortlist(ranked, settings.count, result => result.score, result => similarity(graphemes(normalize(result.name)), target)).sort(compare)
  }
  if (guidance.length && settings.ranking.relevance > 0) {
    const guided = ranked.filter(item => item.sources.length)
    if (guided.length >= settings.count) return variedShortlist(guided, settings.count).sort(compare)
  }
  if (settings.method !== 'wordplay' || !ranked.length) {
    return variedShortlist(ranked, settings.count, result => result.score,
      result => guidance.length && settings.ranking.relevance > 0 ? Number(!!result.sources.length) : 0).sort(compare)
  }
  const floor = ranked[0].score - 10
  const images = ranked.filter(item => item.evidence?.relation === 'metaphor' && item.evidence.weight >= .78 && item.score >= floor)
    .slice(0, Math.ceil(settings.count / 4))
  const featured = new Set(images)
  return variedShortlist(ranked, settings.count, result => result.score, result => Number(featured.has(result))).sort(compare)
}

function variedShortlist(ranked: Result[], count: number, initialMerit = (result: Result) => result.score,
  priority = (_result: Result) => 0) {
  const pool = ranked.map(result => ({ result, base: initialMerit(result), priority: priority(result),
    letters: shortlistLetters(result.name), closest: 0 }))
  const selected: Result[] = []
  const merit = (item: typeof pool[number]) => item.base - diversityPenalty(item.closest)
  while (pool.length && selected.length < count) {
    const best = pool.reduce((index, item, i) => item.priority > pool[index].priority
      || (item.priority === pool[index].priority && merit(item) > merit(pool[index])) ? i : index, 0)
    const [choice] = pool.splice(best, 1)
    selected.push(choice.result)
    for (const item of pool) item.closest = Math.max(item.closest, similarity(item.letters, choice.letters))
  }
  return selected
}

const shortlistLetters = (name: string) => graphemes(normalize(name).replace(/[\s_'’-]/gu, ''))
const diversityPenalty = (nearest: number) => 20 * Math.max(0, nearest - .5)

function rankFamily(source: string, settings: Settings, corpus: readonly string[], lexical: LexicalIndex | undefined,
  shouldCancel: () => boolean): Result[] {
  if (!source.trim() || shouldCancel()) return []
  const { proposals, topics } = familyProposals(source, settings)
  const valid = nameConstraints(settings, lexical)
  const score = makeScorer(topics, corpus.map(name => canonicalName(name, settings.mode)), settings, { lexical })
  const target = graphemes(canonicalName(settings.target, settings.mode))
  const pool: { result: Result; tokens: string[]; merit: number; closeness: number; nearest: number }[] = []
  for (const { candidate, retention, tie } of proposals
    .filter(item => valid(item.candidate.name))
    .sort((a, b) => b.retention - a.retention || b.tie - a.tie)
    .slice(0, Math.max(96, settings.count * 6))) {
    if (shouldCancel()) break
    const result = score({ ...candidate, name: displayName(candidate.name, settings.mode) })
    if (result.scores.novelty < settings.novelty) continue
    const tokens = shortlistLetters(candidate.name)
    const closeness = target.length ? similarity(graphemes(candidate.name), target) : 0
    pool.push({ result, tokens, merit: .68 * result.score + 32 * retention + .2 * tie, closeness, nearest: 0 })
  }
  const results: Result[] = []
  while (pool.length && results.length < settings.count) {
    const rank = (item: typeof pool[number]) => item.merit - diversityPenalty(item.nearest)
    pool.sort((a, b) => b.closeness - a.closeness || rank(b) - rank(a))
    const first = pool.shift()!
    results.push(first.result)
    for (const item of pool) item.nearest = Math.max(item.nearest, similarity(item.tokens, first.tokens))
  }
  return results
}

export function generateWordplay(input: Settings, corpora: readonly WeightedDataset[], mode: WordplayMode,
  { lexical, semantic }: { lexical?: LexicalIndex; semantic?: SemanticScorer } = {}): Result[] {
  const settings = sanitizeSettings(input)
  const { proposals, topics, matches } = wordplayProposals(settings, mode, lexical)
  const training = unique(corpora.filter(item => item.weight > 0 && Number.isFinite(item.weight))
    .flatMap(({ dataset }) => dataset.words.map(word => canonicalName(word, settings.mode))))
  const score = makeScorer(topics, training, settings, { lexical, matches, semantic })
  const valid = nameConstraints(settings, lexical)
  const random = seededRandom(settings.seed + '|wordplay')
  const target = graphemes(canonicalName(settings.target, settings.mode))
  const groups = new Map<WordplayTechnique, {
    result: Result; key: string; tokens: string[]; merit: number; closest: number; technique: WordplayTechnique
  }[]>()
  for (const { candidate, confidence } of proposals) {
    const name = canonicalName(candidate.name, settings.mode)
    if (!valid(name, candidate)) continue
    const technique = candidate.wordplay.technique
    const display = technique === 'acronym' && settings.mode !== 'Username' ? name.toUpperCase() : displayName(name, settings.mode)
    const result = score({ ...candidate, name: display })
    if (result.scores.novelty < settings.novelty) continue
    const key = name.replace(/[\s_’-]/gu, '')
    const tokens = graphemes(key)
    const targetMatch = target.length ? similarity(graphemes(name), target) : 0
    const merit = .65 * result.score + 35 * confidence + 24 * targetMatch + .15 * random()
    const group = groups.get(technique) ?? []
    group.push({ result, key, tokens, merit, closest: 0, technique })
    groups.set(technique, group)
  }
  const pool = [...groups.values()].flatMap(group => group.sort((a, b) => b.merit - a.merit).slice(0, Math.max(12, settings.count)))
  const selected = new Map<WordplayTechnique, number>()
  const seen = new Set<string>()
  const results: Result[] = []
  while (pool.length && results.length < settings.count) {
    const rank = (item: typeof pool[number]) => item.merit
      - 30 * Math.max(0, item.closest - .45) - Math.min(15, 5 * (selected.get(item.technique) ?? 0))
    pool.sort((a, b) => rank(b) - rank(a))
    const first = pool.shift()!
    if (seen.has(first.key)) continue
    seen.add(first.key)
    results.push(first.result)
    selected.set(first.technique, (selected.get(first.technique) ?? 0) + 1)
    for (const item of pool) item.closest = Math.max(item.closest, similarity(item.tokens, first.tokens))
  }
  return results
}

export function variants(name: string, input: Settings, corpora: readonly WeightedDataset[], lexical?: LexicalIndex) {
  const settings = sanitizeSettings(input)
  const baseName = canonicalName(name, settings.mode)
  const score = makeScorer([baseName], corpora.flatMap(({ dataset }) => dataset.words.map(word => canonicalName(word, settings.mode))), settings, { lexical })
  const valid = nameConstraints(settings, lexical)
  return mutateName(baseName, seededRandom(settings.seed + '|' + baseName), settings.tone)
    .filter(candidate => valid(candidate.name))
    .map(candidate => score({ ...candidate, name: displayName(candidate.name, settings.mode) }))
    .filter(candidate => candidate.scores.novelty >= settings.novelty)
    .sort((a, b) => b.score - a.score)
}

export function scoreExternal(names: readonly string[], input: Settings, corpora: readonly WeightedDataset[], lexical?: LexicalIndex,
  semantic?: SemanticScorer) {
  const settings = sanitizeSettings(input)
  const valid = nameConstraints(settings, lexical)
  const source = inspiration(settings.brief, settings.words, lexical, settings)
  const score = makeScorer([...source.explicit, ...source.topical], corpora.flatMap(({ dataset }) => dataset.words.map(word => canonicalName(word, settings.mode))), settings,
    { lexical, matches: source.matches, semantic })
  const results = unique(names.map(name => canonicalName(name, settings.mode)))
    .filter(name => /^[\p{L}\p{N}][\p{L}\p{M}\p{N} '_’-]*$/u.test(name) && valid(name))
    .map(name => score({ name: displayName(name, settings.mode),
      method: 'ai', explanation: 'Suggested by your selected provider', sources: [] }))
    .filter(candidate => candidate.scores.novelty >= settings.novelty)
  return variedShortlist(results, settings.count).sort((a, b) => b.score - a.score)
}
