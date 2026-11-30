import { describe, expect, it } from 'vitest'
import { defaultSettings, generateWordplay, type WordplayTechnique } from '../packages/core/index.ts'
import { LexicalIndex } from '../packages/lexical/index.ts'

const lexical = new LexicalIndex([
  {
    id: 'test-senses', format: 1, version: '1', language: 'en', kind: 'semantics',
    terms: { pulse: ['heart', 'music', 'legume'], night: ['night'], knight: ['knight'] },
    senses: {
      heart: ['n', 'a heartbeat felt in an artery', ['pulse', 'heartbeat'], []],
      music: ['n', 'a regular rhythm in music', ['pulse', 'beat'], []],
      legume: ['n', 'the edible seeds of a legume', ['pulse'], []],
      night: ['n', 'the period of darkness', ['night'], []],
      knight: ['n', 'a mounted warrior', ['knight'], []],
    },
  },
  {
    id: 'test-sounds', format: 1, version: '1', language: 'en', kind: 'pronunciation',
    pronunciations: {
      night: ['N AY1 T'], knight: ['N AY1 T'], nyte: ['N AY1 T'], light: ['L AY1 T'], watch: ['W AO1 CH'],
      gloxen: ['G L AA1 K S AH0 N'], gloksen: ['G L AA0 K S AH1 N'],
    },
  },
])
const settings = { ...defaultSettings, novelty: 0 }

describe('Wordplay Lab', () => {
  it.each([
    ['portmanteau', 'camera, camaraderie', 'Cameraderie'],
    ['embedded', 'art, smart', 'Smart'],
    ['embedded', 'sync, syntax', 'Synctax'],
    ['compound', 'moon, grove', 'Moon Grove'],
    ['acronym', 'Local Archive and Sync Toolkit', 'LAST'],
    ['variation', 'photo', 'Foto'],
  ] as const)('makes an explainable %s from %s offline', (technique, words, expected) => {
    const results = generateWordplay({ ...settings, words }, [], technique)
    expect(results).toContainEqual(expect.objectContaining({
      name: expected, sources: expect.any(Array), explanation: expect.stringMatching(/[“”]/u),
      wordplay: expect.objectContaining({ technique }),
    }))
    expect(results.every(item => item.wordplay?.technique === technique)).toBe(true)
  })

  it('chooses two distinct readings supported by the brief', () => {
    const input = { ...settings, words: 'pulse', brief: 'Music that follows the heartbeat' }
    expect(generateWordplay(input, [], 'double')).toEqual([])
    const [result] = generateWordplay(input, [], 'double', { lexical })
    expect(result).toMatchObject({ name: 'Pulse', wordplay: { readings: [
      { gloss: 'a heartbeat felt in an artery', source: 'test-senses' },
      { gloss: 'a regular rhythm in music', source: 'test-senses' },
    ] } })
  })

  it('uses attested homophones and gives contextual rhymes separate evidence', () => {
    const results = generateWordplay({ ...settings, words: 'night, watch' }, [], 'phonetic', { lexical })
    expect(results).toContainEqual(expect.objectContaining({
      name: 'Knight Watch',
      wordplay: { technique: 'phonetic', sound: { source: 'test-sounds', original: 'N AY1 T', replacement: 'N AY1 T', relation: 'homophone' } },
    }))
    expect(results.some(item => /nyte|light/iu.test(item.name))).toBe(false)
    expect(generateWordplay({ ...settings, words: 'gloxen, gloksen' }, [], 'phonetic', { lexical })).toEqual([])
    const rhymes = generateWordplay({ ...settings, words: 'night, light' }, [], 'variation', { lexical })
    expect(rhymes.some(item => item.wordplay?.sound?.relation === 'rhyme')).toBe(true)
  })

  it('keeps a mixed batch diverse, deterministic, unique, and within filters', () => {
    const input = { ...settings, words: 'night, watch, art, smart, photo, pulse', max: 14, regex: '^[a-z ]+$' }
    const results = generateWordplay(input, [], 'all', { lexical })
    expect(results).toEqual(generateWordplay(input, [], 'all', { lexical }))
    expect(new Set(results.map(item => item.name.toLowerCase().replaceAll(' ', ''))).size).toBe(results.length)
    const styles = new Set<WordplayTechnique | undefined>(results.map(item => item.wordplay?.technique))
    expect(styles.size).toBeGreaterThanOrEqual(5)
    expect(results.every(item => item.name.length <= 14 && /^[a-z ]+$/iu.test(item.name))).toBe(true)
    expect(generateWordplay({ ...input, starts: 'qxyz' }, [], 'all', { lexical })).toEqual([])
  })

  it('preserves Unicode graphemes and Username formatting', () => {
    const results = generateWordplay({ ...settings, mode: 'Username', words: 'നിലാവ്, വനം', includes: 'വനം' }, [], 'compound')
    expect(results.map(item => item.name)).toContain('നിലാവ്_വനം')
  })
})
