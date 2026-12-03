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
const metrics = ['relevance', 'pronunciation', 'diversity', 'wordplay', 'styleFit'] as const
type Metric = typeof metrics[number]
type Rating = Record<Exclude<Metric, 'styleFit'>, number | null> & { styleFit?: number | null; recall: string[] }
type Observation = { rating: Rating; recalled: number; shown: number; language: string }
type Pair = { baseline: Observation; candidate: Observation }
const generalMetrics = metrics.filter(metric => metric !== 'pronunciation')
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
  const labels = [...new Set(Object.values(key.versions))]
  if (labels.length !== 2 || !key.trials.every(trial => trial.lists.length === 2 && labels.every(label =>
    trial.lists.some(list => key.versions[list.id] === label)))) throw Error('The review key must identify two lists per brief.')
  const [baseline, candidate] = labels
  const comparisons = key.trials.map(trial => {
    const before = trial.lists.find(list => key.versions[list.id] === baseline)!.names
    const after = trial.lists.find(list => key.versions[list.id] === candidate)!.names
    const identicalLists = before.length > 0 && before.length === after.length && before.every((name, index) => name === after[index])
    return { trial, namesShown: { baseline: before.length, candidate: after.length }, identicalLists,
      completedReviews: 0, pairs: [] as Pair[] }
  })
  const briefIds = new Set(key.trials.map(trial => trial.id))
  const reviewers = new Set<string>()
  const ratings = new Map<string, Observation[]>()
  let partialReviews = 0
  for (const file of files) {
    const { packet, reviewer, ratings: answers, format, completedBriefs } = parseFile(file)
    if (packet !== key.packet || format !== 1 || typeof reviewer !== 'string' || !/^[a-z0-9_-]{2,32}$/i.test(reviewer)
      || reviewers.has(reviewer.toLowerCase()) || !answers || typeof answers !== 'object' || Array.isArray(answers)) {
      throw Error('Wrong packet, invalid format, or duplicate reviewer code in ' + file)
    }
    if (completedBriefs !== undefined && (!Array.isArray(completedBriefs) || !completedBriefs.length
      || new Set(completedBriefs).size !== completedBriefs.length || completedBriefs.some(id => !briefIds.has(id)))) {
      throw Error('Invalid completed briefs in ' + file)
    }
    const selected = completedBriefs === undefined ? comparisons : comparisons.filter(({ trial }) => completedBriefs.includes(trial.id))
    const expected = new Set(selected.flatMap(({ trial }) => trial.lists.filter(list => list.names.length).map(list => list.id)))
    if (Object.keys(answers).some(id => !expected.has(id)) || (completedBriefs !== undefined && !expected.size)) {
      throw Error('Ratings do not match the completed briefs in ' + file)
    }
    if (selected.length < comparisons.length) partialReviews++
    reviewers.add(reviewer.toLowerCase())
    for (const comparison of selected) {
      const { trial, identicalLists, pairs } = comparison
      comparison.completedReviews++
      const observations = new Map<string, Observation>()
      for (const list of trial.lists) {
        if (!list.names.length) continue
        const rating = answers[list.id] as Rating
        const allowedMissing = (metric: Metric) => metric === 'pronunciation' || metric === 'diversity' && list.names.length === 1
          || metric === 'wordplay' && !trial.wordplay || metric === 'styleFit' && trial.style
        if (!rating || !Array.isArray(rating.recall) || !rating.recall.every(name => typeof name === 'string')
          || !metrics.every(metric => {
            const score = rating[metric]
            if (metric === 'styleFit' && score === undefined) return true
            if (score === null) return allowedMissing(metric)
            return typeof score === 'number' && Number.isInteger(score) && score >= 0 && score <= 4
          })) {
          throw Error('Missing or invalid rating for ' + trial.id + ' in ' + file)
        }
        if (!trial.wordplay && rating.wordplay !== null) throw Error('Unexpected wordplay rating for ' + trial.id)
        if (!trial.style && rating.styleFit !== undefined) throw Error('Unexpected style rating for ' + trial.id)
        const recalled = new Set(rating.recall.map(normalize))
        const version = key.versions[list.id]
        const observation = { language: trial.language, rating,
          recalled: list.names.filter(name => recalled.has(normalize(name))).length, shown: list.names.length }
        observations.set(version, observation)
        const rows = ratings.get(version) ?? []
        rows.push(observation)
        ratings.set(version, rows)
      }
      const before = observations.get(baseline)
      const after = observations.get(candidate)
      if (!identicalLists && before && after) pairs.push({ baseline: before, candidate: after })
    }
  }
  const versions = labels.map(version => {
    const rows = ratings.get(version) ?? []
    const languages = [...new Set(rows.map(row => row.language))]
    return { version, observedLists: rows.length,
      metrics: Object.fromEntries(generalMetrics.map(metric => [metric, average(rows, metric)])),
      pronunciationByLanguage: Object.fromEntries(languages.map(language => [language, average(rows.filter(row => row.language === language), 'pronunciation')])),
      recall: {
        namesRecalled: rows.reduce((total, row) => total + row.recalled, 0),
        namesShown: rows.reduce((total, row) => total + row.shown, 0),
      },
    }
  })
  const comparison = {
    baseline, candidate,
    overall: pairedSummary(comparisons.flatMap(brief => brief.pairs), [...new Set(key.trials.map(trial => trial.language))]),
    byBrief: comparisons.map(({ trial, namesShown, identicalLists, completedReviews, pairs }) => ({
      id: trial.id, language: trial.language, namesShown, identicalLists, completedReviews, ...pairedSummary(pairs, [trial.language]),
    })),
  }
  process.stdout.write(json({ packet: key.packet, reviewers: reviewers.size, partialReviews, briefs: key.trials.length, versions, comparison }))
}

function pairedSummary(pairs: readonly Pair[], languages: readonly string[]) {
  function forMetric(rows: readonly Pair[], metric: Metric) {
    return differences(rows.flatMap(({ baseline, candidate }) => {
      const before = baseline.rating[metric]
      const after = candidate.rating[metric]
      return before == null || after == null ? [] : [after - before]
    }))
  }
  return {
    pairs: pairs.length,
    metrics: Object.fromEntries(generalMetrics.map(metric => [metric, forMetric(pairs, metric)])),
    pronunciationByLanguage: Object.fromEntries(languages.map(language => [language,
      forMetric(pairs.filter(pair => pair.baseline.language === language), 'pronunciation')])),
    recallPercentagePoints: differences(pairs.map(({ baseline, candidate }) =>
      100 * (candidate.recalled / candidate.shown - baseline.recalled / baseline.shown))),
  }
}

function differences(values: number[]) {
  const candidateHigher = values.filter(value => value > 0).length
  const baselineHigher = values.filter(value => value < 0).length
  return { count: values.length, candidateHigher, baselineHigher, tied: values.length - candidateHigher - baselineHigher,
    meanChange: values.length ? Number((values.reduce((total, value) => total + value, 0) / values.length).toFixed(2)) : null }
}

function average(rows: { rating: Rating }[], metric: Metric) {
  const valid = rows.flatMap(({ rating }) => {
    const score = rating[metric]
    return score == null ? [] : [score]
  })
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
