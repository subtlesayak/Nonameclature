export const packFormat = 1
export type PartOfSpeech = 'n' | 'v' | 'a' | 's' | 'r'
export type SenseLink = 'broader' | 'narrower' | 'related' | 'part' | 'topic'
export type Relationship = SenseLink | 'synonym' | 'metaphor' | 'vocabulary'
export type SenseTuple = [part: PartOfSpeech, gloss: string, members: string[], links: [SenseLink, string][]]

export type PackKind = 'semantics' | 'pronunciation' | 'vocabulary' | 'metaphors' | 'embeddings'
export type VocabularyScript = 'native' | 'latin'
export type RecordedMeaning = {
  language: string
  form: string
  gloss: string
  source: string
  sourceUrl?: string
  native?: string
  reading?: string
  ipa?: string[]
  match: 'exact' | 'related'
}
export type PackLanguage = { code: string; label: string; alternateScript?: boolean }
export type PackSource = { title: string; revision: string; url: string; sha256: string }
export type PackLicense = { title: string; path: string; url: string }
export type PackManifest = {
  format: typeof packFormat
  id: string
  title: string
  version: string
  language: string
  kind: PackKind
  bytes: number
  uncompressedBytes: number
  sha256: string
  entries: number
  path: string
  description: string
  languages?: PackLanguage[]
  source: PackSource
  licenses: PackLicense[]
}

type PackHeader = Pick<PackManifest, 'format' | 'id' | 'version' | 'language'>
export type SemanticPack = PackHeader & {
  kind: 'semantics'
  terms: Record<string, string[]>
  senses: Record<string, SenseTuple>
}
export type PronunciationPack = PackHeader & {
  kind: 'pronunciation'
  pronunciations: Record<string, string[]>
}
export type WordOrigin = { language: string; form: string }
export type WordForm = {
  form: string
  language: string
  gloss: string
  labels: string[]
  record: string
  native?: string
  reading?: string
  ipa?: string[]
  sourceUrl?: string
  origin?: WordOrigin
}
export type VocabularyPack = PackHeader & { kind: 'vocabulary'; forms: WordForm[] }
export type Metaphor = { form: string; themes: string[]; gloss: string }
export type MetaphorPack = PackHeader & { kind: 'metaphors'; metaphors: Metaphor[] }
export type LexicalPack = SemanticPack | PronunciationPack | VocabularyPack | MetaphorPack

export type LexicalMatch = {
  word: string
  via: string
  relation: Relationship
  gloss: string
  source: string
  weight: number
  form?: WordForm
}

export function readPack(text: string, manifest: PackManifest): LexicalPack {
  if (manifest.kind === 'embeddings') throw Error('The semantic model uses a binary format.')
  const parsed = JSON.parse(text) as Partial<PackHeader> & {
    kind?: PackKind; terms?: unknown; senses?: unknown; pronunciations?: unknown; forms?: unknown; metaphors?: unknown
  }
  if (!parsed || parsed.format !== packFormat || parsed.id !== manifest.id || parsed.kind !== manifest.kind
    || parsed.version !== manifest.version || parsed.language !== manifest.language) throw Error('The pack does not match its catalog entry.')
  function record(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
  }
  if (manifest.kind === 'semantics') {
    if (!record(parsed.terms) || !record(parsed.senses) || Object.keys(parsed.terms).length !== manifest.entries) {
      throw Error('The lexical index is incomplete.')
    }
  } else if (manifest.kind === 'pronunciation' &&
    (!record(parsed.pronunciations) || Object.keys(parsed.pronunciations).length !== manifest.entries)) {
    throw Error('The pronunciation index is incomplete.')
  } else if (manifest.kind === 'vocabulary' && (!Array.isArray(parsed.forms) || parsed.forms.length !== manifest.entries
    || parsed.forms.some(form => !record(form) || typeof form.form !== 'string' || typeof form.language !== 'string'
      || typeof form.gloss !== 'string' || typeof form.record !== 'string' || !Array.isArray(form.labels)
      || form.labels.some(label => typeof label !== 'string')
      || (form.ipa !== undefined && (!Array.isArray(form.ipa) || form.ipa.some(sound => typeof sound !== 'string')))
      || (form.sourceUrl !== undefined && (typeof form.sourceUrl !== 'string' || !form.sourceUrl.startsWith('https://')))))) {
    throw Error('The vocabulary catalog is incomplete.')
  } else if (manifest.kind === 'metaphors' && (!Array.isArray(parsed.metaphors) || parsed.metaphors.length !== manifest.entries
    || parsed.metaphors.some(metaphor => !record(metaphor) || typeof metaphor.form !== 'string' || typeof metaphor.gloss !== 'string'
      || !Array.isArray(metaphor.themes) || metaphor.themes.some(theme => typeof theme !== 'string')))) {
    throw Error('The metaphor catalog is incomplete.')
  }
  return parsed as LexicalPack
}
