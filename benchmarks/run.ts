import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { generate, generateWordplay, nameConstraints, sanitizeSettings, type Mode, type Result, type Settings, type WordplayMode } from '../packages/core/index.ts'
import { createSemanticScorer } from '../packages/core/semantic.ts'
import { graphemes, normalize, similarity } from '../packages/core/text.ts'
import { activeDatasets, modeWeights } from '../packages/datasets/index.ts'
import { packCatalog } from '../packages/lexical/catalog.ts'
import { readEmbeddings } from '../packages/lexical/embeddings.ts'
import { LexicalIndex } from '../packages/lexical/index.ts'
import { semanticPack } from '../packages/lexical/semantic-catalog.ts'
import { readPack, type PackManifest } from '../packages/lexical/types.ts'

type Brief = { id: string; mode: Mode; brief: string; words: string; anchors?: string[]; filters: Partial<Settings>;
  familyNames?: string; wordplayMode?: WordplayMode; inspirationOnly?: boolean }
const { values } = parseArgs({ options: {
  runs: { type: 'string', default: '3' }, label: { type: 'string', default: 'current' }, 'without-timing': { type: 'boolean' },
  'lexical-packs': { type: 'boolean' },
  'semantic-model': { type: 'boolean' },
  packs: { type: 'string' },
  suite: { type: 'string', default: 'core' }, 'style-control': { type: 'boolean' },
} })
const fixtures = { core: './briefs.json', vocabulary: './vocabulary-briefs.json', workflows: './workflow-briefs.json', style: './style-briefs.json' }
if (!Object.hasOwn(fixtures, values.suite)) {
  throw Error('Choose core, vocabulary, workflows, or style for --suite.')
}
const style = values.suite === 'style'
if (values['style-control'] && !style) throw Error('Use --style-control with --suite style.')
const fixture = fixtures[values.suite as keyof typeof fixtures]
const suite = JSON.parse(readFileSync(new URL(fixture, import.meta.url), 'utf8')) as {
  format: number; seeds: string[]; cases: Brief[]
}
const runs = Number(values.runs)
if (!Number.isInteger(runs) || runs < 1 || runs > 30) throw new Error('Choose between 1 and 30 timing runs.')
const selectedPacks = values.packs?.split(',') ?? (values['lexical-packs'] ? packCatalog.map(pack => pack.id) : [])
if (selectedPacks.some(id => !packCatalog.some(pack => pack.id === id))) throw Error('Unknown lexical pack in --packs.')
function loadPack(manifest: PackManifest) {
  const bytes = readFileSync(new URL('../apps/web/public/' + manifest.path, import.meta.url))
  if (createHash('sha256').update(bytes).digest('hex') !== manifest.sha256) throw Error('Pack checksum does not match its catalog.')
  return gunzipSync(bytes)
}
const packs = packCatalog.filter(pack => selectedPacks.includes(pack.id)).map(manifest => readPack(loadPack(manifest).toString('utf8'), manifest))
const lexical = packs.length ? new LexicalIndex(packs) : undefined
const model = values['semantic-model'] ? readEmbeddings(loadPack(semanticPack), semanticPack) : undefined

const average = (numbers: number[]) => numbers.length
  ? Math.round(1000 * numbers.reduce((sum, n) => sum + n, 0) / numbers.length) / 1000
  : null

function evaluate(results: Result[], settings: Settings, anchors: string[] = []) {
  const names = results.map(result => normalize(result.name))
  const tokens = names.map(graphemes)
  const distances: number[] = []
  for (let right = 1; right < names.length; right++) {
    for (let left = 0; left < right; left++) distances.push(1 - similarity(tokens[left], tokens[right]))
  }
  const english = names.map(name => name.normalize('NFD').replace(/\p{M}/gu, '')).filter(name => /^[a-z '_’-]+$/.test(name))
  const conforms = nameConstraints(settings, lexical)
  const complies = results.map(result => Number(conforms(result.name, result) && result.scores.novelty >= settings.novelty))
  return {
    returned: results.length,
    fillRate: results.length / settings.count,
    semanticAnchorRate: anchors.length ? average(names.map(name => Number(anchors.some(anchor => name.includes(normalize(anchor)))))) : null,
    englishReadingRate: average(english.map(name => Number(/[aeiouy]/.test(name) && !/[^aeiouy _'’-]{4,}|[aeiouy]{5,}/.test(name)))),
    meanDiversity: average(distances),
    duplicateRate: names.length ? (names.length - new Set(names).size) / names.length : null,
    constraintCompliance: average(complies),
    names: results.map(({ name, method, sources }) => ({ name, method, sources })),
  }
}

const cases = suite.cases.map(item => {
  const corpora = item.inspirationOnly ? [] : activeDatasets(modeWeights[item.mode])
  const method = style ? (values['style-control'] ? 'markov' : 'dna') : item.filters.method
  const nameDna = method === 'dna' ? { examples: item.words } : undefined
  const examples = style ? new Set(item.words.split(',').map(normalize)) : undefined
  const batches = suite.seeds.map(seed => {
    const settings = sanitizeSettings({ ...item.filters, method, brief: item.brief, words: item.words, mode: item.mode, count: 10, seed })
    const semantic = model && createSemanticScorer(model, settings)
    const run = () => item.wordplayMode ? generateWordplay(settings, corpora, item.wordplayMode, { lexical, semantic })
      : generate(settings, corpora, undefined, { lexical, semantic, familyNames: item.familyNames, nameDna })
    const results = run()
    const elapsed: number[] = []
    if (!values['without-timing']) {
      for (let i = 0; i < runs; i++) {
        const start = performance.now()
        run()
        elapsed.push(performance.now() - start)
      }
    }
    elapsed.sort((a, b) => a - b)
    const middle = Math.floor(elapsed.length / 2)
    const median = elapsed.length % 2 ? elapsed[middle] : (elapsed[middle - 1] + elapsed[middle]) / 2
    return {
      seed, ...evaluate(results, settings, item.anchors),
      ...(examples ? { exampleCopies: results.filter(({ name }) => examples.has(normalize(name))).length } : {}),
      ...(model ? { semanticCoverage: average(results.map(result => Number(result.semanticSimilarity !== undefined))) } : {}),
      ...(elapsed.length ? { medianMilliseconds: Math.round(1000 * median) / 1000 } : {}),
    }
  })
  return { id: item.id, mode: item.mode, batches }
})
const batches = cases.flatMap(item => item.batches)
const measures = ['fillRate', 'semanticAnchorRate', 'englishReadingRate', 'meanDiversity', 'duplicateRate', 'constraintCompliance', 'medianMilliseconds'] as const
const aggregate = Object.fromEntries(measures.map(measure => [
  measure, average(batches.map(batch => batch[measure]).filter((value): value is number => typeof value === 'number')),
]))
console.log(JSON.stringify({
  format: suite.format, label: values.label, seeds: suite.seeds, cases, aggregate,
  ...(values.suite !== 'core' ? { suite: values.suite } : {}),
  ...(packs.length ? { packs: packs.map(({ id, version }) => ({ id, version })) } : {}),
  ...(model ? {
    semanticModel: { id: semanticPack.id, version: semanticPack.version },
    semanticCoverage: average(batches.map(batch => batch.semanticCoverage).filter((value): value is number => typeof value === 'number')),
  } : {}),
  ...(!values['without-timing'] ? { timing: { runs, node: process.version } } : {}),
}, null, 2))
