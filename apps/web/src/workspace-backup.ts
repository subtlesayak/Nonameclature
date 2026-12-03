import { engineNames, familyNamesLimit, nameDnaAdherenceLevels, nameDnaDraftLimit, sanitizeSettings, wordplayTechniques } from '../../../packages/core/index.ts'
import { importCorpus, maxCorpusFileSize } from '../../../packages/datasets/index.ts'
import type { PackManifest } from '../../../packages/lexical/types.ts'
import type { PackReference } from './batches.ts'
import { builtInCorpusIds, corpusMixLabels, isCustomCorpusId } from './corpus-library.ts'
import { archivedOrigins, hasNameOriginId } from './name-genealogy.ts'
import { matchesPack, uniquePackReferences } from './pack-restoration.ts'
import type { Workspace } from './store.ts'

const format = 'nonameclature-workspace'
const version = 1

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
const string = (value: unknown): value is string => typeof value === 'string'
const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value)
const boolean = (value: unknown) => typeof value === 'boolean'
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(string)
const fields = (value: Record<string, unknown>, keys: string[]) => keys.every(key => string(value[key]))
const limit = (value: unknown, length: number) => string(value) && value.length <= length
const optional = (value: unknown, check: (item: unknown) => boolean) => value === undefined || check(value)
const array = (value: unknown, check: (item: unknown) => boolean) => Array.isArray(value) && value.every(check)
const choice = (value: unknown, options: object) => string(value) && Object.hasOwn(options, value)
const presets = new Set(builtInCorpusIds)
const weightMap = (value: unknown) => object(value) && Object.entries(value).every(([id, weight]) =>
  (presets.has(id) || isCustomCorpusId(id)) && typeof weight === 'number' && weight >= 0 && weight <= 100)

function withUniqueIds(value: unknown, check: (item: Record<string, unknown>) => boolean) {
  if (!Array.isArray(value)) return false
  const seen = new Set<string>()
  return value.every(item => {
    if (!object(item) || !string(item.id) || !item.id.trim() || seen.has(item.id) || !check(item)) return false
    seen.add(item.id)
    return true
  })
}

function url(value: unknown) {
  if (!string(value)) return false
  try { return new URL(value).protocol === 'https:' } catch { return false }
}

function language(value: unknown) {
  if (!string(value)) return false
  try { return Intl.getCanonicalLocales(value).length === 1 } catch { return false }
}

const lexicalForm = (value: unknown) => object(value) && fields(value, ['form', 'language', 'gloss', 'record'])
  && strings(value.labels) && optional(value.native, string) && optional(value.reading, string)
  && optional(value.ipa, strings) && optional(value.sourceUrl, url)
  && optional(value.origin, origin => object(origin) && fields(origin, ['language', 'form']))
const lexicalMatch = (value: unknown) => object(value) && fields(value, ['word', 'via', 'relation', 'gloss', 'source'])
  && number(value.weight) && optional(value.form, lexicalForm)
const meaning = (value: unknown) => object(value) && fields(value, ['form', 'gloss', 'source']) && language(value.language)
  && (value.match === 'exact' || value.match === 'related') && optional(value.sourceUrl, url)
  && optional(value.native, string) && optional(value.reading, string) && optional(value.ipa, strings)
const wordplay = (value: unknown) => object(value) && choice(value.technique, wordplayTechniques)
  && optional(value.readings, readings => array(readings, reading => object(reading) && fields(reading, ['gloss', 'source'])))
  && optional(value.sound, sound => object(sound) && fields(sound, ['source', 'original', 'replacement'])
    && (sound.relation === 'homophone' || sound.relation === 'rhyme'))
const readingGuide = (value: unknown) => object(value) && (value.language === 'ja' || value.language === 'zh' || value.language === 'sw')
  && (value.kind === 'mora' || value.kind === 'syllable') && strings(value.units) && optional(value.stress, number)

function result(value: unknown) {
  return object(value) && fields(value, ['name', 'explanation']) && choice(value.method, engineNames)
    && strings(value.sources) && number(value.score) && object(value.scores)
    && number(value.scores.relevance) && (value.scores.pronunciation === null || number(value.scores.pronunciation))
    && number(value.scores.novelty) && number(value.scores.brevity) && number(value.scores.memorability)
    && optional(value.evidence, lexicalMatch) && optional(value.contributingEvidence, evidence => array(evidence, lexicalMatch))
    && optional(value.meanings, meanings => array(meanings, meaning)) && optional(value.wordplay, wordplay)
    && optional(value.pronunciations, strings) && optional(value.semanticSimilarity, number)
    && optional(value.styleFit, number) && optional(value.readingGuide, readingGuide)
    && optional(value.originId, hasNameOriginId) && optional(value.trainingLists, strings)
}

function nameGenealogy(value: unknown) {
  if (!object(value)) return false
  const parents = new Map<string, string | undefined>()
  for (const [id, node] of Object.entries(value)) {
    if (!hasNameOriginId(id) || !object(node) || node.id !== id || !string(node.name) || !choice(node.method, engineNames)
      || !strings(node.sources) || !optional(node.trainingLists, strings)
      || (node.parentId !== undefined && !hasNameOriginId(node.parentId))) return false
    parents.set(id, node.parentId)
  }
  const checked = new Set<string>()
  for (const id of parents.keys()) {
    const path = new Set<string>()
    for (let next: string | undefined = id; next && !checked.has(next); next = parents.get(next)) {
      if (path.has(next) || !parents.has(next)) return false
      path.add(next)
    }
    for (const ancestor of path) checked.add(ancestor)
  }
  return true
}

const pack = (value: unknown) => object(value) && fields(value, ['id', 'version'])
const packIdentifier = (value: unknown) => string(value) && /^[\da-z][\da-z._-]{0,79}$/iu.test(value)
const packReference = (value: Record<string, unknown>) => packIdentifier(value.id) && packIdentifier(value.version)
  && optional(value.sha256, checksum => string(checksum) && /^[\da-f]{64}$/u.test(checksum))
const packReferences = (value: unknown): value is PackReference[] => withUniqueIds(value, packReference)
const dnaStyle = (value: Record<string, unknown>) => limit(value.examples, nameDnaDraftLimit) && limit(value.avoid, nameDnaDraftLimit)
  && nameDnaAdherenceLevels.some(level => level === value.adherence)
const dna = (value: unknown) => object(value) && fields(value, ['profileId', 'profileName']) && boolean(value.learn)
  && dnaStyle(value) && withUniqueIds(value.profiles, profile => limit(profile.name, 64) && dnaStyle(profile))

function corpus(value: Record<string, unknown>) {
  const { id, words } = value
  if (!string(id) || !isCustomCorpusId(id) || !fields(value, ['name', 'source', 'language'])
    || value.license !== 'User-provided' || !optional(value.sourceUrl, url) || !strings(words)) return false
  try {
    const imported = importCorpus(words.join('\n'), 'Backup')
    return imported.words.length === words.length && imported.words.every((word, index) => word === words[index])
  } catch { return false }
}

function validate(value: unknown): value is Workspace {
  if (!object(value) || !object(value.settings) || !weightMap(value.weights) || !weightMap(value.previousWeights)
    || !weightMap(value.weightOverrides) || !boolean(value.seedLocked) || !boolean(value.semanticRanking)
    || !limit(value.familyNames, familyNamesLimit) || !withUniqueIds(value.customCorpora, corpus)
    || !string(value.corpusEditorId) || !object(value.corpusDrafts) || !dna(value.nameDna)
    || !withUniqueIds(value.corpusCombinations, mix => limit(mix.name, 64) && choice(mix.mix, corpusMixLabels) && weightMap(mix.weights))
    || !withUniqueIds(value.collections, collection => string(collection.name) && array(collection.items, result))
    || !optional(value.genealogy, nameGenealogy)
    || !optional(value.packRestore, packReferences)
    || !withUniqueIds(value.history, entry => typeof entry.createdAt === 'number' && Number.isFinite(new Date(entry.createdAt).getTime())
      && boolean(entry.usedCustom) && object(entry.settings) && weightMap(entry.weights) && array(entry.results, result)
      && array(entry.lexicalPacks, pack) && optional(entry.semanticModel, pack) && optional(entry.variationOf, string)
      && optional(entry.wordplayMode, mode => mode === 'all' || choice(mode, wordplayTechniques)))) return false
  const ids = new Set((value.customCorpora as { id: string }[]).map(item => item.id))
  const validEditor = (id: string) => id === '' || ids.has(id)
  return (value.collections as { id: string }[])[0]?.id === 'favorites' && validEditor(value.corpusEditorId)
    && Object.entries(value.corpusDrafts).every(([id, draft]) => validEditor(id) && object(draft)
      && limit(draft.name, 64) && limit(draft.words, maxCorpusFileSize))
}

export function createWorkspaceBackup(workspace: Workspace, installed?: readonly PackManifest[]) {
  const packRestore = workspace.packRestore?.filter(reference => !installed?.some(pack => matchesPack(reference, pack)))
  return JSON.stringify({
    format, version, workspace: { ...workspace, packRestore: packRestore?.length ? packRestore : undefined },
    lexicalPacks: installed && uniquePackReferences(installed),
  }, null, 2)
}

export function parseWorkspaceBackup(text: string): Workspace {
  let file: unknown
  try { file = JSON.parse(text) } catch { throw new Error('This file is not a readable JSON backup.') }
  if (!object(file) || file.format !== format) throw new Error('Choose a Nonameclature workspace backup.')
  if (file.version !== version) throw new Error('This workspace backup uses an unsupported version.')
  if (!validate(file.workspace) || (file.lexicalPacks !== undefined && !packReferences(file.lexicalPacks))) {
    throw new Error('The backup contains incomplete or invalid workspace data.')
  }
  const workspace = file.workspace
  const historical = workspace.history.flatMap(entry => [...entry.lexicalPacks, ...(entry.semanticModel ? [entry.semanticModel] : [])])
    .filter(packReference)
  const packRestore = uniquePackReferences([...(workspace.packRestore ?? []), ...(file.lexicalPacks ?? historical)])
  return { ...workspace, settings: sanitizeSettings(workspace.settings), packRestore: packRestore.length ? packRestore : undefined,
    collections: workspace.collections.map(entry => ({ ...entry, items: archivedOrigins(entry.items, 'collection', entry.id) })),
    history: workspace.history.map(entry => ({
      ...entry, settings: sanitizeSettings(entry.settings), results: archivedOrigins(entry.results, 'history', entry.id),
    })) }
}
