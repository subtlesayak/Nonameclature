import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { generate, sanitizeSettings, type Candidate } from '../packages/core/index.ts'
import { checkMeaningsByLanguage } from '../packages/core/meaning-check.ts'
import { createSemanticScorer } from '../packages/core/semantic.ts'
import { readEmbeddings } from '../packages/lexical/embeddings.ts'
import { indicPack } from '../packages/lexical/indic-catalog.ts'
import { transliterateIndic } from '../packages/lexical/indic-transliteration.ts'
import { LexicalIndex } from '../packages/lexical/index.ts'
import { multilingualModel } from '../packages/lexical/multilingual-model-catalog.ts'
import { readPack, type PackManifest } from '../packages/lexical/types.ts'

function packBytes(pack: PackManifest) {
  return readFileSync(new URL('../apps/web/public/' + pack.path, import.meta.url))
}

const dictionaryArchive = packBytes(indicPack)
const modelArchive = packBytes(multilingualModel)
const lexical = new LexicalIndex([readPack(gunzipSync(dictionaryArchive).toString('utf-8'), indicPack)])
const model = readEmbeddings(gunzipSync(modelArchive), multilingualModel)

const row = (spelling: string, language: string) =>
  checkMeaningsByLanguage(spelling, lexical).languages.find(item => item.language === language)!
const external = (name: string): Candidate => ({ name, sources: [], explanation: '', method: 'ai' })

describe('local multilingual evidence', () => {
  it('validates the published dictionary and model archives', () => {
    for (const [archive, manifest] of [[dictionaryArchive, indicPack], [modelArchive, multilingualModel]] as const) {
      expect(archive.byteLength).toBe(manifest.bytes)
      expect(createHash('sha256').update(archive).digest('hex')).toBe(manifest.sha256)
    }
  })

  it('distinguishes an exact Hindi meaning, a related Malayalam form, and a local miss', () => {
    expect(row('Sayak', 'hi').exact).toContainEqual(expect.objectContaining({ native: 'सायक', gloss: 'arrow' }))
    expect(row('Sayak', 'ml').related).toContainEqual(expect.objectContaining({ native: 'സായകം' }))
    expect(row('Sayak', 'ml').exact).toEqual([])
    expect(row('Sayak', 'en')).toMatchObject({ exact: [], related: [], similarLatin: [] })
  })

  it('shows the recorded spelling and IPA separately from a generated Latin guide', () => {
    expect(row('जल', 'hi').exact).toContainEqual(expect.objectContaining({
      reading: 'jal', gloss: 'water', ipa: ['/d͡ʒəl/', '[d͡ʒɐl]'],
      sourceUrl: 'https://en.wiktionary.org/wiki/%E0%A4%9C%E0%A4%B2#Hindi',
    }))
    expect(checkMeaningsByLanguage('जल').scriptGuide).toEqual({ script: 'Devanagari', latin: 'jala' })
    expect(transliterateIndic('സായകം')).toEqual({ script: 'Malayalam', latin: 'sāyakaṁ' })
    expect(transliterateIndic('കൊച്ചി')).toEqual({ script: 'Malayalam', latin: 'kocci' })
    expect(transliterateIndic('ആകാശം മഴ')).toEqual({ script: 'Malayalam', latin: 'ākāśaṁ maḻa' })
    expect(transliterateIndic('മഴa')).toBeUndefined()
    expect(transliterateIndic('Sayak')).toBeUndefined()
  })

  it('labels accent-folded Latin spellings as separate from exact matches', () => {
    expect(row('mala', 'ml').similarLatin).toContainEqual(expect.objectContaining({ reading: 'maḻa', native: 'മഴ' }))
    expect(row('mala', 'ml').exact).not.toContainEqual(expect.objectContaining({ native: 'മഴ' }))
    expect(row('maḻa', 'ml').exact).toContainEqual(expect.objectContaining({ native: 'മഴ' }))
    expect(row('മഴ', 'ml').similarLatin).toEqual([])
  })

  it('ranks supported cross-language concepts with their actual vectors', () => {
    const semantic = createSemanticScorer(model, sanitizeSettings({ words: 'जल', vocabularyLanguage: 'hi' }), { multilingual: true })!
    const unrelated = semantic(external('moon'))!
    expect(semantic(external('water'))).toBeGreaterThan(unrelated + .4)
    expect(semantic(external('വെള്ളം'))).toBeGreaterThan(unrelated + .4)
    expect(semantic(external('Qzxplmy'))).toBeUndefined()
    expect(semantic({ ...external('water'), method: 'meaning',
      meanings: [{ language: 'ja', form: 'water', gloss: 'water', source: 'fixture', match: 'exact' }] })).toBeUndefined()
  })

  it('uses the intended sense and annotates native candidates without an English pronunciation score', () => {
    const settings = sanitizeSettings({
      method: 'meaning', meaningLanguage: 'ml', vocabularyScript: 'native', words: 'മഴ',
      brief: 'Rain falling from a cloud', min: 1,
    })
    const semantic = createSemanticScorer(model, settings, { multilingual: true })
    const names = generate(settings, [], undefined, { lexical, semantic })
    const rain = names.find(candidate => candidate.name === 'മഴ')!
    expect(rain.semanticSimilarity).toBeGreaterThan(.5)
    expect(rain.scores.pronunciation).toBeNull()
    expect(rain.explanation).toContain('rain')
    expect(rain.meanings?.[0]?.ipa).toContain('/mɐɻɐ/')
    expect(generate(settings, [], undefined, { lexical, semantic })).toEqual(names)
    const disabled = { ...settings, semanticInfluence: 0 }
    expect(generate(disabled, [], undefined, { lexical, semantic }))
      .toEqual(generate(disabled, [], undefined, { lexical }))
  })
})
