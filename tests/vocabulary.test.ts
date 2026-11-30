import { expect, it } from 'vitest'
import { defaultSettings, generate } from '../packages/core/index.ts'
import { LexicalIndex } from '../packages/lexical/index.ts'
import { readPack, type LexicalPack, type PackManifest } from '../packages/lexical/types.ts'

const packs: LexicalPack[] = [
  {
    id: 'test-vocabulary', version: '1', kind: 'vocabulary', language: 'mul', format: 1,
    forms: [
      { form: 'hikari', native: '光', language: 'ja', labels: ['light'], gloss: 'the light', record: '1' },
      { form: 'tomosu', native: '灯す', language: 'ja', labels: ['to light'], gloss: 'to light', record: '2' },
      { form: 'guang', native: '光', reading: 'guang1', language: 'zh', labels: ['light'], gloss: 'the light', record: '3' },
      { form: 'garden', language: 'en', labels: ['garden'], gloss: 'the garden', record: '4',
        origin: { language: 'French (Anglo-Norman)', form: 'gardin' } },
      { form: 'daraja', language: 'sw', labels: ['bridge'], gloss: 'the bridge', record: '5' },
    ],
  },
  {
    id: 'test-metaphors', version: '1', kind: 'metaphors', language: 'en', format: 1,
    metaphors: [
      { form: 'inlay', themes: ['repair', 'reuse'], gloss: 'A fitted piece suggests a repair that becomes part of the whole.' },
    ],
  },
]
const lexical = new LexicalIndex(packs)

it('finds language-specific vocabulary and does not conflate the noun and verb senses', () => {
  expect(lexical.vocabulary(['light'], 'ja', 'latin').map(match => match.word)).toEqual(['hikari'])
  expect(lexical.vocabulary(['to light'], 'ja', 'native').map(match => match.word)).toEqual(['灯す'])
  expect(lexical.vocabulary(['bridge'], 'sw', 'native').map(match => match.word)).toEqual(['daraja'])
  expect(lexical.vocabulary(['light'], 'sw', 'latin')).toEqual([])
})

it('looks up attested transliterations by original or Latin spelling', () => {
  expect(lexical.transliterations('光', 'ja')).toEqual([{ native: '光', latin: 'hikari', source: 'test-vocabulary' }])
  expect(lexical.transliterations('guang1', 'zh')).toEqual([{ native: '光', latin: 'guang1', source: 'test-vocabulary' }])
  expect(lexical.transliterations('guang', 'ja')).toEqual([])
})

it('offers a recorded donor as a root and keeps original-script results in the requested language', () => {
  const settings = { ...defaultSettings, method: 'roots' as const, words: 'garden', novelty: 0, min: 1 }
  expect(generate(settings, [], undefined, { lexical })).toContainEqual(expect.objectContaining({
    name: 'Gardin', evidence: expect.objectContaining({
      relation: 'vocabulary', form: expect.objectContaining({ origin: { language: 'French (Anglo-Norman)', form: 'gardin' } }),
    }),
  }))
  expect(generate({ ...settings, words: 'light', vocabularyLanguage: 'ja', vocabularyScript: 'native' }, [], undefined, { lexical }))
    .toEqual([expect.objectContaining({ name: '光', scores: expect.objectContaining({ pronunciation: null }) })])
})

it('uses analogies as source-attributed suggestions when their themes match', () => {
  expect(lexical.metaphors(['unrelated'])).toEqual([])
  const settings = { ...defaultSettings, method: 'wordplay' as const, words: 'repair, reuse', novelty: 0 }
  expect(generate(settings, [], undefined, { lexical })).toContainEqual(expect.objectContaining({
    name: 'Inlay', evidence: expect.objectContaining({ source: 'test-metaphors', relation: 'metaphor', via: 'repair' }),
  }))
})

it('checks the structure and advertised entry counts for the new pack kinds', () => {
  for (const pack of packs) {
    const manifest = { ...pack, entries: pack.kind === 'vocabulary' ? 5 : 1 } as unknown as PackManifest
    expect(readPack(JSON.stringify(pack), manifest)).toEqual(pack)
    expect(() => readPack(JSON.stringify(pack), { ...manifest, entries: 99 })).toThrow(/catalog is incomplete/)
  }
})
