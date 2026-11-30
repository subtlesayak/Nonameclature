import { describe, expect, it } from 'vitest'
import { defaultSettings, generate, scoreExternal } from '../packages/core/index.ts'
import { MarkovModelCache } from '../packages/core/markov.ts'
import { activeDatasets, modeWeights } from '../packages/datasets/index.ts'
import { LexicalIndex } from '../packages/lexical/index.ts'
import { readPack, type PackManifest, type PronunciationPack, type SemanticPack } from '../packages/lexical/types.ts'

const semantic: SemanticPack = {
  id: 'test-wn', version: '1', format: 1, language: 'en', kind: 'semantics',
  terms: { mend: ['v1', 'n1'] },
  senses: {
    v1: ['v', 'restore by fixing', ['mend', 'repair', 'fix'], [['broader', 'v2']]],
    v2: ['v', 'improve a condition', ['improve'], []],
    n1: ['n', 'a repaired place', ['mend', 'patch'], []],
  },
}
const pronunciation: PronunciationPack = {
  id: 'test-cmu', version: '1', format: 1, language: 'en', kind: 'pronunciation',
  pronunciations: { knight: ['N AY1 T'], night: ['N AY1 T'], light: ['L AY1 T'], repair: ['R IH0 P EH1 R'] },
}
const lexical = new LexicalIndex([semantic, pronunciation])

describe('lexical indexes and pack identity', () => {
  it('finds distinct senses and typed relationships with source evidence', () => {
    expect(lexical.senses('mends')).toHaveLength(2)
    const matches = lexical.related(['mend'])
    expect(matches.find(match => match.word === 'repair')).toMatchObject({ via: 'mend', relation: 'synonym', source: 'test-wn' })
    expect(matches.find(match => match.word === 'improve')).toMatchObject({ relation: 'broader' })
    expect(lexical.related(['mend', 'repair']).some(match => match.word === 'repair')).toBe(false)
  })

  it('distinguishes homophones and rhymes and uses known syllable counts', () => {
    expect(lexical.homophones('Knight')).toEqual(['night'])
    expect(lexical.rhymes('Knight')).toEqual(['light', 'night'])
    expect(lexical.pronunciations('Repair')).toEqual(['R IH0 P EH1 R'])
    expect(lexical.syllables('repair')).toEqual([2])
    expect(lexical.pronunciations('unknown-name')).toEqual([])
  })

  it('rejects a stale version or an incomplete index', () => {
    const manifest = { ...semantic, entries: 1 } as unknown as PackManifest
    expect(readPack(JSON.stringify(semantic), manifest)).toEqual(semantic)
    expect(() => readPack(JSON.stringify({ ...semantic, version: 'other' }), manifest)).toThrow(/catalog/)
    expect(() => readPack(JSON.stringify({ ...semantic, terms: {} }), manifest)).toThrow(/incomplete/)
  })
})

describe('generation with lexical evidence', () => {
  it('uses offline relations and attaches provenance to wordplay', () => {
    const settings = { ...defaultSettings, method: 'wordplay' as const, words: 'mend', novelty: 0 }
    expect(generate(settings, [])).toEqual([])
    const results = generate(settings, [], undefined, { lexical })
    expect(results).toContainEqual(expect.objectContaining({
      name: 'Repair', evidence: expect.objectContaining({ via: 'mend', source: 'test-wn' }),
      pronunciations: ['R IH0 P EH1 R'],
    }))
  })

  it('keeps pronunciation estimates separate from dictionary matches', () => {
    const [known] = scoreExternal(['repair'], { ...defaultSettings, novelty: 0, syllables: 2 }, [], lexical)
    expect(known.pronunciations).toEqual(['R IH0 P EH1 R'])
    expect(scoreExternal(['repair'], { ...defaultSettings, novelty: 0, syllables: 1 }, [], lexical)).toEqual([])
    const [coined] = scoreExternal(['mendoria'], { ...defaultSettings, novelty: 0 }, [], lexical)
    expect(coined.pronunciations).toBeUndefined()
  })

  it('reuses exact training inputs without changing seeded generation', () => {
    const models = new MarkovModelCache()
    const corpora = activeDatasets(modeWeights.Project)
    const other = { ...defaultSettings, order: defaultSettings.order + 1 }
    expect(models.get(corpora, defaultSettings)).toBe(models.get(corpora, defaultSettings))
    expect(models.get(corpora, defaultSettings)).not.toBe(models.get(corpora, other))
    expect(generate(defaultSettings, corpora, undefined, { modelCache: models })).toEqual(generate(defaultSettings, corpora))
  })
})
