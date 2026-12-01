import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { normalize, seededRandom } from '../packages/core/text.ts'

type Report = { format: number; label: string; suite?: string; seeds: string[]
  cases: { id: string; batches: { seed: string; names: { name: string }[] }[] }[]
}
type Trial = {
  id: string; brief: string; words: string; language: string; wordplay: boolean; style?: true
  lists: { id: string; names: string[] }[]
}
type Key = { format: 1; packet: string; trials: Trial[]; versions: Record<string, string> }
const metrics = ['relevance', 'pronunciation', 'diversity', 'wordplay'] as const
type Metric = typeof metrics[number]
type Rating = Record<Metric, number | null> & { recall: string[] }
const fixtures = { core: './briefs.json', vocabulary: './vocabulary-briefs.json', workflows: './workflow-briefs.json', style: './style-briefs.json' }
const parseFile = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n'

function prepare() {
  const { values, positionals } = parseArgs({ args: process.argv.slice(3), allowPositionals: true, options: {
    out: { type: 'string' }, seed: { type: 'string' }, case: { type: 'string', multiple: true },
  } })
  if (positionals.length !== 2 || !values.out) throw Error('Provide two benchmark reports and --out FOLDER.')
  const reports = positionals.map(path => parseFile(path) as Report)
  const [left, right] = reports
  const suite = left.suite ?? 'core'
  if (!Object.hasOwn(fixtures, suite) || left.format !== 1 || right.format !== 1 || (right.suite ?? 'core') !== suite
    || JSON.stringify(left.seeds) !== JSON.stringify(right.seeds) || left.label === right.label) {
    throw Error('Use reports from the same suite and seeds with distinct version labels.')
  }
  const source = readFileSync(new URL(fixtures[suite as keyof typeof fixtures], import.meta.url), 'utf8')
  const cases = (JSON.parse(source).cases as { id: string; brief: string; words: string; familyNames?: string; wordplayMode?: string; reviewLanguage?: string
    filters: { method?: string; vocabularyLanguage?: string } }[]).filter(item => !values.case?.length || values.case.includes(item.id))
  if (!cases.length || values.case?.some(id => !cases.some(item => item.id === id))) throw Error('Choose case IDs from the benchmark suite.')
  const seed = values.seed ?? 'review-01'
  const random = seededRandom(seed)
  const versions: Record<string, string> = {}
  const trials: Trial[] = cases.map((item, index) => {
    const generationSeed = left.seeds[index % left.seeds.length]
    const lists = reports.map((report, version) => {
      const result = report.cases.find(candidate => candidate.id === item.id)?.batches.find(batch => batch.seed === generationSeed)
      if (!result) throw Error('Both reports must contain ' + item.id + ' at seed ' + generationSeed)
      const id = createHash('sha256').update(JSON.stringify([seed, suite, item.id, generationSeed, version])).digest('hex').slice(0, 12)
      versions[id] = report.label
      return { id, names: result.names.slice(0, 5).map(candidate => candidate.name) }
    })
    if (random() < .5) lists.reverse()
    return { id: item.id, brief: item.brief, words: item.words || item.familyNames || '',
      language: item.reviewLanguage ?? item.filters.vocabularyLanguage ?? 'en',
      wordplay: !!item.wordplayMode || item.filters.method === 'wordplay', lists,
      ...(suite === 'style' ? { style: true as const } : {}) }
  })
  const packet = createHash('sha256').update(JSON.stringify([suite, seed, trials, versions])).digest('hex').slice(0, 16)
  const key = { format: 1, packet, trials, versions } satisfies Key
  const data = JSON.stringify({ packet, trials }).replace(/</g, '\\u003c')
  const template = readFileSync(new URL('./human-review.html', import.meta.url), 'utf8')
  mkdirSync(values.out, { recursive: true })
  writeFileSync(join(values.out, 'review.html'), template.replace('{"packet":"","trials":[]}', () => data))
  writeFileSync(join(values.out, 'review-key.json'), json(key))
  console.log('Prepared ' + trials.length + ' paired briefs. Send only review.html to reviewers.')
}

function summarize() {
  const [keyPath, ...files] = process.argv.slice(3)
  if (!keyPath || !files.length) throw Error('Provide the review key and at least one completed review.')
  const key = parseFile(keyPath) as Key
  if (key.format !== 1) throw Error('Unsupported review key.')
  const reviewers = new Set<string>()
  const ratings = new Map<string, { version: string; language: string; trial: string; rating: Rating; recalled: number; shown: number }[]>()
  for (const file of files) {
    const { packet, reviewer, ratings: answers, format } = parseFile(file)
    if (packet !== key.packet || format !== 1 || typeof reviewer !== 'string' || !/^[a-z0-9_-]{2,32}$/i.test(reviewer)
      || reviewers.has(reviewer.toLowerCase()) || !answers || typeof answers !== 'object') {
      throw Error('Wrong packet, invalid format, or duplicate reviewer code in ' + file)
    }
    reviewers.add(reviewer.toLowerCase())
    for (const trial of key.trials) for (const list of trial.lists) {
      if (!list.names.length) continue
      const rating = answers[list.id] as Rating
      const allowedMissing = (metric: Metric) => metric === 'pronunciation' || metric === 'diversity' && list.names.length === 1
        || metric === 'wordplay' && !trial.wordplay
      if (!rating || !Array.isArray(rating.recall) || !rating.recall.every(name => typeof name === 'string')
        || !metrics.every(metric => rating[metric] === null ? allowedMissing(metric)
          : Number.isInteger(rating[metric]) && rating[metric]! >= 0 && rating[metric]! <= 4)) {
        throw Error('Missing or invalid rating for ' + trial.id + ' in ' + file)
      }
      if (!trial.wordplay && rating.wordplay !== null) throw Error('Unexpected wordplay rating for ' + trial.id)
      const recalled = new Set(rating.recall.map(normalize))
      const version = key.versions[list.id]
      const rows = ratings.get(version) ?? []
      rows.push({ version, language: trial.language, trial: trial.id, rating,
        recalled: list.names.filter(name => recalled.has(normalize(name))).length, shown: list.names.length })
      ratings.set(version, rows)
    }
  }
  const versions = [...new Set(Object.values(key.versions))].map(version => {
    const rows = ratings.get(version) ?? []
    const languages = [...new Set(rows.map(row => row.language))]
    return { version, observedLists: rows.length,
      metrics: Object.fromEntries(metrics.filter(metric => metric !== 'pronunciation').map(metric => [metric, average(rows, metric)])),
      pronunciationByLanguage: Object.fromEntries(languages.map(language => [language, average(rows.filter(row => row.language === language), 'pronunciation')])),
      recall: {
        namesRecalled: rows.reduce((total, row) => total + row.recalled, 0),
        namesShown: rows.reduce((total, row) => total + row.shown, 0),
      },
    }
  })
  process.stdout.write(json({ packet: key.packet, reviewers: reviewers.size, briefs: key.trials.length, versions }))
}

function average(rows: { rating: Rating }[], metric: Metric) {
  const valid = rows.flatMap(({ rating }) => rating[metric] === null ? [] : [rating[metric]])
  return { count: valid.length, mean: valid.length ? Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(2)) : null }
}

try {
  if (process.argv[2] === 'prepare') prepare()
  else if (process.argv[2] === 'summarize') summarize()
  else throw Error('Use prepare REPORT REPORT --out FOLDER or summarize KEY REVIEW [REVIEW ...].')
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
