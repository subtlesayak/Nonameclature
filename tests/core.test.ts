import { describe, expect, it } from 'vitest'
import { defaultSettings, generate, graphemes, sanitizeSettings, scoreExternal, seededRandom, trainMarkov, variants, type Dataset, type Result } from '../packages/core/index.ts'
import { editDistance } from '../packages/core/text.ts'
import { portmanteau } from '../packages/core/engines.ts'
import { MarkovModelCache } from '../packages/core/markov.ts'
import { activeDatasets, datasets, importCorpus, importCorpusColumn, modeWeights, parseCorpusCsv } from '../packages/datasets/index.ts'

const corpus = (words: string[]): Dataset => ({ id: words[0], name: words[0], language: 'und', source: 'test', license: 'CC0-1.0', words })
const markov = { order: 2, prior: 0, backoff: true, mix: 'weighted' } as const
const camera = { ...defaultSettings, brief: 'Connect cameras and lenses', words: 'camera, camaraderie, lens, sync' }
const inputs = activeDatasets(modeWeights.Project)

describe('Markov model', () => {
  it('treats a sampled word ending as terminal when backoff is enabled', () => {
    const data = [{ dataset: corpus(['aba', 'babac']), weight: 1 }]
    const sample = trainMarkov(data, markov)
    expect(sample(() => 0, 16)).toBe('aba')
  })
  it('bounds cyclic chains and never returns a partial overlong word', () => {
    const sample = trainMarkov([{ dataset: corpus(['aaaaaz']), weight: 1 }], { ...markov, order: 1 })
    expect(sample(() => 0, 4)).toBeUndefined()
  })
  it('keeps proportional weights invariant and ignores disabled datasets', () => {
    const left = { dataset: corpus(['amber', 'andor']), weight: 25 }
    const right = { dataset: corpus(['velar', 'venor']), weight: 75 }
    const a = trainMarkov([left, right], { ...markov, prior: .1 })
    const b = trainMarkov([{ ...left, weight: 1 }, { ...right, weight: 3 }, { dataset: corpus(['zzz']), weight: 0 }], { ...markov, prior: .1 })
    const r1 = seededRandom('same'), r2 = seededRandom('same')
    expect(Array.from({ length: 30 }, () => a(r1, 18))).toEqual(Array.from({ length: 30 }, () => b(r2, 18)))
  })
  it('changes the probability of an initial token when corpus weights change', () => {
    const a = corpus(['amber']), b = corpus(['velor'])
    const weights = (first: number) => [{ dataset: a, weight: first }, { dataset: b, weight: 100 - first }]
    expect(trainMarkov(weights(75), markov)(() => .5, 10)).toBe('amber')
    expect(trainMarkov(weights(25), markov)(() => .5, 10)).toBe('velor')
  })
  it('keeps English spelling evidence specific to the sampled transitions', () => {
    const english = { dataset: { ...corpus(['amber']), language: 'en' }, weight: 1 }
    const indian = { dataset: { ...corpus(['sayak']), language: 'mul' }, weight: 100 }
    const sample = trainMarkov([english, indian], { ...markov, order: 5 })
    expect(sample.sampleName(() => .5, 12, ['a', 'm'])).toEqual({ name: 'amber', englishSupported: true })
    expect(sample.sampleName(() => .5, 12, ['s', 'a'])).toEqual({ name: 'sayak', englishSupported: false })

    const shared = trainMarkov([english, { ...indian, dataset: { ...indian.dataset, words: ['amber'] } }], markov)
    expect(shared.sampleName(() => 0, 12)).toEqual({ name: 'amber', englishSupported: false })
  })
  it('joins corpora by position and stops at the shorter corpus', () => {
    const sample = trainMarkov([{ dataset: corpus(['foo', 'extra']), weight: 1 }, { dataset: corpus(['bar']), weight: 1 }],
      { ...markov, order: 5, mix: 'join' })
    expect(sample(() => 0.5, 24)).toBe('foo bar')
    expect(sample(() => 0.5, 6)).toBeUndefined()
  })
  it('reports an overlong joined row instead of discarding the selected corpora', () => {
    const prefix = { dataset: corpus(['a_b_c_d_e_f_g_h']), weight: 1 }
    const tail = { dataset: corpus(['i']), weight: 1 }
    const settings = { ...markov, mix: 'join' as const }
    expect(() => trainMarkov([prefix, tail], settings, ['milo'])).toThrow(/up to 8 parts/)
    const mixed = { dataset: corpus(['a_b_c_d_e_f_g_h', 'foo']), weight: 1 }
    const repeatedTail = { dataset: corpus(['i', 'bar']), weight: 1 }
    expect(trainMarkov([mixed, repeatedTail], settings)(() => .5, 16)).toBe('foo bar')
  })
  it('trains the components of underscored rows independently', () => {
    const sample = trainMarkov([{ dataset: corpus(['mira_voss', 'noli_ross']), weight: 1 }], { ...markov, order: 5 })
    const random = seededRandom('multipart')
    const output = new Set(Array.from({ length: 60 }, () => sample(random, 16)))
    expect(output).toEqual(new Set(['mira voss', 'mira ross', 'noli voss', 'noli ross']))
  })
  it('uses the requested name format without changing the model’s automatic format', () => {
    const single = trainMarkov([{ dataset: corpus(['mira', 'noli']), weight: 1 }], { ...markov, order: 5 })
    const multiple = trainMarkov([{ dataset: corpus(['mira_voss_smith']), weight: 1 }], { ...markov, order: 5 })
    expect(single.sampleName(() => 0, 12, undefined, 2)?.name).toBe('mira mira')
    expect(single(() => 0, 12)).toBe('mira')
    expect(multiple.sampleName(() => 0, 18, undefined, 1)?.name).toBe('mira')
    expect(multiple.sampleName(() => 0, 18, undefined, 2)?.name).toBe('mira voss')
    expect(multiple(() => 0, 18)).toBe('mira voss smith')
    expect(multiple.sampleName(() => 0, 8, undefined, 2)).toBeUndefined()
  })
  it('allows shorter observed rows for Person and Place without changing legacy and joined models', () => {
    const data = [{ dataset: corpus(['mira', 'noli', 'tavi', 'marta', 'elena_voss']), weight: 100 }]
    const cache = new MarkovModelCache()
    const settings = { ...markov, order: 5 }
    const legacy = cache.get(data, { ...settings, mode: 'Project' })
    const person = cache.get(data, { ...settings, mode: 'Person' })
    const place = cache.get(data, { ...settings, mode: 'Place', mix: 'append' })
    for (const sample of [person, place]) {
      const random = seededRandom('purpose-shapes')
      const names = Array.from({ length: 60 }, () => sample(random, 16))
      expect(names.filter(name => name && !name.includes(' ')).length).toBeGreaterThan(35)
      expect(names.some(name => name?.endsWith(' voss'))).toBe(true)
    }
    expect(legacy(() => .5, 16)).toMatch(/ voss$/)
    const joined = cache.get([...data, { dataset: corpus(['ross', 'mora']), weight: 100 }], { ...settings, mode: 'Person', mix: 'join' })
    expect(joined(() => .5, 16)).toMatch(/ (?:ross|mora)$/)
  })
  it('treats combining marks and Malayalam syllables as grapheme clusters', () => {
    expect(graphemes('e\u0301')).toHaveLength(1)
    expect(graphemes('കി')).toHaveLength(1)
    const sample = trainMarkov([{ dataset: corpus(['കിനാവ്']), weight: 1 }], markov)
    expect(sample(() => .2, 10)).toBe('കിനാവ്')
  })
})

describe('generation and corpus handling', () => {
  it.each(['Person', 'Place'] as const)('fills a repeatable %s batch with its own default training lists', mode => {
    const reference = mode === 'Person' ? 'indian-given-names' : 'world-cities'
    const corpora = activeDatasets(modeWeights[mode])
    expect(corpora.map(({ dataset }) => dataset.id)).toContain(reference)
    for (const seed of ['field-notes-01', 'copper-fern', 'orbit-24']) {
      const settings = sanitizeSettings({ ...defaultSettings, mode, seed })
      expect(settings.mode).toBe(mode)
      const batch = generate(settings, corpora)
      expect(batch).toHaveLength(settings.count)
      expect(batch).toEqual(generate(settings, corpora))
      expect(batch.every(result => result.method === 'markov')).toBe(true)
      expect(batch.some(result => !result.name.includes(' '))).toBe(true)
    }
  })
  it('is repeatable, unique, ranked, and bounded', () => {
    const first = generate(camera, inputs)
    expect(first.length).toBe(camera.count)
    expect(first).toEqual(generate(camera, inputs))
    expect(first).not.toEqual(generate({ ...camera, seed: 'comparison' }, inputs))
    expect(new Set(first.map(item => item.name)).size).toBe(first.length)
    expect(first.map(item => item.score)).toEqual(first.map(item => item.score).sort((a, b) => b - a))
    expect(generate(camera, inputs, () => true)).toEqual([])
  })
  it('emits ranked snapshots without changing the completed seeded batch', () => {
    const previews: Result[][] = []
    const complete = generate(camera, inputs, undefined, { onProgress: preview => previews.push(preview) })
    expect(previews.length).toBeGreaterThan(1)
    expect(previews[0]).toHaveLength(4)
    for (const preview of previews) {
      expect(preview.length).toBeLessThanOrEqual(camera.count)
      expect(preview.map(item => item.score)).toEqual(preview.map(item => item.score).sort((a, b) => b - a))
    }
    expect(complete).toEqual(generate(camera, inputs))
  })
  it('applies case-insensitive filters, novelty, and similarity', () => {
    const known = [{ dataset: corpus(['lensync']), weight: 100 }]
    const settings = { ...camera, starts: 'LEN', ends: 'ync', includes: 'Y', novelty: 1, regex: '^[a-z]+$' }
    const filtered = scoreExternal(['lensync', 'Lenvync', 'Lensinc', 'Lenvync', '✨'], settings, known)
    expect(filtered.map(item => item.name)).toEqual(['Lenvync'])
    expect(editDistance(graphemes('ab'), graphemes('ba'))).toBe(1)
    expect(() => generate({ ...camera, regex: '[' }, inputs)).toThrow(/valid regular expression/)
  })
  it('formats multipart names and rejects training rows and prompt copies', () => {
    const rows = [{ dataset: corpus(['mira_voss', 'noli_ross']), weight: 1 }]
    const settings = { ...defaultSettings, ...markov, method: 'markov' as const, order: 5, novelty: 1, syllables: 3, starts: 'mi' }
    expect(generate(settings, rows).map(result => result.name)).toEqual(['Mira Ross'])
    expect(generate({ ...settings, mode: 'Username' }, rows).map(result => result.name)).toEqual(['mira_ross'])
    expect(generate({ ...settings, words: 'mira', syllables: 0 }, [])).toEqual([])
  })
  it('uses recognizable inspiration in Markov with weighted, appended, or disabled corpora', () => {
    const settings = { ...defaultSettings, method: 'markov' as const, mode: 'Brand' as const,
      words: 'dayan, darith, shaeli, davanna' }
    for (const corpora of [activeDatasets(modeWeights.Brand), []]) {
      for (const mix of ['weighted', 'append'] as const) {
        const results = generate({ ...settings, mix }, corpora)
        expect(results).toHaveLength(settings.count)
        expect(results).toEqual(generate({ ...settings, mix }, corpora))
        expect(results.every(item => item.sources.length && /day|dari|shae|davan/i.test(item.name))).toBe(true)
        expect(results.some(item => settings.words.split(', ').includes(item.name.toLowerCase()))).toBe(false)
      }
    }
  })
  it('reserves room for inspiration and corpus fragments in joined Markov names', () => {
    const settings = { ...defaultSettings, method: 'markov' as const, mode: 'Brand' as const, mix: 'join' as const,
      words: 'dayan, darith, shaeli, davanna' }
    const results = generate(settings, activeDatasets(modeWeights.Brand))
    expect(results).toHaveLength(settings.count)
    expect(results.every(item => item.sources.length && /^(day|dari|shae|dava)/i.test(item.name)
      && item.name.split(' ').length === 4 && graphemes(item.name).length <= settings.max)).toBe(true)
  })
  it('does not score Indian-guided names as English when a small English list is included', () => {
    const settings = { ...defaultSettings, method: 'markov' as const, words: 'Sayak, Sajith, Sheenu, Savanna' }
    const corpora = activeDatasets({ 'indian-given-names': 100, studio: 1 })
    const results = generate(settings, corpora)
    expect(results).toHaveLength(settings.count)
    expect(results).toEqual(generate(settings, corpora))
    expect(results.every(item => item.sources.length && item.scores.pronunciation === null)).toBe(true)
  })
  it('supports every procedural method and bounded variants', () => {
    for (const method of ['markov', 'blend', 'phonetic', 'syllable', 'roots', 'wordplay'] as const) {
      const result = generate({ ...camera, method }, inputs)
      expect(result.length, method).toBeGreaterThan(0)
      expect(result.every(item => item.method === method), method).toBe(true)
    }
    expect(portmanteau('lens', 'sync', seededRandom('test'))).toBe('lensync')
    const result = variants('Lensync', camera, inputs)
    expect(result.length).toBeGreaterThan(0)
    expect(result.every(item => item.method === 'mutation' && item.name !== 'Lensync')).toBe(true)
  })
  it('imports Unicode and validates metadata, duplicates, and empty input', () => {
    const dataset = importCorpus('Élan, e\u0301lan, നിലാവ്\nvela\nMira_Voss\nfoo__bar\n😀', 'corpus.csv')
    expect(dataset).toMatchObject({ words: ['élan', 'നിലാവ്', 'vela', 'mira_voss'], source: 'corpus.csv', license: 'User-provided' })
    expect(() => importCorpus('only', 'file.txt')).toThrow(/two distinct/)
    expect(datasets.every(dataset => dataset.source && dataset.license && dataset.language)).toBe(true)
    expect(sanitizeSettings({ mode: 'invalid', count: 0, min: 29, max: 4, ranking: { novelty: 200 } }))
      .toMatchObject({ mode: 'Project', count: 1, min: 29, max: 29, ranking: { novelty: 100 } })
  })

  it('imports only the selected CSV column, with headers and quoted records handled separately', () => {
    const rows = parseCorpusCsv('\uFEFFCountry,Name,Notes\r\nIndia,"Mira Voss","First, second\r\nand ""third"""\r\n\r\nGreece,Noli Ross,\r\nIndia,MIRA VOSS')
    expect(rows).toEqual([
      ['Country', 'Name', 'Notes'],
      ['India', 'Mira Voss', 'First, second\r\nand "third"'],
      ['Greece', 'Noli Ross', ''],
      ['India', 'MIRA VOSS'],
    ])
    expect(importCorpusColumn(rows, 'names.csv', 1, true)).toMatchObject({
      words: ['mira_voss', 'noli_ross'], source: 'names.csv', license: 'User-provided',
    })
    expect(importCorpusColumn(rows, 'names.csv', 0, false).words).toEqual(['country', 'india', 'greece'])
    expect(() => importCorpusColumn(rows, 'names.csv', 3, true)).toThrow(/existing CSV column/)
    expect(() => parseCorpusCsv('Country,Name\nIndia,"Mira')).toThrow(/quoted field/)
  })
})
