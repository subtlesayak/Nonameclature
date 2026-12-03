import type { PackManifest } from './types.ts'

export class WordEmbeddings {
  private readonly rows: Map<string, number>
  private readonly dimensions: number
  private readonly scales: Float32Array
  private readonly vectors: Int8Array

  constructor(words: readonly string[], dimensions: number, scales: Float32Array, vectors: Int8Array) {
    this.rows = new Map(words.map((word, index) => [word, index]))
    this.dimensions = dimensions
    this.scales = scales
    this.vectors = vectors
  }

  encode(words: readonly string[]) {
    const vector = new Float32Array(this.dimensions)
    let count = 0
    for (const word of words) {
      const row = this.rows.get(word)
      if (row === undefined) continue
      const offset = row * this.dimensions
      const scale = this.scales[row]
      for (let i = 0; i < vector.length; i++) vector[i] += this.vectors[offset + i] * scale
      count++
    }
    const length = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0))
    if (!count || !length) return undefined
    return vector.map(value => value / length)
  }
}

export function readEmbeddings(bytes: Uint8Array, manifest: PackManifest): WordEmbeddings {
  const error = () => new Error('The semantic model does not match its catalog entry.')
  if (manifest.kind !== 'embeddings' || bytes.byteLength !== manifest.uncompressedBytes || bytes.byteLength < 4) throw error()
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const headerLength = view.getUint32(0, true)
  if (headerLength < 2 || headerLength > 2_000_000 || headerLength > bytes.byteLength - 4) throw error()
  const header = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(4, 4 + headerLength))) as {
    format?: unknown; id?: unknown; kind?: unknown; version?: unknown; language?: unknown; words?: unknown; dimensions?: unknown
  }
  const wordPattern = manifest.language === 'mul' ? /^(?=.*\p{L})[\p{L}\p{M}]{2,32}$/u : /^[a-z]{2,28}$/u
  if (!header || header.format !== manifest.format || header.id !== manifest.id || header.version !== manifest.version
    || header.kind !== manifest.kind || header.language !== manifest.language || !Array.isArray(header.words)
    || header.words.length !== manifest.entries || !header.words.every(word => typeof word === 'string' && wordPattern.test(word))
    || new Set(header.words).size !== header.words.length || typeof header.dimensions !== 'number'
    || !Number.isInteger(header.dimensions) || header.dimensions < 1 || header.dimensions > 512) throw error()
  const scalesOffset = 4 + headerLength
  const vectorsOffset = scalesOffset + 4 * header.words.length
  if (vectorsOffset + header.words.length * header.dimensions !== bytes.byteLength) throw error()
  const scales = Float32Array.from(header.words, (_, index) => view.getFloat32(scalesOffset + 4 * index, true))
  if (scales.some(scale => !Number.isFinite(scale) || scale <= 0)) throw error()
  return new WordEmbeddings(header.words, header.dimensions, scales,
    new Int8Array(bytes.buffer, bytes.byteOffset + vectorsOffset))
}
