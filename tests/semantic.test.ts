import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { sanitizeSettings, scoreExternal, type Candidate } from '../packages/core/index.ts'
import { createSemanticScorer } from '../packages/core/semantic.ts'
import { readEmbeddings } from '../packages/lexical/embeddings.ts'
import { semanticPack } from '../packages/lexical/semantic-catalog.ts'

const compressed = readFileSync(new URL('../apps/web/public/' + semanticPack.path, import.meta.url))
const bytes = gunzipSync(compressed)
const model = readEmbeddings(bytes, semanticPack)

function externalCandidate(name: string): Candidate {
  return { name, method: 'ai', explanation: '', sources: [] }
}

describe('optional semantic ranking', () => {
  it('validates the published model and rejects a different version or a truncated payload', () => {
    expect(createHash('sha256').update(compressed).digest('hex')).toBe(semanticPack.sha256)
    expect(() => readEmbeddings(bytes, { ...semanticPack, version: 'other' })).toThrow(/catalog/)
    expect(() => readEmbeddings(bytes.subarray(0, -1), semanticPack)).toThrow(/catalog/)
  })

  it.each([
    ['A camera lens for clear photography', 'camera, lens', 'Photograph', 'Mountain'],
    ['An encrypted journal for private local notes', 'privacy, encryption', 'Confidential', 'Delicious'],
    ['A community workshop for mending worn objects', 'repair, reuse', 'Restore', 'Satellite'],
    ['A map app for hikers with no network', 'trail, compass', 'Navigation', 'Banking'],
    ['A tidebound archive for coastal legends', 'tide, archive', 'Maritime Records', 'Desert Market'],
  ])('matches a paraphrase to the brief %s', (brief, words, related, unrelated) => {
    const semantic = createSemanticScorer(model, sanitizeSettings({ brief, words }))!
    const match = semantic(externalCandidate(related))
    const mismatch = semantic(externalCandidate(unrelated))
    expect(match).toBeGreaterThan(mismatch! + .2)
  })

  it('adds relevance evidence only where the model can score the candidate', () => {
    const settings = sanitizeSettings({ brief: 'A camera lens for clear photography', words: 'camera, lens', novelty: 0 })
    const semantic = createSemanticScorer(model, settings)!
    const names = ['Photograph', 'Mountain', 'Qzxplmy']
    const base = scoreExternal(names, settings, [])
    const ranked = scoreExternal(names, settings, [], undefined, semantic)
    const relevance = (name: string) => (ranked.find(item => item.name === name)?.scores.relevance ?? 0)
      - (base.find(item => item.name === name)?.scores.relevance ?? 0)
    expect(relevance('Photograph')).toBeGreaterThan(0)
    expect(relevance('Mountain')).toBeLessThan(0)
    const stronger = scoreExternal(names, { ...settings, semanticInfluence: 100 }, [], undefined, semantic)
    expect(stronger.find(item => item.name === 'Mountain')!.scores.relevance)
      .toBeLessThan(ranked.find(item => item.name === 'Mountain')!.scores.relevance)
    expect(scoreExternal(names, { ...settings, semanticInfluence: 0 }, [], undefined, semantic)).toEqual(base)
    expect(ranked.find(item => item.name === 'Qzxplmy')).toEqual(base.find(item => item.name === 'Qzxplmy'))
    expect(createSemanticScorer(model, { ...settings, vocabularyLanguage: 'ja' })).toBeUndefined()
    expect(createSemanticScorer(model, { ...settings, method: 'family' })).toBeUndefined()
    expect(createSemanticScorer(model, { ...settings, words: '', brief: 'Qzxplmy' })).toBeUndefined()
  })
})
