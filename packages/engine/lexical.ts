export { createSemanticScorer } from '../core/semantic.ts'
export { checkMeaningsByLanguage } from '../core/meaning-check.ts'
export { packCatalog } from '../lexical/catalog.ts'
export { readEmbeddings, WordEmbeddings } from '../lexical/embeddings.ts'
export { LexicalIndex, type WordSense } from '../lexical/index.ts'
export { transliterateIndic } from '../lexical/indic-transliteration.ts'
export { semanticPack } from '../lexical/semantic-catalog.ts'
export { semanticModels } from '../lexical/semantic-models.ts'
export { packFormat, readPack } from '../lexical/types.ts'
export type {
  LexicalMatch, LexicalPack, Metaphor, MetaphorPack, PackKind, PackLanguage, PackLicense, PackManifest,
  PackSource, PartOfSpeech, PronunciationPack, RecordedMeaning, Relationship, SemanticPack, SenseLink, SenseTuple,
  VocabularyPack, VocabularyScript, WordForm, WordOrigin,
} from '../lexical/types.ts'
