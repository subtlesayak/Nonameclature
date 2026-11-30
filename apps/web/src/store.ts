import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { defaultSettings, familyNamesLimit, sanitizeSettings, type Dataset, type Result, type Settings } from '../../../packages/core/index.ts'
import { modeWeights } from '../../../packages/datasets/index.ts'
import type { Batch, HistoryEntry } from './batches.ts'

export type Collection = { id: string; name: string; items: Result[] }
const favorites: Collection = { id: 'favorites', name: 'Favorites', items: [] }
export const initialSettings = {
  ...defaultSettings,
  brief: 'An open-source app that connects cameras across manufacturers.',
  words: 'Camera, Camaraderie, Optics, Connection, Together',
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

export const storageWarning = 'Local storage is unavailable. Export your work before closing this tab.'
async function transaction<T>(kind: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDatabase()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('workspace', kind)
    const request = operation(tx.objectStore('workspace'))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = tx.onerror = () => reject(tx.error ?? request.error)
  })
}
const memory = new Map<string, string>()
let storageFailed = false
function reportStorageFailure() {
  storageFailed = true
  window.dispatchEvent(new Event('nonameclature:storage'))
}
export function hasStorageFailure() { return storageFailed }

const storage: StateStorage = {
  async getItem(key) {
    try { return (await transaction('readonly', store => store.get(key))) ?? null }
    catch { reportStorageFailure(); return memory.get(key) ?? null }
  },
  async setItem(key, value) {
    memory.set(key, value)
    try { await transaction('readwrite', store => store.put(value, key)) }
    catch { reportStorageFailure() }
  },
  async removeItem(key) {
    memory.delete(key)
    try { await transaction('readwrite', store => store.delete(key)) }
    catch { reportStorageFailure() }
  },
}

type Studio = {
  settings: Settings; weights: Record<string, number>; custom?: Dataset; collections: Collection[]
  previousWeights: Record<string, number>
  seedLocked: boolean; history: HistoryEntry[]; familyNames: string; semanticRanking: boolean
  setSettings: (settings: Partial<Settings>) => void
  setSeedLocked: (seedLocked: boolean) => void
  setSemanticRanking: (semanticRanking: boolean) => void
  setFamilyNames: (familyNames: string) => void
  recordBatch: (batch: Batch) => void
  clearHistory: () => void
  setWeights: (weights: Record<string, number>) => void
  setCorpusEnabled: (id: string, enabled: boolean) => void
  setConfiguration: (settings: Settings, weights: Record<string, number>) => void
  setCustom: (custom?: Dataset) => void
  addCollection: (name: string) => string
  toggleSaved: (id: string, result: Result) => void
}

export const useStudio = create<Studio>()(persist((set, get) => ({
  settings: initialSettings,
  weights: modeWeights.Project,
  previousWeights: {},
  collections: [favorites],
  seedLocked: false,
  semanticRanking: false,
  history: [],
  familyNames: '',
  setSettings: update => set(state => ({ settings: { ...state.settings, ...update } })),
  setSeedLocked: seedLocked => set({ seedLocked }),
  setSemanticRanking: semanticRanking => set({ semanticRanking }),
  setFamilyNames: familyNames => set({ familyNames: familyNames.slice(0, familyNamesLimit) }),
  recordBatch: ({ settings, weights, results, lexicalPacks, semanticModel, wordplayMode }) => set(state => ({
    history: [{
      id: crypto.randomUUID(), createdAt: Date.now(), usedCustom: (weights.custom ?? 0) > 0,
      settings, weights, results, lexicalPacks, semanticModel, wordplayMode,
    }, ...state.history].slice(0, 20),
  })),
  clearHistory: () => set({ history: [] }),
  setWeights: weights => set(state => ({
    weights,
    previousWeights: {
      ...state.previousWeights,
      ...Object.fromEntries(Object.entries(state.weights).filter(([, weight]) => weight > 0)),
    },
  })),
  setCorpusEnabled: (id, enabled) => {
    const { weights, previousWeights, settings, setWeights } = get()
    const weight = enabled ? (weights[id] || previousWeights[id] || modeWeights[settings.mode][id] || 35) : 0
    setWeights({ ...weights, [id]: weight })
  },
  setConfiguration: (settings, weights) => set({ settings, weights }),
  setCustom: custom => set(state => ({ custom, weights: { ...state.weights, custom: custom ? 35 : 0 } })),
  addCollection: name => {
    const match = get().collections.find(collection => collection.name.toLowerCase() === name.toLowerCase())
    if (match) return match.id
    const id = crypto.randomUUID()
    set(state => ({ collections: [...state.collections, { id, name, items: [] }] }))
    return id
  },
  toggleSaved: (id, result) => set(state => ({
    collections: state.collections.map(collection => {
      if (collection.id !== id) return collection
      const saved = collection.items.some(item => item.name.toLowerCase() === result.name.toLowerCase())
      return { ...collection, items: saved
        ? collection.items.filter(item => item.name.toLowerCase() !== result.name.toLowerCase())
        : [...collection.items, result] }
    }),
  })),
}), {
  name: 'studio-v1',
  storage: createJSONStorage(() => storage),
  skipHydration: true,
  merge: (persisted, current) => {
    const stored = persisted as Partial<Studio> | undefined
    return {
      ...current, ...stored,
      settings: stored?.settings ? sanitizeSettings(stored.settings) : current.settings,
      collections: stored?.collections?.length ? stored.collections : current.collections,
      familyNames: typeof stored?.familyNames === 'string' ? stored.familyNames.slice(0, familyNamesLimit) : current.familyNames,
    }
  },
}))

export function inCollection(collection: Collection | undefined, result: Result) {
  return collection?.items.some(item => item.name.toLowerCase() === result.name.toLowerCase()) ?? false
}
