import { describe, expect, it } from 'vitest'
import { analyzeNameDna, defaultSettings, generate, graphemes } from '../packages/core/index.ts'
import { editDistance } from '../packages/core/text.ts'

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
