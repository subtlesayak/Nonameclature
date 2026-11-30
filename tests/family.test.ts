import { expect, it } from 'vitest'
import { defaultSettings, generate, graphemes } from '../packages/core/index.ts'

const settings = { ...defaultSettings, method: 'family' as const }

it('combines recognizable fragments of two family names and records both sources', () => {
  const source = { familyNames: 'Marta\nElena\nMARTA' }
  const results = generate(settings, [], undefined, source)
  expect(results).toContainEqual(expect.objectContaining({
    name: 'Marlena', sources: ['Marta', 'Elena'], method: 'family',
    explanation: expect.stringContaining('“mar” from Marta and “lena” from Elena'),
  }))
  expect(results.every(item => item.sources.every(name => name === 'Marta' || name === 'Elena'))).toBe(true)
  expect(results.every(item => item.name !== 'Marta' && item.name !== 'Elena')).toBe(true)
  expect(results).toEqual(generate(settings, [], undefined, source))
  expect(new Set(results.map(item => item.name)).size).toBe(results.length)
})

it('uses only the private input for Family tree and supports one-name variations', () => {
  expect(generate({ ...settings, words: 'Marta, Elena' }, [])).toEqual([])
  const results = generate(settings, [], undefined, { familyNames: 'Ravi' })
  expect(results.some(item => item.name === 'Ravina')).toBe(true)
  expect(results.every(item => item.sources.length === 1 && item.sources[0] === 'Ravi')).toBe(true)
})

it('keeps native-script graphemes intact and applies inherited rules', () => {
  const input = { ...settings, min: 2, max: 4, regex: '^[\\p{Script=Malayalam}]+$', starts: 'മേ' }
  const results = generate(input, [], undefined, { familyNames: 'മേഘന, അനൂപ്' })
  expect(results.length).toBeGreaterThan(0)
  for (const item of results) {
    expect(item.name).toMatch(/^മേ[\p{Script=Malayalam}]+$/u)
    expect(graphemes(item.name).length).toBeLessThanOrEqual(4)
  }
})
