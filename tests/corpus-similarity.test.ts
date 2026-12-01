import { describe, expect, it } from 'vitest'
import { CorpusSimilarity } from '../packages/core/corpus-similarity.ts'
import { graphemes, normalize, seededRandom, similarity } from '../packages/core/text.ts'

describe('indexed corpus similarity', () => {
  it('returns the exact nearest match for long corpora and Unicode transpositions', () => {
    const corpus = [...Array.from({ length: 500 }, (_, index) => 'sample_' + index), 'കാറ്റ്', 'orchard', 'acorn', 'café']
    const index = new CorpusSimilarity(corpus)
    expect(index.nearest('CAFE\u0301')).toBe(1)
    expect(index.nearest('ocrhard')).toBeCloseTo(6 / 7)
    expect(index.nearest('കാറ്റ്')).toBe(1)
    expect(index.nearest('जंगल')).toBe(0)
  })

  it('agrees with exhaustive search on repeats, edits, and different lengths', () => {
    const random = seededRandom('corpus-index-check')
    const alphabet = ['a', 'b', 'c', 'd', 'e', 'ō', 'ż', 'ਕ']
    const words = Array.from({ length: 420 }, () => Array.from({ length: 2 + Math.floor(random() * 12) },
      () => alphabet[Math.floor(random() * alphabet.length)]).join(''))
    const corpus = words.slice(0, 360)
    const index = new CorpusSimilarity(corpus)
    const rows = corpus.map(word => graphemes(normalize(word)))
    for (const probe of words.slice(360)) {
      const letters = graphemes(normalize(probe))
      expect(index.nearest(probe)).toBeCloseTo(Math.max(...rows.map(row => similarity(letters, row))), 12)
    }
  })
})
