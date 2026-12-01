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
})
