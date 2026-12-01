import { describe, expect, it } from 'vitest'
import { defaultSettings, generateWordplay, type WordplayTechnique } from '../packages/core/index.ts'
import { LexicalIndex } from '../packages/lexical/index.ts'

const lexical = new LexicalIndex([
  {
    id: 'test-senses', format: 1, version: '1', language: 'en', kind: 'semantics',
    terms: { pulse: ['heart', 'music', 'legume'], heartbeat: ['heart'], rhythm: ['rhythm', 'recurrence'], night: ['night'], knight: ['knight'],
      cartwheel: ['cartwheel'], capture: ['camera'], community: ['camaraderie'] },
    senses: {
      heart: ['n', 'a heartbeat felt in an artery', ['pulse', 'heartbeat'], []],
      music: ['n', 'a regular rhythm in music', ['pulse', 'beat'], []],
      legume: ['n', 'the edible seeds of a legume', ['pulse'], []],
      rhythm: ['n', 'the basic rhythmic unit in a piece of music', ['rhythm'], []],
      recurrence: ['n', 'recurring at regular intervals', ['rhythm'], []],
      night: ['n', 'the period of darkness', ['night'], []],
      knight: ['n', 'a mounted warrior', ['knight'], []],
      cartwheel: ['n', 'a sideways gymnastic movement', ['cartwheel'], []],
      camera: ['n', 'an instrument for image capture', ['capture', 'camera'], []],
      camaraderie: ['n', 'fellowship and a feeling of community', ['community', 'camaraderie'], []],
    },
  },
  {
    id: 'test-sounds', format: 1, version: '1', language: 'en', kind: 'pronunciation',
    pronunciations: {
      night: ['N AY1 T'], knight: ['N AY1 T'], nyte: ['N AY1 T'], light: ['L AY1 T'], watch: ['W AO1 CH'],
      gloxen: ['G L AA1 K S AH0 N'], gloksen: ['G L AA0 K S AH1 N'],
    },
  },
  {
    id: 'test-metaphors', format: 1, version: '1', language: 'en', kind: 'metaphors',
    metaphors: [{ form: 'inlay', themes: ['repair', 'reuse'], gloss: 'A repair held in place like a fitted piece' }],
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

  it('finds a related double meaning when both readings have independent support', () => {
    const input = { ...settings, words: 'heartbeat', brief: 'Music that follows your heartbeat' }
    const [result] = generateWordplay(input, [], 'double', { lexical })
    expect(result).toMatchObject({ name: 'Pulse', sources: ['heartbeat', 'pulse'],
      evidence: { relation: 'synonym', via: 'heartbeat' },
      wordplay: { readings: [
        { gloss: 'a heartbeat felt in an artery', source: 'test-senses' },
        { gloss: 'a regular rhythm in music', source: 'test-senses' },
      ] } })
    expect(generateWordplay({ ...input, brief: 'Watch your heart beat' }, [], 'double', { lexical })).toEqual([])
  })

  it('ranks two supported readings ahead of a direct cue with a loosely related second reading', () => {
    const input = { ...settings, words: 'heartbeat, rhythm', brief: 'Music that follows your heartbeat' }
    const results = generateWordplay(input, [], 'double', { lexical })
    expect(results[0]).toMatchObject({ name: 'Pulse', sources: ['heartbeat', 'pulse'] })
    expect(results).toContainEqual(expect.objectContaining({ name: 'Rhythm' }))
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

  it('keeps full phrases for phonetic substitutions and combines words that rhyme', () => {
    const substitutions = generateWordplay({ ...settings, max: 24, words: 'night watch party' }, [], 'phonetic', { lexical })
    expect(substitutions).toContainEqual(expect.objectContaining({ name: 'Knight Watch Party',
      wordplay: expect.objectContaining({ sound: expect.objectContaining({ relation: 'homophone' }) }) }))
    const rhymes = generateWordplay({ ...settings, words: 'night, light' }, [], 'rhyme', { lexical })
    expect(rhymes).toContainEqual(expect.objectContaining({ name: 'Night Light',
      wordplay: expect.objectContaining({ sound: expect.objectContaining({ relation: 'rhyme' }) }) }))
    expect(generateWordplay({ ...settings, words: 'night, knight' }, [], 'rhyme', { lexical })).toEqual([])
  })

  it('discovers a dictionary host and uses an attributed metaphor directly', () => {
    const embedded = generateWordplay({ ...settings, words: 'art' }, [], 'embedded', { lexical })
    expect(embedded).toContainEqual(expect.objectContaining({ name: 'Cartwheel', sources: ['art', 'cartwheel'] }))
    const metaphors = generateWordplay({ ...settings, words: 'repair, reuse' }, [], 'metaphor', { lexical })
    expect(metaphors).toContainEqual(expect.objectContaining({ name: 'Inlay',
      evidence: expect.objectContaining({ source: 'test-metaphors', relation: 'metaphor' }) }))
  })

  it('blends words linked to separate brief cues and retains both source records', () => {
    const blends = generateWordplay({ ...settings, words: 'capture, community' }, [], 'portmanteau', { lexical })
    expect(blends).toContainEqual(expect.objectContaining({ name: 'Cameraderie',
      evidence: expect.objectContaining({ via: 'capture', word: 'camera' }),
      contributingEvidence: [expect.objectContaining({ via: 'community', word: 'camaraderie' })],
    }))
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
