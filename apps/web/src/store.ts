import { create } from 'zustand'
import { defaultNameDnaAdherence, defaultSettings, familyNamesLimit, nameDnaAdherence, nameDnaDraftLimit, sanitizeSettings,
  type Dataset, type NameDnaAdherence, type Result, type Scores, type Settings } from '../../../packages/core/index.ts'
import { maxCorpusFileSize, modeWeights } from '../../../packages/datasets/index.ts'
import type { Batch, HistoryEntry, PackReference } from './batches.ts'
import { builtInCorpusIds, corpusDraftFor, isCustomCorpusId, type CorpusCombination, type CorpusDraft } from './corpus-library.ts'
import { archivedOrigins, savedAncestry, trackVariations, type NameGenealogy, type NameOrigin, type StudioResult } from './name-genealogy.ts'

export type Collection = { id: string; name: string; items: StudioResult[] }
type NameDnaStyle = { examples: string; avoid: string; adherence: NameDnaAdherence }
type NameProfile = NameDnaStyle & { id: string; name: string }
export type NameDnaDraft = NameDnaStyle & { profileId: string; profileName: string; learn: boolean; profiles: NameProfile[] }
export type NameDnaEdit = Partial<NameDnaStyle & Pick<NameDnaDraft, 'profileName' | 'learn'>>
export type NamingSelection = Partial<Settings> & (Pick<Settings, 'mode'> | Pick<Settings, 'method'>)
const initialDna: NameDnaDraft = { examples: '', avoid: '', adherence: defaultNameDnaAdherence,
  profileId: '', profileName: '', learn: false, profiles: [] }
const favorites: Collection = { id: 'favorites', name: 'Favorites', items: [] }

function dnaStyle(value?: Partial<NameDnaStyle>): NameDnaStyle {
  return { examples: typeof value?.examples === 'string' ? value.examples.slice(0, nameDnaDraftLimit) : '',
    avoid: typeof value?.avoid === 'string' ? value.avoid.slice(0, nameDnaDraftLimit) : '',
    adherence: nameDnaAdherence(value?.adherence) }
}

export type Workspace = {
  settings: Settings; weights: Record<string, number>; weightOverrides: Record<string, number>
  customCorpora: Dataset[]; corpusDrafts: Record<string, CorpusDraft>; corpusEditorId: string
  corpusCombinations: CorpusCombination[]; collections: Collection[]; previousWeights: Record<string, number>
  seedLocked: boolean; history: HistoryEntry[]; familyNames: string; semanticRanking: boolean
  nameDna: NameDnaDraft; genealogy?: NameGenealogy; packRestore?: PackReference[]
}

const initialWorkspace: Workspace = {
  settings: defaultSettings, weights: modeWeights.Project, weightOverrides: {}, previousWeights: {},
  customCorpora: [], corpusDrafts: {}, corpusEditorId: '', corpusCombinations: [],
  collections: [favorites], seedLocked: false, semanticRanking: false, history: [], familyNames: '', nameDna: initialDna,
}
type Edit = (workspace: Workspace) => Workspace
type StoredWorkspace = Partial<Workspace> & { custom?: Dataset; corpusDraft?: string }
type Snapshot = { revision: number; state: Workspace }
const key = 'studio-v2'
const emptySnapshot: Snapshot = { revision: 0, state: initialWorkspace }

function fromLegacy(value: unknown): Snapshot {
  if (typeof value !== 'string') return emptySnapshot
  try {
    const legacy = JSON.parse(value).state as StoredWorkspace | undefined
    if (!legacy) return emptySnapshot
    const settings = legacy.settings ? sanitizeSettings(legacy.settings) : defaultSettings
    const weights = legacy.weights ?? modeWeights[settings.mode]
    const defaults = modeWeights[settings.mode]
    const weightOverrides = Object.fromEntries(Object.keys(defaults)
      .filter(id => (weights[id] ?? 0) !== defaults[id]).map(id => [id, weights[id] ?? 0]))
    return { revision: 0, state: hydrateWorkspace({
      ...legacy, settings, weights, weightOverrides,
      collections: legacy.collections?.length ? legacy.collections : [favorites],
      familyNames: typeof legacy.familyNames === 'string' ? legacy.familyNames.slice(0, familyNamesLimit) : '',
    }) }
  } catch {
    return emptySnapshot
  }
}

function hydrateWorkspace({ custom, corpusDraft, ...stored }: StoredWorkspace): Workspace {
  const draft = stored.nameDna
  const customCorpora = stored.customCorpora ?? (custom ? [custom] : [])
  const corpusEditorId = stored.corpusEditorId ?? custom?.id ?? ''
  const corpusDrafts = stored.corpusDrafts ?? (typeof corpusDraft === 'string'
    ? { [corpusEditorId]: { name: custom?.name ?? '', words: corpusDraft } } : {})
  return { ...initialWorkspace, ...stored, customCorpora, corpusEditorId, corpusDrafts,
    collections: (stored.collections ?? initialWorkspace.collections).map(collection => ({
      ...collection, items: archivedOrigins(collection.items, 'collection', collection.id),
    })),
    history: (stored.history ?? []).map(entry => ({ ...entry, results: archivedOrigins(entry.results, 'history', entry.id) })),
    settings: { ...defaultSettings, ...stored.settings },
    nameDna: { ...initialDna, ...draft, ...dnaStyle(draft),
      profiles: draft?.profiles?.map(profile => ({ ...profile, ...dnaStyle(profile) })) ?? [] } }
}

let database: Promise<IDBDatabase> | undefined
function openDatabase() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('nonameclature', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('workspace')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return database
}

async function accessWorkspace(edit?: Edit): Promise<Snapshot> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('workspace', edit ? 'readwrite' : 'readonly')
    const store = tx.objectStore('workspace')
    let snapshot = emptySnapshot
    function useSnapshot(previous: { revision: number; state: StoredWorkspace }, migrating = false) {
      const state = hydrateWorkspace(previous.state)
      snapshot = edit ? { revision: previous.revision + 1, state: edit(state) } : { ...previous, state }
      if (edit) {
        store.put(snapshot, key)
        if (migrating) store.delete('studio-v1')
      }
    }
    const request = store.get(key)
    request.onsuccess = () => {
      if (request.result) useSnapshot(request.result)
      else {
        const legacy = store.get('studio-v1')
        legacy.onsuccess = () => useSnapshot(fromLegacy(legacy.result), true)
      }
    }
    tx.oncomplete = () => resolve(snapshot)
    tx.onabort = tx.onerror = () => reject(tx.error)
  })
}

export const storageWarning = 'Local storage is unavailable. Export your work before closing this tab.'
let storageFailed = false
function reportStorageFailure() {
  storageFailed = true
  window.dispatchEvent(new Event('nonameclature:storage'))
}
export function hasStorageFailure() { return storageFailed }

let committed = emptySnapshot
let channel: BroadcastChannel | undefined
let initialized: Promise<void> | undefined
let writing = false
let refreshPending = false
const pending: { edit: Edit; optimistic: boolean; durable: boolean; settled?: (saved: boolean) => void }[] = []

export function currentWorkspace() {
  return pending.reduce((state, { edit, optimistic }) => optimistic ? edit(state) : state, committed.state)
}

function publish() { useStudio.setState(currentWorkspace()) }

async function refresh() {
  if (writing || storageFailed) return
  refreshPending = false
  try {
    const latest = await accessWorkspace()
    if (!writing && latest.revision > committed.revision) {
      committed = latest
      publish()
    }
  } catch { reportStorageFailure() }
}

export function initializeWorkspace() {
  initialized ??= (async () => {
    try {
      if (typeof BroadcastChannel === 'function') {
        channel = new BroadcastChannel('nonameclature-workspace')
        channel.onmessage = () => {
          refreshPending = true
          void refresh()
        }
      }
    } catch { /* Transactions still merge writes when inter-tab notifications are unavailable. */ }
    try {
      const latest = await accessWorkspace()
      if (latest.revision >= committed.revision) committed = latest
      publish()
    } catch { reportStorageFailure() }
  })()
  return initialized
}

async function flush() {
  if (writing) return
  writing = true
  await initializeWorkspace()
  while (pending.length) {
    const { edit, durable, settled } = pending[0]
    let saved = false
    try {
      if (!storageFailed) {
        // Apply the action to the latest durable state inside one read/write transaction.
        committed = await accessWorkspace(edit)
        saved = true
      } else if (!durable) committed = { revision: committed.revision + 1, state: edit(committed.state) }
    } catch {
      if (!durable) committed = { revision: committed.revision + 1, state: edit(committed.state) }
      reportStorageFailure()
    }
    pending.shift()
    publish()
    settled?.(saved)
    if (saved) channel?.postMessage('changed')
  }
  writing = false
  if (refreshPending) void refresh()
}

function change(edit: Edit, optimistic = true, settled?: (saved: boolean) => void, durable = false) {
  pending.push({ edit, optimistic, settled, durable })
  if (optimistic) publish()
  void flush()
}

export function restoreWorkspace(workspace: Workspace) {
  return new Promise<boolean>(resolve => change(() => workspace, false, resolve, true))
}

function saveSelection(edit: Edit) {
  return new Promise<boolean>(resolve => change(edit, false, resolve))
}

type Studio = Workspace & {
  setSettings: (settings: Partial<Settings>) => void
  setRankingWeight: (key: keyof Scores, value: number) => void
  chooseNaming: (selection: NamingSelection) => Promise<boolean>
  setSeedLocked: (seedLocked: boolean) => void
  setSemanticRanking: (semanticRanking: boolean) => void
  setFamilyNames: (familyNames: string) => void
  editNameDna: (draft: NameDnaEdit) => void
  loadNameProfile: (id: string) => void
  saveNameProfile: () => void
  removeNameProfile: () => void
  recordBatch: (batch: Batch, parent?: NameOrigin) => void
  clearHistory: () => void
  clearPackRestore: () => void
  setCorpusWeight: (id: string, weight: number) => void
  setCorpusEnabled: (id: string, enabled: boolean) => void
  disableCorpora: () => void
  resetWeights: () => void
  useMarkovPreset: (id: string) => Promise<boolean>
  setConfiguration: (settings: Settings, weights: Record<string, number>) => Promise<boolean>
  selectCorpusEditor: (id: string) => void
  editCorpusDraft: (id: string, update: Partial<CorpusDraft>) => void
  saveCustomCorpus: (id: string, name: string, corpus: Dataset) => Promise<'saved' | 'temporary' | 'duplicate' | 'missing'>
  removeCustomCorpus: (id: string) => void
  setCorpusMix: (mix: Settings['mix']) => void
  saveCorpusCombination: (name: string) => Promise<boolean>
  loadCorpusCombination: (id: string) => void
  removeCorpusCombination: (id: string) => void
  addCollection: (name: string) => string
  toggleSaved: (id: string, result: Result) => void
}

function updateWeights(state: Workspace, updates: Record<string, number>) {
  const previousWeights = { ...state.previousWeights }
  for (const id of Object.keys(updates)) {
    if (state.weights[id] > 0) previousWeights[id] = state.weights[id]
  }
  return {
    ...state, previousWeights, weights: { ...state.weights, ...updates },
    weightOverrides: { ...state.weightOverrides, ...updates },
  }
}

const corpusIds = (state: Workspace) => [...builtInCorpusIds, ...state.customCorpora.map(dataset => dataset.id)]
const customWeights = (state: Workspace, fallback = false) => Object.fromEntries(state.customCorpora
  .map(({ id }) => [id, fallback ? 35 : state.weights[id] ?? 35]))
const validEditor = (state: Workspace, id: string) => !id || state.customCorpora.some(dataset => dataset.id === id)

function availableCorpusName(state: Workspace) {
  const names = new Set(state.customCorpora.map(dataset => dataset.name.toLowerCase()))
  let name = 'Custom corpus'
  for (let suffix = 2; names.has(name.toLowerCase()); suffix++) name = `Custom corpus ${suffix}`
  return name
}

export const useStudio = create<Studio>()((_set, get) => ({
  ...initialWorkspace,
  setSettings: update => change(state => ({ ...state, settings: { ...state.settings, ...update } })),
  setRankingWeight: (key, value) => change(state => ({
    ...state, settings: { ...state.settings, ranking: { ...state.settings.ranking, [key]: value } },
  })),
  chooseNaming: selection => saveSelection(state => {
    const mode = selection.mode ?? state.settings.mode
    const method = selection.method ?? (selection.mode && state.settings.method === 'family' ? 'hybrid' : state.settings.method)
    const weights = state.settings.mode === mode ? state.weights : { ...modeWeights[mode], ...customWeights(state), ...state.weightOverrides }
    return { ...state, settings: { ...state.settings, ...selection, mode, method }, weights }
  }),
  setSeedLocked: seedLocked => change(state => ({ ...state, seedLocked })),
  setSemanticRanking: semanticRanking => change(state => ({ ...state, semanticRanking })),
  setFamilyNames: familyNames => change(state => ({ ...state, familyNames: familyNames.slice(0, familyNamesLimit) })),
  editNameDna: draft => change(state => {
    const next = { ...state.nameDna, ...draft }
    return { ...state, nameDna: { ...next, ...dnaStyle(next), profileName: next.profileName.slice(0, 64) } }
  }),
  loadNameProfile: id => change(state => {
    const profile = state.nameDna.profiles.find(item => item.id === id)
    return { ...state, nameDna: { ...state.nameDna, ...dnaStyle(profile ?? state.nameDna),
      profileId: profile?.id ?? '', profileName: profile?.name ?? '' } }
  }),
  saveNameProfile: () => {
    const draft = get().nameDna
    const id = draft.profileId || crypto.randomUUID()
    const name = draft.profileName.trim()
    const style = dnaStyle(draft)
    if (!name || !style.examples.trim()) return
    change(state => {
      const { profiles } = state.nameDna
      if (profiles.some(item => item.id !== id && item.name.toLowerCase() === name.toLowerCase())) return state
      const updated = { id, name, ...style }
      const exists = profiles.some(item => item.id === id)
      return { ...state, nameDna: { ...state.nameDna, profileId: id,
        profiles: exists ? profiles.map(item => item.id === id ? updated : item) : [...profiles, updated] } }
    }, false)
  },
  removeNameProfile: () => {
    const id = get().nameDna.profileId
    change(state => ({
      ...state, nameDna: {
        ...state.nameDna,
        profiles: state.nameDna.profiles.filter(item => item.id !== id),
        profileId: state.nameDna.profileId === id ? '' : state.nameDna.profileId,
      },
    }), false)
  },
  recordBatch: ({ settings, weights, results, lexicalPacks, semanticModel, wordplayMode, variationOf }, parent) => {
    const entry: HistoryEntry = { id: crypto.randomUUID(), createdAt: Date.now(), usedCustom: Object.keys(weights).some(isCustomCorpusId),
      settings, weights, results, lexicalPacks, semanticModel, wordplayMode, variationOf }
    change(state => ({
      ...state, history: [entry, ...state.history].slice(0, 20),
      genealogy: parent && results.length ? trackVariations(state.genealogy ?? {}, parent, results) : state.genealogy,
    }))
  },
  clearHistory: () => change(state => ({
    ...state, history: [], genealogy: state.genealogy && savedAncestry(state.genealogy, state.collections.flatMap(collection => collection.items)),
  })),
  clearPackRestore: () => change(state => ({ ...state, packRestore: undefined })),
  setCorpusWeight: (id, weight) => change(state => corpusIds(state).includes(id) ? updateWeights(state, { [id]: weight }) : state),
  setCorpusEnabled: (id, enabled) => change(state => {
    if (!corpusIds(state).includes(id)) return state
    const weight = enabled ? (state.weights[id] || state.previousWeights[id] || modeWeights[state.settings.mode][id] || 35) : 0
    return updateWeights(state, { [id]: weight })
  // Show the new checkbox state once its weight is committed so an immediate reload keeps it.
  }, false),
  disableCorpora: () => change(state => updateWeights(state, Object.fromEntries(corpusIds(state).map(id => [id, 0]))), false),
  resetWeights: () => change(state => ({ ...state, weights: { ...modeWeights[state.settings.mode], ...customWeights(state, true) },
    weightOverrides: {}, previousWeights: {} }), false),
  useMarkovPreset: id => saveSelection(state => {
    if (!corpusIds(state).includes(id)) return state
    const weight = state.weights[id] || state.previousWeights[id] || modeWeights[state.settings.mode][id] || 35
    const weights = Object.fromEntries(corpusIds(state).map(key => [key, key === id ? weight : 0]))
    return { ...updateWeights(state, weights), settings: { ...state.settings, method: 'markov' } }
  }),
  setConfiguration: (settings, weights) => saveSelection(state => {
    const selected = Object.fromEntries(corpusIds(state).map(id => [id, weights[id] ?? 0]))
    return { ...state, settings, weights: selected, weightOverrides: selected }
  }),
  selectCorpusEditor: id => change(state => validEditor(state, id) ? { ...state, corpusEditorId: id } : state),
  editCorpusDraft: (id, update) => change(state => {
    if (!validEditor(state, id)) return state
    const draft = { ...corpusDraftFor(state, id), ...update }
    return { ...state, corpusDrafts: { ...state.corpusDrafts,
      [id]: { name: draft.name.slice(0, 64), words: draft.words.slice(0, maxCorpusFileSize) } } }
  }),
  saveCustomCorpus: (id, enteredName, corpus) => new Promise(resolve => {
    const newId = id || 'custom:' + crypto.randomUUID()
    let error: 'duplicate' | 'missing' | undefined
    change(state => {
      error = undefined
      if (!validEditor(state, id)) { error = 'missing'; return state }
      const existing = state.customCorpora.find(item => item.id === id)
      const name = enteredName.trim().slice(0, 64) || existing?.name || availableCorpusName(state)
      if (state.customCorpora.some(item => item.id !== id && item.name.toLowerCase() === name.toLowerCase())) {
        error = 'duplicate'
        return state
      }
      const updated = { ...corpus, id: newId, name }
      const customCorpora = id ? state.customCorpora.map(item => item.id === id ? updated : item) : [...state.customCorpora, updated]
      const corpusDrafts = { ...state.corpusDrafts }
      delete corpusDrafts[id]
      return { ...(id ? state : updateWeights(state, { [newId]: 35 })), customCorpora, corpusDrafts,
        corpusEditorId: state.corpusEditorId === id ? newId : state.corpusEditorId }
    }, false, saved => resolve(error ?? (saved ? 'saved' : 'temporary')))
  }),
  removeCustomCorpus: id => change(state => {
    const omit = <T,>(values: Record<string, T>) => Object.fromEntries(Object.entries(values).filter(([key]) => key !== id))
    return { ...state, customCorpora: state.customCorpora.filter(item => item.id !== id),
      corpusDrafts: omit(state.corpusDrafts), corpusEditorId: state.corpusEditorId === id ? '' : state.corpusEditorId,
      weights: omit(state.weights), weightOverrides: omit(state.weightOverrides), previousWeights: omit(state.previousWeights),
      corpusCombinations: state.corpusCombinations.map(mix => ({ ...mix, weights: omit(mix.weights) })) }
  }, false),
  setCorpusMix: mix => change(state => ({ ...state, settings: { ...state.settings, mix } }), false),
  saveCorpusCombination: name => new Promise(resolve => {
    const id = crypto.randomUUID()
    const label = name.trim().slice(0, 64)
    change(state => {
      if (!label) return state
      const weights = Object.fromEntries(corpusIds(state).map(key => [key, state.weights[key] ?? 0]).filter(([, weight]) => Number(weight) > 0))
      const match = state.corpusCombinations.find(item => item.name.toLowerCase() === label.toLowerCase())
      const mix = { id: match?.id ?? id, name: label, mix: state.settings.mix, weights }
      return { ...state, corpusCombinations: match
        ? state.corpusCombinations.map(item => item.id === match.id ? mix : item) : [...state.corpusCombinations, mix] }
    }, false, resolve)
  }),
  loadCorpusCombination: id => change(state => {
    const mix = state.corpusCombinations.find(item => item.id === id)
    if (!mix) return state
    return { ...updateWeights(state, Object.fromEntries(corpusIds(state).map(key => [key, mix.weights[key] ?? 0]))),
      settings: { ...state.settings, mix: mix.mix } }
  }, false),
  removeCorpusCombination: id => change(state => ({ ...state, corpusCombinations: state.corpusCombinations.filter(item => item.id !== id) }), false),
  addCollection: name => {
    const match = get().collections.find(collection => collection.name.toLowerCase() === name.toLowerCase())
    if (match) return match.id
    const id = 'collection:' + name.toLowerCase()
    change(state => state.collections.some(collection => collection.name.toLowerCase() === name.toLowerCase()) ? state
      : { ...state, collections: [...state.collections, { id, name, items: [] }] })
    return id
  },
  toggleSaved: (id, result) => {
    const name = result.name.toLowerCase()
    const remove = get().collections.find(collection => collection.id === id)?.items.some(item => item.name.toLowerCase() === name)
    change(state => ({
      ...state, collections: state.collections.map(collection => {
        if (collection.id !== id) return collection
        const items = collection.items.filter(item => item.name.toLowerCase() !== name)
        return { ...collection, items: remove ? items : [...items, result] }
      }),
    }))
  },
}))

export function inCollection(collection: Collection | undefined, result: Result) {
  return collection?.items.some(item => item.name.toLowerCase() === result.name.toLowerCase()) ?? false
}
