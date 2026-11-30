import { describe, expect, it } from 'vitest'
import { defaultSettings, findMeanings, generate } from '../packages/core/index.ts'
import { LexicalIndex } from '../packages/lexical/index.ts'

describe('meaning discovery', () => {
  it('generates a distinct seeded batch with real recorded meanings without a brief or packs', () => {
    const settings = { ...defaultSettings, method: 'meaning' as const }
    const names = generate(settings, [])
    expect(names).toHaveLength(settings.count)
    expect(new Set(names.map(item => item.name)).size).toBe(settings.count)
    expect(names.every(item => item.method === 'meaning' && item.meanings?.[0]?.match === 'exact')).toBe(true)
    expect(generate(settings, [])).toEqual(names)
    expect(generate({ ...settings, seed: 'another seed' }, [])).not.toEqual(names)
  })

  it('prioritizes direct spellings and distinguishes related forms with citations', () => {
    const readings = findMeanings('Sayak')
    expect(readings).toEqual([
      expect.objectContaining({ language: 'hi', native: 'सायक', gloss: 'arrow', match: 'exact', sourceUrl: expect.any(String) }),
      expect.objectContaining({ language: 'sa', form: 'sayaka', match: 'related', sourceUrl: expect.any(String) }),
      expect.objectContaining({ language: 'ml', native: 'സായകം', form: 'sayakam', match: 'related', sourceUrl: expect.any(String) }),
    ])
    expect(findMeanings('Sayamx')).toEqual([])
    const results = generate({ ...defaultSettings, method: 'meaning', words: 'Sayak', meaningLanguage: 'hi' }, [])
    expect(results[0]).toMatchObject({ name: 'Sayak', scores: { pronunciation: null } })
    const native = generate({
      ...defaultSettings, method: 'meaning', words: 'arrow', meaningLanguage: 'ml', vocabularyScript: 'native', min: 1,
    }, [])
    expect(native.map(item => item.name)).toContain('സായകം')
  })

  it('uses exact multilingual spellings from installed packs and avoids false matches on glosses', () => {
    const lexical = new LexicalIndex([{
      format: 1, id: 'test', version: '1', kind: 'vocabulary', language: 'mul',
      forms: [{ form: 'hikari', native: '光', language: 'ja', gloss: 'light', labels: ['light'], record: '1' }],
    }])
    expect(findMeanings('light', lexical)).toEqual([])
    expect(findMeanings('光', lexical)).toEqual([expect.objectContaining({ form: 'hikari', match: 'exact', source: 'test' })])
    expect(generate({
      ...defaultSettings, method: 'meaning', words: 'light', meaningLanguage: 'ja', vocabularyScript: 'native', min: 1,
    }, [], undefined, { lexical })[0]).toMatchObject({ name: '光', explanation: 'light', scores: { pronunciation: null } })
  })
})
