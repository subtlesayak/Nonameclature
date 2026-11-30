export const packFormat = 1
export type PartOfSpeech = 'n' | 'v' | 'a' | 's' | 'r'
export type Relationship = 'synonym' | 'broader' | 'narrower' | 'related' | 'part' | 'topic'
export type SenseLink = Exclude<Relationship, 'synonym'>
export type SenseTuple = [part: PartOfSpeech, gloss: string, members: string[], links: [SenseLink, string][]]

export type PackKind = 'semantics' | 'pronunciation'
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
export type LexicalPack = SemanticPack | PronunciationPack

export type LexicalMatch = {
  word: string
  via: string
  relation: Relationship
  gloss: string
  source: string
  weight: number
}

export function readPack(text: string, manifest: PackManifest): LexicalPack {
  const parsed = JSON.parse(text) as Partial<PackHeader> & {
    kind?: PackKind; terms?: unknown; senses?: unknown; pronunciations?: unknown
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
  } else if (!record(parsed.pronunciations) || Object.keys(parsed.pronunciations).length !== manifest.entries) {
    throw Error('The pronunciation index is incomplete.')
  }
  return parsed as LexicalPack
}
