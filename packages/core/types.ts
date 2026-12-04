import type { LexicalMatch, RecordedMeaning, VocabularyScript } from '../lexical/types.ts'

export const methods = ['hybrid', 'markov', 'blend', 'phonetic', 'syllable', 'roots', 'wordplay', 'meaning', 'dna', 'family'] as const
export type Method = typeof methods[number]
export type Engine = Exclude<Method, 'hybrid'> | 'mutation' | 'ai'
export type Random = () => number
export const namingModes = ['Brand', 'Project', 'Username', 'Fantasy', 'Person', 'Place'] as const
export type Mode = typeof namingModes[number]
export type Tone = 'Clever & playful' | 'Clean & direct' | 'Elegant & warm' | 'Bold & unusual'
export type Mix = 'weighted' | 'append' | 'join'
export type Scores = { relevance: number; pronunciation: number | null; novelty: number; brevity: number; memorability: number }
export type ScoreWeights = Record<keyof Scores, number>
export type Dataset = { id: string; name: string; language: string; source: string; sourceUrl?: string; license: string; words: readonly string[] }
export type WeightedDataset = { dataset: Dataset; weight: number }
export const wordplayTechniques = {
  portmanteau: 'Portmanteau', embedded: 'Embedded word', double: 'Double meaning', phonetic: 'Phonetic substitution',
  compound: 'Compound', rhyme: 'Rhyming compound', metaphor: 'Metaphor', acronym: 'Acronym', variation: 'Word variation',
} as const
export type WordplayTechnique = keyof typeof wordplayTechniques
export type WordplayMode = WordplayTechnique | 'all'
export type WordplayDetails = {
  technique: WordplayTechnique
  readings?: { gloss: string; source: string }[]
  sound?: { source: string; original: string; replacement: string; relation: 'homophone' | 'rhyme' }
}
export type Candidate = {
  name: string; method: Engine; explanation: string; sources: string[]
  evidence?: LexicalMatch; contributingEvidence?: LexicalMatch[]; wordplay?: WordplayDetails; meanings?: RecordedMeaning[]
}
export type ReadingGuide = { language: 'ja' | 'sw' | 'zh'; kind: 'mora' | 'syllable'; units: string[]; stress?: number }
export type Result = Candidate & {
  score: number; scores: Scores; pronunciations?: string[]; semanticSimilarity?: number; styleFit?: number; readingGuide?: ReadingGuide
}
export type Settings = {
  brief: string; words: string; mode: Mode; tone: Tone; method: Method; seed: string
  markovParts?: 1 | 2
  vocabularyLanguage: string; vocabularyScript: VocabularyScript; meaningLanguage: string
  count: number; timeLimit: number; order: number; prior: number; backoff: boolean; mix: Mix
  min: number; max: number; starts: string; ends: string; includes: string; excludes: string
  regex: string; target: string; similarity: number; novelty: number; syllables: number; ranking: ScoreWeights
  semanticInfluence: number
}
export const defaultSettings: Settings = {
  brief: '', words: '', mode: 'Project', tone: 'Clever & playful', method: 'hybrid', seed: 'field-notes-01',
  vocabularyLanguage: 'en', vocabularyScript: 'latin', meaningLanguage: 'any',
  count: 12, timeLimit: 8, order: 2, prior: 0.08, backoff: true, mix: 'weighted', min: 4, max: 16, starts: '', ends: '',
  includes: '', excludes: '', regex: '', target: '', similarity: 0, novelty: 20, syllables: 0,
  ranking: { relevance: 30, pronunciation: 25, novelty: 15, brevity: 10, memorability: 20 },
  semanticInfluence: 50,
}
export const engineNames: Record<Engine, string> = {
  markov: 'Markov', blend: 'Portmanteau', phonetic: 'Phonetic', syllable: 'Syllable',
  roots: 'Linguistic roots', wordplay: 'Wordplay', meaning: 'Meaning Discovery', dna: 'Name DNA', family: 'Family tree', mutation: 'Variation', ai: 'AI-assisted',
}
export function resultMethodName(item: Pick<Candidate, 'method' | 'wordplay'>) {
  return item.wordplay ? wordplayTechniques[item.wordplay.technique] : engineNames[item.method]
}
