import { LexicalIndex } from '../../../packages/lexical/index.ts'
import { readPack, type PackManifest } from '../../../packages/lexical/types.ts'

type InstalledIndex = { signature: string; index?: LexicalIndex; versions: { id: string; version: string }[] }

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

async function unpack(bytes: ArrayBuffer, manifest: PackManifest) {
  const blob = new Blob([bytes])
  const output = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  if (output.byteLength !== manifest.uncompressedBytes) throw Error('The decompressed pack has the wrong size.')
  return readPack(new TextDecoder('utf-8', { fatal: true }).decode(output), manifest)
}

export async function installPack(manifest: PackManifest, url: URL) {
  const response = await fetch(url, { credentials: 'same-origin' })
  if (!response.ok) throw Error('The pack could not be downloaded. Check your connection and try again.')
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

export async function loadInstalledIndex(previous?: InstalledIndex): Promise<InstalledIndex> {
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
      signature = JSON.stringify(manifests.result.map(item => [item.id, item.version, item.sha256]))
      if (signature === previous?.signature) return
      for (const manifest of manifests.result) {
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
  const packs = await Promise.all(snapshot.payloads.map(({ manifest, bytes }) => unpack(bytes, manifest)))
  return {
    signature: snapshot.signature,
    index: packs.length ? new LexicalIndex(packs) : undefined,
    versions: snapshot.payloads.map(({ manifest: { id, version } }) => ({ id, version })),
  }
}
