import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const runner = fileURLToPath(new URL('../benchmarks/human-review.ts', import.meta.url))
const packet = 'test-only'
const key = {
  format: 1, packet,
  versions: { before: 'control', after: 'new', sameA: 'control', sameB: 'new', missing: 'control', single: 'new' },
  trials: [
    { id: 'wordplay', language: 'en', wordplay: true, style: true,
      lists: [{ id: 'after', names: ['Arbor'] }, { id: 'before', names: ['Fern', 'Cedar'] }] },
    { id: 'identical', language: 'en', wordplay: false,
      lists: [{ id: 'sameA', names: ['Mira'] }, { id: 'sameB', names: ['Mira'] }] },
    { id: 'sparse', language: 'hi', wordplay: false,
      lists: [{ id: 'missing', names: [] }, { id: 'single', names: ['कमल'] }] },
  ],
}

function response(reviewer: string, improved: boolean) {
  return { format: 1, packet, reviewer, ratings: {
    before: { relevance: improved ? 1 : 4, pronunciation: improved ? null : 3, diversity: 2, wordplay: improved ? 1 : 2,
      recall: improved ? ['fern', 'Cedar', 'unrelated'] : [] },
    after: { relevance: 3, pronunciation: improved ? 4 : 3, diversity: null, wordplay: 2, recall: improved ? [] : ['arbor'] },
    sameA: { relevance: 0, pronunciation: 1, diversity: null, wordplay: null, recall: [] },
    sameB: { relevance: 4, pronunciation: 4, diversity: null, wordplay: null, recall: ['Mira'] },
    single: { relevance: 4, pronunciation: null, diversity: null, wordplay: null, recall: [] },
  } }
}

let directory: string
beforeEach(() => { directory = mkdtempSync(join(tmpdir(), 'nonameclature-review-test-')) })
afterEach(() => rmSync(directory, { recursive: true, force: true }))

function runSummary(...reviews: unknown[]) {
  const save = (filename: string, input: unknown) => {
    const path = join(directory, filename)
    writeFileSync(path, JSON.stringify(input))
    return path
  }
  const files = reviews.map((review, index) => save(`${index}.json`, review))
  return spawnSync(process.execPath,
    ['--experimental-strip-types', runner, 'summarize', save('key.json', key), ...files], { encoding: 'utf8' })
}

describe('blind review summary', () => {
  it('compares matching reviewer and brief ratings regardless of presentation order', () => {
    const run = runSummary(response('synthetic-one', true), response('synthetic-two', false))
    expect(run.status, run.stderr).toBe(0)
    const summary = JSON.parse(run.stdout)
    expect(summary.reviewers).toBe(2)
    expect(summary.versions).toMatchObject([{ version: 'control', observedLists: 4 }, { version: 'new', observedLists: 6 }])
    expect(summary.comparison).toMatchObject({ baseline: 'control', candidate: 'new', overall: {
      pairs: 2,
      metrics: {
        relevance: { count: 2, candidateHigher: 1, baselineHigher: 1, tied: 0, meanChange: .5 },
        diversity: { count: 0, meanChange: null },
        wordplay: { count: 2, candidateHigher: 1, baselineHigher: 0, tied: 1, meanChange: .5 },
      },
      pronunciationByLanguage: { en: { count: 1, tied: 1, meanChange: 0 }, hi: { count: 0, meanChange: null } },
      recallPercentagePoints: { count: 2, candidateHigher: 1, baselineHigher: 1, meanChange: 0 },
    } })
    expect(summary.comparison.byBrief).toMatchObject([
      { id: 'wordplay', namesShown: { baseline: 2, candidate: 1 }, pairs: 2, identicalLists: false },
      { id: 'identical', namesShown: { baseline: 1, candidate: 1 }, pairs: 0, identicalLists: true },
      { id: 'sparse', namesShown: { baseline: 0, candidate: 1 }, pairs: 0, identicalLists: false },
    ])
    expect(JSON.stringify(summary)).not.toContain('synthetic-one')
  })

  it('rejects duplicate reviewer codes and ratings from other packets', () => {
    const duplicate = runSummary(response('synthetic-one', true), response('SYNTHETIC-ONE', false))
    expect(duplicate.status).toBe(1)
    expect(duplicate.stderr).toMatch(/duplicate reviewer code/)
    const incorrect = runSummary({ ...response('synthetic-one', true), packet: 'wrong-packet' })
    expect(incorrect.status).toBe(1)
    expect(incorrect.stderr).toMatch(/Wrong packet/)
  })

  it('summarizes complete pairs from partial reviews and reports style separately', () => {
    const full = response('synthetic-full', false)
    const partial = response('synthetic-pair', true)
    const run = runSummary(full, { ...partial, completedBriefs: ['wordplay'], ratings: {
      before: { ...partial.ratings.before, styleFit: 1 },
      after: { ...partial.ratings.after, styleFit: 4 },
    } })
    expect(run.status, run.stderr).toBe(0)
    const summary = JSON.parse(run.stdout)
    expect(summary).toMatchObject({ reviewers: 2, partialReviews: 1 })
    expect(summary.comparison.overall.metrics.styleFit).toEqual({
      count: 1, baselineHigher: 0, candidateHigher: 1, tied: 0, meanChange: 3,
    })
    expect(summary.versions.map((entry: { metrics: { styleFit: unknown } }) => entry.metrics.styleFit))
      .toEqual([{ count: 1, mean: 1 }, { count: 1, mean: 4 }])
    expect(summary.comparison.byBrief.map((entry: { completedReviews: number }) => entry.completedReviews)).toEqual([2, 1, 1])
  })

  it('rejects partial files with a missing rating, an extra list, or an unknown brief', () => {
    const full = response('synthetic-bad-partial', true)
    const partial = { ...full, completedBriefs: ['wordplay'] }
    expect(runSummary({ ...partial, ratings: { before: full.ratings.before } }).stderr).toMatch(/Missing or invalid rating/)
    expect(runSummary(partial).stderr).toMatch(/Ratings do not match the completed briefs/)
    expect(runSummary({ ...partial, completedBriefs: ['unknown'] }).stderr).toMatch(/Invalid completed briefs/)
    expect(runSummary({ ...partial, ratings: {
      before: { ...full.ratings.before, styleFit: 5 }, after: full.ratings.after,
    } }).stderr).toMatch(/Missing or invalid rating/)
  })
})
