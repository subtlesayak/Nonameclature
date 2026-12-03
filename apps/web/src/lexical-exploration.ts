import { findMeanings } from '../../../packages/core/index.ts'
import { checkMeaningsByLanguage } from '../../../packages/core/meaning-check.ts'
import type { LexicalIndex } from '../../../packages/lexical/index.ts'
import type { LexicalMatch, RecordedMeaning } from '../../../packages/lexical/types.ts'

type SoundRelation = NonNullable<ReturnType<LexicalIndex['soundEvidence']>>
export type SoundNeighbor = SoundRelation & { word: string }

export type LexicalNeighborhood = {
  meanings: RecordedMeaning[]
  relationships: LexicalMatch[]
  metaphors: LexicalMatch[]
  sounds: SoundNeighbor[]
  pronunciations: string[]
  languageCheck: ReturnType<typeof checkMeaningsByLanguage>
}

export function lexicalNeighborhood(term: string, lexical?: LexicalIndex): LexicalNeighborhood {
  const sounds: SoundNeighbor[] = []
  if (lexical) {
    for (const relation of ['homophone', 'rhyme'] as const) {
      const neighbors = relation === 'homophone' ? lexical.homophones(term, 16) : lexical.rhymes(term, 24)
      const proven = neighbors.flatMap(word => {
        const sound = lexical.soundEvidence(term, word, relation)
        if (!sound || (relation === 'rhyme' && lexical.soundEvidence(term, word, 'homophone'))) return []
        return [{ ...sound, word }]
      })
      sounds.push(...proven.slice(0, 6))
    }
  }
  return {
    meanings: findMeanings(term, lexical),
    relationships: lexical?.related([term], 8) ?? [],
    metaphors: lexical?.metaphors([term], [], 6) ?? [],
    sounds,
    pronunciations: lexical?.pronunciations(term) ?? [],
    languageCheck: checkMeaningsByLanguage(term, lexical),
  }
}

export type LexicalRequest = { id: number; term: string }
export type LexicalResponse = { id: number; data: LexicalNeighborhood; packError: boolean }
