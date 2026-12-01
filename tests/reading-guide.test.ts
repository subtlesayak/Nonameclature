import { describe, expect, it } from 'vitest'
import { readingGuide } from '../packages/core/reading-guide.ts'
import { nameConstraints, sanitizeSettings } from '../packages/core/index.ts'
import type { Candidate } from '../packages/core/types.ts'
import type { WordForm } from '../packages/lexical/types.ts'

const candidate = (name: string, form?: Partial<WordForm>): Candidate => ({
  name, method: 'roots', explanation: '', sources: [],
  ...(form && { evidence: { word: name, via: '', source: 'wold', relation: 'vocabulary', gloss: '', weight: 1,
    form: { form: name, gloss: '', labels: [], record: '1', language: 'ja', ...form } } }),
})

describe('language-specific reading guides', () => {
  it('groups Japanese kana and analyzes recorded romanized moras', () => {
    expect(readingGuide(candidate('かいしゃいん'))?.units).toEqual(['か', 'い', 'しゃ', 'い', 'ん'])
    expect(readingGuide(candidate('光', { form: 'hikari', native: '光' }))).toEqual({
      language: 'ja', kind: 'mora', units: ['hi', 'ka', 'ri'],
    })
    expect(readingGuide(candidate('gakkō', { form: 'gakkō' }))?.units).toEqual(['ga', 'k', 'ko', 'o'])
    expect(readingGuide(candidate('光月', { form: 'hikari', native: '光' }))).toBeUndefined()
  })

  it('reports Pinyin tone numbers and regular Swahili stress from matching records', () => {
    expect(readingGuide(candidate('灰尘', { form: 'huichen', native: '灰尘', reading: 'hui1chen2', language: 'zh' })))
      .toEqual({ language: 'zh', kind: 'syllable', units: ['hui1', 'chen2'] })
    expect(readingGuide(candidate('nyota', { language: 'sw' })))
      .toEqual({ language: 'sw', kind: 'syllable', units: ['nyo', 'ta'], stress: 0 })
    expect(readingGuide(candidate('mchanga', { language: 'sw' }))).toBeUndefined()
    expect(readingGuide(candidate('maison', { language: 'fr' }))).toBeUndefined()
  })

  it('uses supported syllable counts and keeps Japanese mora counts separate', () => {
    const filter = nameConstraints(sanitizeSettings({ min: 1, syllables: 2 }))
    expect(filter('saa', candidate('saa', { language: 'sw' }))).toBe(true)
    expect(filter('灰尘', candidate('灰尘', { native: '灰尘', reading: 'hui1chen2', language: 'zh' }))).toBe(true)
    expect(filter('tsuki', candidate('tsuki', { language: 'ja' }))).toBe(false)
    expect(filter('maison', candidate('maison', { language: 'fr' }))).toBe(false)
  })
})
