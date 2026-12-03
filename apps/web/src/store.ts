import { create } from 'zustand'
import { defaultNameDnaAdherence, defaultSettings, familyNamesLimit, nameDnaAdherence, nameDnaDraftLimit, sanitizeSettings,
  type Dataset, type Mode, type NameDnaAdherence, type Result, type Scores, type Settings } from '../../../packages/core/index.ts'
import { datasets, modeWeights } from '../../../packages/datasets/index.ts'
import type { Batch, HistoryEntry } from './batches.ts'

export type Collection = { id: string; name: string; items: Result[] }
type NameDnaStyle = { examples: string; avoid: string; adherence: NameDnaAdherence }
type NameProfile = NameDnaStyle & { id: string; name: string }
export type NameDnaDraft = NameDnaStyle & { profileId: string; profileName: string; learn: boolean; profiles: NameProfile[] }
export type NameDnaEdit = Partial<NameDnaStyle & Pick<NameDnaDraft, 'profileName' | 'learn'>>
const initialDna: NameDnaDraft = { examples: '', avoid: '', adherence: defaultNameDnaAdherence,
  profileId: '', profileName: '', learn: false, profiles: [] }
const favorites: Collection = { id: 'favorites', name: 'Favorites', items: [] }

function dnaStyle(value?: Partial<NameDnaStyle>): NameDnaStyle {
  return { examples: typeof value?.examples === 'string' ? value.examples.slice(0, nameDnaDraftLimit) : '',
    avoid: typeof value?.avoid === 'string' ? value.avoid.slice(0, nameDnaDraftLimit) : '',
    adherence: nameDnaAdherence(value?.adherence) }
}

type Workspace = {
  settings: Settings; weights: Record<string, number>; weightOverrides: Record<string, number>
  custom?: Dataset; corpusDraft?: string; collections: Collection[]; previousWeights: Record<string, number>
  seedLocked: boolean; history: HistoryEntry[]; familyNames: string; semanticRanking: boolean
  nameDna: NameDnaDraft
}

const initialWorkspace: Workspace = {
  settings: defaultSettings, weights: modeWeights.Project, weightOverrides: {}, previousWeights: {},
  collections: [favorites], seedLocked: false, semanticRanking: false, history: [], familyNames: '', nameDna: initialDna,
}
type Edit = (workspace: Workspace) => Workspace
type Snapshot = { revision: number; state: Workspace }
const key = 'studio-v2'
const emptySnapshot: Snapshot = { revision: 0, state: initialWorkspace }

function fromLegacy(value: unknown): Snapshot {
  if (typeof value !== 'string') return emptySnapshot
  try {
    const legacy = JSON.parse(value).state as Partial<Workspace> | undefined
    if (!legacy) return emptySnapshot
    const settings = legacy.settings ? sanitizeSettings(legacy.settings) : defaultSettings
    const weights = legacy.weights ?? modeWeights[settings.mode]
    const defaults = modeWeights[settings.mode]
    const weightOverrides = Object.fromEntries(Object.keys(defaults)
      .filter(id => (weights[id] ?? 0) !== defaults[id]).map(id => [id, weights[id] ?? 0]))
    return { revision: 0, state: {
      ...initialWorkspace, ...legacy, settings, weights, weightOverrides,
      collections: legacy.collections?.length ? legacy.collections : [favorites],
      familyNames: typeof legacy.familyNames === 'string' ? legacy.familyNames.slice(0, familyNamesLimit) : '',
    } }
  } catch {
    return emptySnapshot
  }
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
    function useSnapshot(previous: Snapshot, migrating = false) {
      const draft = previous.state.nameDna
      const state = { ...initialWorkspace, ...previous.state,
        settings: { ...defaultSettings, ...previous.state.settings },
        nameDna: { ...initialDna, ...draft, ...dnaStyle(draft),
          profiles: draft?.profiles?.map(profile => ({ ...profile, ...dnaStyle(profile) })) ?? [] } }
      snapshot = edit ? { revision: previous.revision + 1, state: edit(state) } : { ...previous, state }
      if (edit) {
        store.put(snapshot, key)
        if (migrating) store.delete('studio-v1')
      }
    }
    const request = store.get(key)
    request.onsuccess = () => {
      if (request.result) useSnapshot(request.result as Snapshot)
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
const pending: { edit: Edit; optimistic: boolean; settled?: (saved: boolean) => void }[] = []

function publish() {
  useStudio.setState(pending.reduce((state, { edit, optimistic }) => optimistic ? edit(state) : state, committed.state))
}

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
    const { edit, settled } = pending[0]
    let saved = false
    try {
      if (storageFailed) committed = { revision: committed.revision + 1, state: edit(committed.state) }
      else {
        // Apply the action to the latest durable state inside one read/write transaction.
        committed = await accessWorkspace(edit)
        saved = true
      }
    } catch {
      committed = { revision: committed.revision + 1, state: edit(committed.state) }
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

function change(edit: Edit, optimistic = true, settled?: (saved: boolean) => void) {
  pending.push({ edit, optimistic, settled })
  if (optimistic) publish()
  void flush()
}

type Studio = Workspace & {
  setSettings: (settings: Partial<Settings>) => void
  setRankingWeight: (key: keyof Scores, value: number) => void
  setMode: (mode: Mode, method?: Settings['method']) => void
  setSeedLocked: (seedLocked: boolean) => void
  setSemanticRanking: (semanticRanking: boolean) => void
  setFamilyNames: (familyNames: string) => void
  editNameDna: (draft: NameDnaEdit) => void
  loadNameProfile: (id: string) => void
  saveNameProfile: () => void
  removeNameProfile: () => void
  recordBatch: (batch: Batch) => void
  clearHistory: () => void
  setCorpusWeight: (id: string, weight: number) => void
  setCorpusEnabled: (id: string, enabled: boolean) => void
  disableCorpora: () => void
  resetWeights: () => void
  useMarkovPreset: (id: string) => void
  setConfiguration: (settings: Settings, weights: Record<string, number>) => void
  setCustom: (custom?: Dataset) => Promise<boolean>
  setCorpusDraft: (value: string) => void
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

const corpusIds = [...datasets.map(dataset => dataset.id), 'custom']

export const useStudio = create<Studio>()((_set, get) => ({
  ...initialWorkspace,
  setSettings: update => change(state => ({ ...state, settings: { ...state.settings, ...update } })),
  setRankingWeight: (key, value) => change(state => ({
    ...state, settings: { ...state.settings, ranking: { ...state.settings.ranking, [key]: value } },
  })),
  setMode: (mode, suggestedMethod) => change(state => {
    const method = suggestedMethod ?? (state.settings.method === 'family' ? 'hybrid' : state.settings.method)
    if (state.settings.mode === mode && state.settings.method === method) return state
    return { ...state, settings: { ...state.settings, mode, method },
      weights: { ...modeWeights[mode], ...(state.custom ? { custom: state.weights.custom ?? 35 } : {}), ...state.weightOverrides } }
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
  recordBatch: ({ settings, weights, results, lexicalPacks, semanticModel, wordplayMode }) => {
    const entry: HistoryEntry = { id: crypto.randomUUID(), createdAt: Date.now(), usedCustom: (weights.custom ?? 0) > 0,
      settings, weights, results, lexicalPacks, semanticModel, wordplayMode }
    change(state => ({ ...state, history: [entry, ...state.history].slice(0, 20) }))
  },
  clearHistory: () => change(state => ({ ...state, history: [] })),
  setCorpusWeight: (id, weight) => change(state => updateWeights(state, { [id]: weight })),
  setCorpusEnabled: (id, enabled) => change(state => {
    const weight = enabled ? (state.weights[id] || state.previousWeights[id] || modeWeights[state.settings.mode][id] || 35) : 0
    return updateWeights(state, { [id]: weight })
  // Show the new checkbox state once its weight is committed so an immediate reload keeps it.
  }, false),
  disableCorpora: () => change(state => updateWeights(state, Object.fromEntries(corpusIds.map(id => [id, 0])))),
  resetWeights: () => change(state => ({ ...state, weights: { ...modeWeights[state.settings.mode], ...(state.custom ? { custom: 35 } : {}) },
    weightOverrides: {}, previousWeights: {} })),
  useMarkovPreset: id => change(state => {
    const weight = state.weights[id] || state.previousWeights[id] || modeWeights[state.settings.mode][id] || 35
    const weights = Object.fromEntries(corpusIds.map(key => [key, key === id ? weight : 0]))
    return { ...updateWeights(state, weights), settings: { ...state.settings, method: 'markov' } }
  }),
  setConfiguration: (settings, weights) => change(state => {
    const selected = Object.fromEntries(datasets.map(({ id }) => [id, weights[id] ?? 0]))
    if (state.custom) selected.custom = weights.custom ?? 0
    return { ...state, settings, weights: selected, weightOverrides: selected }
  }),
  setCustom: custom => new Promise(resolve => change(state => ({
    ...updateWeights(state, { custom: custom ? 35 : 0 }), custom,
    corpusDraft: custom?.words.join('\n') ?? state.corpusDraft ?? state.custom?.words.join('\n'),
  }), false, resolve)),
  setCorpusDraft: corpusDraft => change(state => ({ ...state, corpusDraft })),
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
