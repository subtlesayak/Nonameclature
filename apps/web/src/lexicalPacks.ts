import { readEmbeddings, type WordEmbeddings } from '../../../packages/lexical/embeddings.ts'
import { LexicalIndex } from '../../../packages/lexical/index.ts'
import { readPack, type PackManifest } from '../../../packages/lexical/types.ts'
import type { PackVersion } from './batches.ts'

type InstalledIndex = {
  signature: string
  index?: LexicalIndex
  versions: PackVersion[]
  semantic?: PackVersion & { language: string; model: WordEmbeddings }
}

let database: Promise<IDBDatabase> | undefined
function openStore() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('nonameclature-lexical-packs', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('manifests', { keyPath: 'id' })
      request.result.createObjectStore('payloads')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return database
}

export async function listInstalledPacks(): Promise<PackManifest[]> {
  const db = await openStore()
  return new Promise((resolve, reject) => {
    const request = db.transaction('manifests').objectStore('manifests').getAll()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function changePack(update: (metadata: IDBObjectStore, payloads: IDBObjectStore) => void) {
  const db = await openStore()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['manifests', 'payloads'], 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onerror = tx.onabort = () => reject(tx.error)
    update(tx.objectStore('manifests'), tx.objectStore('payloads'))
  })
}

async function decompress(bytes: ArrayBuffer, manifest: PackManifest) {
  const blob = new Blob([bytes])
  const output = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  if (output.byteLength !== manifest.uncompressedBytes) throw Error('The decompressed pack has the wrong size.')
  return new Uint8Array(output)
}

export async function installPack(manifest: PackManifest) {
  const response = await fetch(new URL(manifest.path, document.baseURI), { credentials: 'same-origin' }).catch(() => undefined)
  if (!response?.ok) throw Error('The pack could not be downloaded. Check your connection and try again.')
  const bytes = await response.arrayBuffer()
  if (bytes.byteLength !== manifest.bytes) throw Error('The downloaded pack has the wrong size.')
  const checksum = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const hex = Array.from(checksum, value => value.toString(16).padStart(2, '0')).join('')
  if (hex !== manifest.sha256) throw Error('The pack did not pass its integrity check.')
  await changePack((metadata, payloads) => {
    metadata.put(manifest)
    payloads.put(bytes, manifest.id)
  })
}

export function removePack(id: string) {
  return changePack((metadata, payloads) => {
    metadata.delete(id)
    payloads.delete(id)
  })
}

export async function loadInstalledIndex(previous?: InstalledIndex, semanticLanguages: readonly string[] = []): Promise<InstalledIndex> {
  const db = await openStore()
  const snapshot = await new Promise<{
    signature: string
    payloads: { manifest: PackManifest; bytes: ArrayBuffer }[]
  }>((resolve, reject) => {
    const tx = db.transaction(['manifests', 'payloads'])
    const manifests = tx.objectStore('manifests').getAll() as IDBRequest<PackManifest[]>
    const payloads: { manifest: PackManifest; bytes: ArrayBuffer }[] = []
    let signature = ''
    manifests.onsuccess = () => {
      const installed = manifests.result
      const models = installed.filter(item => item.kind === 'embeddings')
      const model = semanticLanguages.map(language => models.find(item => item.language === language)
        ?? models.find(item => item.languages?.some(option => option.code === language))).find(item => !!item)
      const selected = installed.filter(item => item.kind !== 'embeddings' || item === model)
      signature = JSON.stringify(selected.map(item => [item.id, item.version, item.sha256]))
      if (signature === previous?.signature) return
      for (const manifest of selected) {
        const data = tx.objectStore('payloads').get(manifest.id)
        data.onsuccess = () => {
          if (data.result) payloads.push({ manifest, bytes: data.result })
        }
      }
    }
    tx.oncomplete = () => resolve({ signature, payloads })
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
  if (previous?.signature === snapshot.signature) return previous
  const ordinary = snapshot.payloads.filter(({ manifest }) => manifest.kind !== 'embeddings')
  const decoded = await Promise.allSettled(ordinary.map(async ({ manifest, bytes }) => ({
    manifest,
    pack: readPack(new TextDecoder('utf-8', { fatal: true }).decode(await decompress(bytes, manifest)), manifest),
  })))
  const loaded = decoded.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
  const embeddings = snapshot.payloads.find(({ manifest }) => manifest.kind === 'embeddings')
  let semantic: InstalledIndex['semantic']
  if (embeddings) {
    const { manifest, bytes } = embeddings
    try {
      semantic = { id: manifest.id, version: manifest.version, language: manifest.language,
        model: readEmbeddings(await decompress(bytes, manifest), manifest) }
    } catch {
      // The dictionary and the base ranking remain available if the local model cannot be read.
    }
  }
  return {
    signature: snapshot.signature,
    index: loaded.length ? new LexicalIndex(loaded.map(({ pack }) => pack)) : undefined,
    versions: loaded.map(({ manifest: { id, version } }) => ({ id, version })),
    semantic,
  }
}
