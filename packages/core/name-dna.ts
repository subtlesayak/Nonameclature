import type { LexicalIndex } from '../lexical/index.ts'
import { trainMarkov } from './markov.ts'
import { editDistance, graphemes, normalize, pick, seededRandom, similarity } from './text.ts'
import type { Random } from './types.ts'

export const nameDnaExampleLimit = 12
export const nameDnaDraftLimit = 2_000
const adherenceLevels = {
  flexible: { minimumFit: .52, styleWeight: .40 },
  balanced: { minimumFit: .62, styleWeight: .62 },
  close: { minimumFit: .76, styleWeight: .84 },
} as const
export type NameDnaAdherence = keyof typeof adherenceLevels
export const defaultNameDnaAdherence: NameDnaAdherence = 'balanced'
export const nameDnaAdherenceLevels = Object.keys(adherenceLevels) as NameDnaAdherence[]
export type NameDnaInput = { examples: string; avoid?: string; adherence?: NameDnaAdherence; favorites?: readonly string[] }

export function nameDnaAdherence(value: unknown): NameDnaAdherence {
  return typeof value === 'string' && Object.hasOwn(adherenceLevels, value) ? value as NameDnaAdherence : defaultNameDnaAdherence
}

export function nameDnaStyleWeight(value: unknown) {
  return adherenceLevels[nameDnaAdherence(value)].styleWeight
}

const latin = /^\p{Script=Latin}$/u
const scriptNames = [
  'Cyrillic', 'Greek', 'Armenian', 'Georgian', 'Hebrew', 'Arabic', 'Ethiopic', 'Devanagari', 'Bengali', 'Gurmukhi',
  'Gujarati', 'Oriya', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Sinhala', 'Thai', 'Lao', 'Myanmar', 'Khmer',
  'Hangul', 'Han', 'Hiragana', 'Katakana',
]
const scripts = [['Latin', latin] as const, ...scriptNames.map(name => [name, new RegExp(`^\\p{Script=${name}}$`, 'u')] as const)]
const fold = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '')

function scriptOf(name: string) {
  const letters = [...name].filter(character => /\p{L}/u.test(character))
  if (!letters.length) return undefined
  const direct = scripts.find(([, script]) => letters.every(letter => script.test(letter)))?.[0]
  if (direct === 'Han' || direct === 'Hiragana' || direct === 'Katakana' || !direct && letters.every(letter =>
    /[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}]/u.test(letter))) return 'Han and kana'
  return direct
}

type Run = { kind: 'vowel' | 'consonant' | 'other'; units: string[] }
function latinRuns(units: string[]) {
  const runs: Run[] = []
  for (const unit of units) {
    const plain = fold(unit)
    const kind = /^[aeiouy]$/u.test(plain) ? 'vowel' : /^\p{L}$/u.test(plain) ? 'consonant' : 'other'
    const previous = runs.at(-1)
    if (previous?.kind === kind) previous.units.push(unit)
    else runs.push({ kind, units: [unit] })
  }
  return runs
}

function shape(name: string, script: string) {
  const parts = name.split(' ').map(graphemes)
  const runs = script === 'Latin' ? parts.map(latinRuns) : []
  const compact = name.replace(/[\s'’-]/gu, '')
  const units = graphemes(script === 'Latin' ? fold(compact) : compact)
  return { parts, runs, units, length: parts.flat().length + parts.length - 1 }
}

type Example = { name: string; script: string; learned: boolean } & ReturnType<typeof shape>
function collectExamples({ examples, favorites = [] }: NameDnaInput) {
  const seen = new Set<string>()
  function take(values: readonly string[], limit: number, learned: boolean) {
    const output: Example[] = []
    for (const value of values) {
      if (output.length === limit) break
      const name = normalize(value).replace(/[\s_]+/gu, ' ')
      if (!/^\p{L}[\p{L}\p{M}\p{N}'’ -]*$/u.test(name)) continue
      const script = scriptOf(name)
      if (!script) continue
      const features = shape(name, script)
      const key = features.units.join('')
      if (features.length > 36 || features.units.length < 2 || seen.has(key)) continue
      seen.add(key)
      output.push({ name, script, learned, ...features })
    }
    return output
  }
  const manual = take(examples.slice(0, nameDnaDraftLimit).split(/[,;、\r\n]+/u), nameDnaExampleLimit, false)
  return [...manual, ...take(favorites.slice(0, 24), 6, true)]
}

function compatibleGroups(examples: Example[]) {
  const groups = new Map<string, Example[]>()
  for (const example of examples) {
    const group = groups.get(example.script) ?? []
    group.push(example)
    groups.set(example.script, group)
  }
  return [...groups.values()].filter(group => group.length >= 2)
}

function span(values: number[]): [number, number] {
  const sorted = values.slice().sort((a, b) => a - b)
  return [sorted[Math.floor((sorted.length - 1) * .25)], sorted[Math.ceil((sorted.length - 1) * .75)]]
}

export function analyzeNameDna(input: NameDnaInput) {
  const examples = collectExamples(input)
  const groups = compatibleGroups(examples)
  const usable = groups.flat()
  const latinExamples = usable.filter(example => example.runs.length)
  const endings = new Map<string, number>()
  for (const example of usable) {
    const ending = example.units.slice(-2).join('')
    endings.set(ending, (endings.get(ending) ?? 0) + 1)
  }
  const repeatedEnding = [...endings].sort((a, b) => b[1] - a[1]).find(([, count]) => count > 1)?.[0]
  return { usable: usable.length, learned: usable.filter(example => example.learned).length,
    length: usable.length ? span(usable.map(example => example.length)) : undefined,
    parts: usable.length ? span(usable.map(example => example.parts.length)) : undefined,
    vowelGroups: latinExamples.length ? span(latinExamples.map(example => example.runs.flat().filter(run => run.kind === 'vowel').length)) : undefined,
    repeatedEnding }
}

function stretchPart(template: string[], donors: readonly string[][], random: Random) {
  // Keep each position near the same boundary in the donor word, even when lengths differ.
  return template.map((unit, position) => {
    const donor = pick(donors, random)!
    const slot = Math.round(position * (donor.length - 1) / Math.max(1, template.length - 1))
    return random() < .18 ? unit : donor[slot]
  }).join('')
}

function stretchLatin(template: Run[], donors: readonly Run[][], random: Random) {
  return template.map(({ kind, units }, position) => {
    if (kind === 'other' || random() < .14) return units.join('')
    const fromEdge = position >= template.length / 2
    const edge = (index: number, length: number) => index === 0 ? 'start' : index === length - 1 ? 'end' : 'middle'
    const positionClass = edge(position, template.length)
    const fits = (run: Run | undefined, index: number, length: number): run is Run =>
      !!run && run.kind === kind && edge(index, length) === positionClass && Math.abs(run.units.length - units.length) < 2
    const corresponding = donors.flatMap(donor => {
      const index = fromEdge ? donor.length + position - template.length : position
      const run = donor[index]
      return fits(run, index, donor.length) ? [run] : []
    })
    const flexible = donors.flatMap(donor => donor.filter((run, i) => fits(run, i, donor.length)))
    const preferred = corresponding.length && (random() < .74 || !flexible.length) ? corresponding : flexible
    return (pick(preferred, random)?.units ?? units).join('')
  }).join('')
}

const latinNeighbors = ['ei', 'ou', 'bp', 'ck', 'dt', 'fv', 'gj', 'lmnr', 'sz']

function varyLatinSpelling(name: string, random: Random) {
  const units = graphemes(name)
  const slots = units.flatMap((unit, index) => {
    const neighbors = latinNeighbors.find(group => group.includes(unit))
    return neighbors ? [{ index, letters: [...neighbors].filter(letter => letter !== unit) }] : []
  })
  // One or two changes can escape a tiny set of letter combinations while keeping its vowel pattern.
  const changes = Math.min(slots.length, random() < .6 ? 1 : 2)
  for (let i = 0; i < changes; i++) {
    const [{ index, letters }] = slots.splice(Math.floor(random() * slots.length), 1)
    units[index] = pick(letters, random)!
  }
  return units.join('')
}

function nearCopy(distance: number, length: number) {
  return distance < Math.max(2, Math.ceil(.22 * length))
}

function copyOf(units: string[], examples: Example[]) {
  return examples.some(other => nearCopy(editDistance(units, other.units), Math.max(units.length, other.units.length)))
}

function spokenPatterns(name: string, lexical: LexicalIndex | undefined) {
  return lexical?.pronunciations(name).slice(0, 3).map(pronunciation => ({
    phones: pronunciation.replace(/[012]/gu, ''),
    stress: pronunciation.match(/[012]/gu) ?? [],
  })) ?? []
}

function letterPairs(part: string[]) {
  const units = ['^', ...part, '$']
  return units.slice(1).map((unit, i) => units[i] + unit)
}

function avoidanceScore(units: string[], pairs: string[], avoided: Example[], avoidPairs: ReadonlySet<string>) {
  if (!avoided.length) return 0
  let resemblance = 0
  for (const other of avoided) {
    const length = Math.max(units.length, other.units.length)
    const distance = editDistance(units, other.units)
    if (nearCopy(distance, length)) return undefined
    resemblance = Math.max(resemblance, 1 - distance / length)
  }
  const distinctivePairs = pairs.filter(pair => avoidPairs.has(pair)).length / pairs.length
  return Math.max(distinctivePairs, Math.max(0, resemblance - .5) * 2)
}

function structuralFit(candidate: ReturnType<typeof shape>, example: Example) {
  const length = 1 - Math.min(1, Math.abs(candidate.length - example.length) / Math.max(candidate.length, example.length))
  const parts = 1 - Math.abs(candidate.parts.length - example.parts.length) / Math.max(candidate.parts.length, example.parts.length)
  if (!candidate.runs.length) return .74 * length + .26 * parts
  const signature = (runs: Run[][]) => runs.flatMap((word, i) => [...(i ? ['space'] : []), ...word.map(run => run.kind)])
  const placement = similarity(signature(candidate.runs), signature(example.runs))
  const contour = (runs: Run[][]) => runs.flat().filter(run => run.kind === 'vowel').flatMap(run => run.units.map(unit => {
    const plain = fold(unit)
    return /^[eiy]$/u.test(plain) ? 'front' : /^[ou]$/u.test(plain) ? 'rounded' : 'open'
  }))
  return .29 * length + .13 * parts + .43 * placement + .15 * similarity(contour(candidate.runs), contour(example.runs))
}

export function nameDnaProposals(input: NameDnaInput, seed: string, count: number,
  { lexical, shouldCancel, fitsFilters }: {
    lexical?: LexicalIndex; shouldCancel: () => boolean; fitsFilters: (name: string) => boolean
  }) {
  const examples = collectExamples(input)
  const avoided = collectExamples({ examples: input.avoid ?? '' })
  const adherence = nameDnaAdherence(input.adherence)
  const { minimumFit } = adherenceLevels[adherence]
  const templates = compatibleGroups(examples).flatMap(group => {
    const adjacency = new Set(group.flatMap(example => example.parts.flatMap(letterPairs)))
    const avoidExamples = avoided.filter(example => example.script === group[0].script)
    const avoidPairs = new Set(avoidExamples.flatMap(example => example.parts.flatMap(letterPairs)).filter(pair => !adjacency.has(pair)))
    const references = group.map(example => ({
      example, sound: example.script === 'Latin' ? spokenPatterns(example.name, lexical) : [],
    }))
    return group.map(template => ({
      template, adjacency, references, avoidExamples, avoidPairs,
      units: template.parts.map((_, i) => group.flatMap(other => other.parts.length === template.parts.length
        ? [other.parts[i]] : other.parts)),
      runs: template.runs.map((_, i) => group.flatMap(other => other.runs.length === template.runs.length
        ? [other.runs[i]] : other.runs)),
    }))
  })
  if (!templates.length) return []
  const random = seededRandom(seed + '|name-dna')
  const seen = new Set<string>()
  const proposals: { name: string; fit: number; documentedSound: boolean; avoidance: number }[] = []
  const attempts = Math.min(1250, Math.max(480, count * 28))
  type Template = (typeof templates)[number]
  const recombine = ({ template, units, runs }: Template) => template.parts.map((part, j) => template.runs.length
    ? stretchLatin(template.runs[j], runs[j], random) : stretchPart(part, units[j], random)).join(' ')

  function collect(pool: typeof templates, sample: (pattern: Template) => string | undefined,
    limit: number, variation?: 'letters' | 'transitions') {
    if (!pool.length) return
    const manual = pool.filter(({ template }) => !template.learned)
    const budget = variation === 'transitions' ? attempts * 2 : attempts
    for (let i = 0; i < budget && proposals.length < limit; i++) {
      if (shouldCancel()) return
      const pattern = pick(manual.length && i % 5 ? manual : pool, random)!
      const { template, adjacency, references, avoidExamples, avoidPairs } = pattern
      const name = sample(pattern)
      if (!name || !/^\p{L}[\p{L}\p{M}\p{N}'’ -]*$/u.test(name) || seen.has(name)) continue
      seen.add(name)
      if (!fitsFilters(name)) continue
      const features = shape(name, template.script)
      if (copyOf(features.units, examples)) continue
      const pairs = features.parts.flatMap(letterPairs)
      const avoidance = avoidanceScore(features.units, pairs, avoidExamples, avoidPairs)
      if (avoidance === undefined) continue
      const familiarPairs = pairs.filter(pair => adjacency.has(pair)).length / pairs.length
      if (variation === 'transitions') {
        const newRepeats = features.parts.some(part =>
          part.some((unit, index) => unit === part[index - 1] && !adjacency.has(unit + unit)))
        if (newRepeats || familiarPairs < .6 || Math.abs(features.length - template.length) > 1) continue
      }
      const sound = template.script === 'Latin' ? spokenPatterns(name, lexical) : []
      if (sound.some(current => references.some(({ sound: reference }) => reference.some(other => other.phones === current.phones)))) continue
      let fit = 0
      let documentedSound = false
      for (const { example, sound: reference } of references) {
        const spelling = structuralFit(features, example)
        const assessable = !!sound.length && !!reference.length
        const stress = assessable ? Math.max(...sound.flatMap(a => reference.map(b => similarity(a.stress, b.stress)))) : 0
        const match = assessable ? .76 * spelling + .24 * stress : spelling
        if (match > fit) {
          fit = match
          documentedSound = assessable
        }
      }
      const styleFit = .78 * fit + .22 * familiarPairs - (variation ? .03 : 0)
      if (styleFit >= minimumFit) proposals.push({ name, fit: styleFit, documentedSound, avoidance })
    }
  }
  collect(templates, recombine, count * 12)
  if ((proposals.length < count || adherence === 'flexible') && !shouldCancel()) {
    collect(templates.filter(({ template }) => template.script === 'Latin'),
      pattern => varyLatinSpelling(recombine(pattern), random), (adherence === 'flexible' ? proposals.length : 0) + count * 3, 'letters')
  }
  if ((proposals.length < count || adherence === 'flexible') && !shouldCancel()) {
    const other = templates.filter(({ template }) => template.script !== 'Latin')
    // Learn a separate transition table for each word position from the examples in this script.
    const models = new Map(other.map(pattern => [pattern, pattern.units.map(group =>
      trainMarkov([], { order: 1, prior: .2, backoff: true, mix: 'append' }, group.map(part => part.join(''))))]))
    collect(other, pattern => {
      const sampled = models.get(pattern)!.map((model, j) => model(random, pattern.template.parts[j].length + 1))
      return sampled.every(part => part !== undefined) ? sampled.join(' ') : undefined
    }, (adherence === 'flexible' ? proposals.length : 0) + count * 3, 'transitions')
  }
  return proposals
}
