import type { GenerateOptions, Result, Settings } from '@subtlesayak/nonameclature-engine'
import type { PronunciationPack } from '@subtlesayak/nonameclature-engine/lexical'

Object.defineProperty(globalThis, 'fetch', {
  value: () => { throw new Error('The engine attempted to fetch data.') },
})

const { generate, findMeanings, MarkovModelCache, sanitizeSettings, variants } = await import('@subtlesayak/nonameclature-engine')
const { activeDatasets, modeWeights } = await import('@subtlesayak/nonameclature-engine/datasets')
const { LexicalIndex, packFormat, checkMeaningsByLanguage, transliterateIndic, semanticModels } = await import('@subtlesayak/nonameclature-engine/lexical')

function check(condition: unknown, message: string) {
  if (!condition) throw new Error(message)
}

const settings: Settings = sanitizeSettings({ method: 'markov', seed: 'package-smoke-01', count: 6 })
const corpora = activeDatasets(modeWeights.Project)
const options: GenerateOptions = { modelCache: new MarkovModelCache() }
const first: Result[] = generate(settings, corpora, undefined, options)
const repeat: Result[] = generate(settings, corpora, undefined, options)
check(first.length === 6, 'Expected six names from the packaged engine.')
check(JSON.stringify(first) === JSON.stringify(repeat), 'The cached seeded batch changed.')
check(variants(first[0].name, settings, corpora).length > 0, 'The engine did not generate variations.')
check(findMeanings('Sayak').some(meaning => meaning.language === 'hi' && meaning.gloss === 'arrow'), 'The starter glossary is missing.')

const variations = generate(sanitizeSettings({ method: 'family' }), [], undefined, { familyNames: 'Marta, Elena' })
check(variations.some(result => result.name === 'Marlena'), 'The family method is missing.')

const pronunciation: PronunciationPack = {
  id: 'test-sounds', version: '1.0.0', language: 'en', format: packFormat, kind: 'pronunciation',
  pronunciations: { night: ['N AY1 T'], knight: ['N AY1 T'] },
}
const lexical = new LexicalIndex([pronunciation])
check(lexical.homophones('night').includes('knight'), 'The lexical entry point did not load the supplied pack.')
check(checkMeaningsByLanguage('Sayak').languages.some(row =>
  row.language === 'hi' && row.exact.some(entry => entry.gloss === 'arrow')), 'The language comparison API did not find the Hindi entry.')
check(transliterateIndic('മഴ')?.latin === 'maḻa', 'The script guide could not transliterate Malayalam.')
check(semanticModels.some(pack => pack.id === 'potion-multilingual'), 'The multilingual model catalog is missing.')
