import { describe, expect, it } from 'vitest'
import { analyzeNameDna, defaultSettings, generate, graphemes } from '../packages/core/index.ts'
import { editDistance, similarity } from '../packages/core/text.ts'

describe('Name DNA', () => {
  it('preserves the learned length and rhythm while skipping examples and near copies', () => {
    const examples = ['milo', 'nico', 'luca']
    const nameDna = { examples: examples.join(',') }
    const input = { ...defaultSettings, method: 'dna' as const }
    expect(analyzeNameDna(nameDna)).toMatchObject({ usable: 3, length: [4, 4], parts: [1, 1], vowelGroups: [2, 2] })
    const results = generate(input, [], undefined, { nameDna })
    expect(results.length).toBeGreaterThanOrEqual(6)
    expect(generate(input, [], undefined, { nameDna })).toEqual(results)
    for (const item of results) {
      expect(item.name).toMatch(/^[^aeiouy][aeiouy][^aeiouy][aeiouy]$/iu)
      expect(examples.every(example => editDistance(graphemes(item.name.toLowerCase()), graphemes(example)) >= 2)).toBe(true)
      expect(item.sources).toEqual([])
      expect(item.scores.pronunciation).toBeNull()
      expect(item.styleFit).toBeGreaterThan(65)
    }
  })

  it('uses recent favorites only when provided and does not splice unrelated scripts', () => {
    const nameDna = { examples: 'कमल, नयन\nMilo', favorites: ['तरंग', 'カエデ'] }
    const analysis = analyzeNameDna(nameDna)
    expect(analysis).toMatchObject({ usable: 3, learned: 1, vowelGroups: undefined })
    const results = generate({ ...defaultSettings, method: 'dna', min: 2 }, [], undefined, { nameDna })
    expect(results.length).toBeGreaterThan(2)
    expect(results.every(item => /^[\p{Script_Extensions=Devanagari}]+$/u.test(item.name))).toBe(true)
    expect(analyzeNameDna({ examples: nameDna.examples }).learned).toBe(0)
  })

  it('filters close copies of avoided names and ranks away from other similar spellings', () => {
    const settings = { ...defaultSettings, method: 'dna' as const, count: 10 }
    const examples = 'Aeloria, Orintha, Selvarin, Lilwen'
    const generateNames = (avoid?: string) => generate(settings, [], undefined, { nameDna: { examples, avoid } })
    const baseline = generateNames()
    const avoid = baseline[0].name
    const letters = (name: string) => graphemes(name.toLowerCase())
    const resemblance = (names: typeof baseline) => names.reduce((sum, result) => sum + similarity(letters(result.name), letters(avoid)), 0) / names.length
    const results = generateNames(avoid)
    expect(results).toHaveLength(10)
    expect(results).toEqual(generateNames(avoid))
    expect(results.every(result => editDistance(letters(result.name), letters(avoid)) >= 2)).toBe(true)
    expect(resemblance(results)).toBeLessThan(resemblance(baseline.slice(1)))
    expect(generateNames('कमल, नयन')).toEqual(baseline)
    expect(analyzeNameDna({ examples: '', avoid: 'Aeloria, Orintha' }).usable).toBe(0)
  })

  it('favors a tighter positive style when requested and preserves the previous default', () => {
    const settings = { ...defaultSettings, method: 'dna' as const, count: 10 }
    const examples = 'Aeloria, Orintha, Selvarin, Lilwen'
    const run = (adherence?: 'flexible' | 'balanced' | 'close', positives = examples) =>
      generate(settings, [], undefined, { nameDna: { examples: positives, adherence } })
    const flexible = run('flexible')
    const close = run('close')
    const meanFit = (results: typeof close) => results.reduce((sum, result) => sum + (result.styleFit ?? 0), 0) / results.length
    expect(run('balanced')).toEqual(run())
    expect(flexible).toHaveLength(10)
    expect(close).toHaveLength(10)
    expect(meanFit(close)).toBeGreaterThan(meanFit(flexible))
    expect(close).toEqual(run('close'))
    expect(run('close', 'कमल, नयन').length).toBeGreaterThan(0)
  })

  it.each([['milo', 'nico'], ['mira', 'mina']])('fills a short-name batch from %s and %s without near copies', (first, second) => {
    const input = { ...defaultSettings, method: 'dna' as const, count: 10 }
    const options = { nameDna: { examples: first + ', ' + second } }
    const results = generate(input, [], undefined, options)
    expect(results).toHaveLength(10)
    expect(generate(input, [], undefined, options)).toEqual(results)
    for (const { name } of results) {
      expect(name).toMatch(/^[^aeiouy][aeiouy][^aeiouy][aeiouy]$/iu)
      const letters = graphemes(name.toLowerCase())
      expect([first, second].every(example => editDistance(letters, graphemes(example)) >= 2)).toBe(true)
    }
  })

  it('finds distinct options from two short Devanagari examples at the default minimum length', () => {
    const examples = ['कमल', 'नयन']
    const options = { nameDna: { examples: examples.join(', ') } }
    const settings = { ...defaultSettings, method: 'dna' as const }
    for (const seed of ['field-notes-01', 'copper-fern', 'orbit-24']) {
      const results = generate({ ...settings, seed }, [], undefined, options)
      expect(results.length).toBeGreaterThan(0)
      expect(generate({ ...settings, seed }, [], undefined, options)).toEqual(results)
      for (const { name, scores } of results) {
        const letters = graphemes(name)
        expect(name).toMatch(/^[\p{Script_Extensions=Devanagari}]+$/u)
        expect(letters).toHaveLength(4)
        expect(examples.every(example => editDistance(letters, graphemes(example)) >= 2)).toBe(true)
        expect(scores.pronunciation).toBeNull()
      }
    }
  })
})
