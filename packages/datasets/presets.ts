import type { Dataset } from '../core/types.ts'
import { namePresetRows } from './name-presets-data.ts'

export const presetCategories = {
  studio: 'Studio basics',
  nature: 'Nature and animals',
  people: 'Given names',
  places: 'Places',
  languages: 'World languages',
  food: 'Food and drink',
  arts: 'Arts and culture',
  science: 'Science and technology',
  everyday: 'Everyday life',
  myth: 'Mythology and folklore',
} as const

export type PresetCategory = keyof typeof presetCategories

const sources = {
  wordnet: {
    source: 'Open English WordNet Plus 2025 and Princeton WordNet',
    sourceUrl: 'https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition',
    license: 'CC BY 4.0 · Princeton WordNet License',
  },
  'natural-earth': {
    source: 'Natural Earth · 1:10m populated places',
    sourceUrl: 'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/',
    license: 'Public domain',
  },
  faker: {
    source: 'Faker 40.63.0 locale name fixtures',
    sourceUrl: 'https://github.com/joke2k/faker/tree/v40.63.0/faker/providers/person',
    license: 'MIT',
  },
  wold: {
    source: 'World Loanword Database · Lexibank CLDF 4.2',
    sourceUrl: 'https://doi.org/10.5281/zenodo.21415389',
    license: 'CC BY 4.0',
  },
  wikidata: {
    source: 'Wikidata given-name entities · snapshot 2026-12-01',
    sourceUrl: 'https://github.com/subtlesayak/Nonameclature/blob/main/tools/preset-sources/indian-given-names.rq',
    license: 'CC0 1.0',
  },
} as const

export const themedPresets = namePresetRows.map(([category, id, name, language, source, words]) => ({
  category: category satisfies PresetCategory,
  dataset: { id, name, language, ...sources[source], words: words.split(' ') } satisfies Dataset,
}))
