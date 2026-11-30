import type { Random } from './types.ts'

const segmenter = new Intl.Segmenter('und', { granularity: 'grapheme' })
const words = new Intl.Segmenter('und', { granularity: 'word' })
const wordPattern = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}'’-]*$/u

export function graphemes(value: string) {
  return Array.from(segmenter.segment(value), ({ segment }) => segment)
}
export function normalize(value: string) {
  return value.trim().normalize('NFC').toLowerCase()
}
export function terms(value: string) {
  return [...words.segment(normalize(value))]
    .filter(({ isWordLike, segment }) => isWordLike && wordPattern.test(segment))
    .map(({ segment }) => segment)
}
export function titleCase(value: string) {
  const [first = '', ...rest] = graphemes(value)
  return first.toUpperCase() + rest.join('')
}
export function unique<T>(values: Iterable<T>) {
  return [...new Set(values)]
}
export function pick<T>(values: readonly T[], random: Random): T | undefined {
  return values[Math.floor(random() * values.length)]
}
export function seededRandom(seed: string): Random {
  let state = 2166136261
  for (const character of seed.normalize('NFC')) {
    state = Math.imul(state ^ character.codePointAt(0)!, 16777619)
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), state | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}
export function editDistance(a: readonly string[], b: readonly string[]) {
  if (!a.length) return b.length
  if (!b.length) return a.length
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  let next = new Array<number>(b.length + 1)
  let earlier = new Array<number>(b.length + 1)
  for (let i = 0; i < a.length; i++) {
    next[0] = i + 1
    for (let j = 0; j < b.length; j++) {
      next[j + 1] = Math.min(next[j] + 1, previous[j + 1] + 1, previous[j] + Number(a[i] !== b[j]))
      if (i && j && a[i] === b[j - 1] && a[i - 1] === b[j]) next[j + 1] = Math.min(next[j + 1], earlier[j - 1] + 1)
    }
    const reusable = earlier
    earlier = previous
    previous = next
    next = reusable
  }
  return previous[b.length]
}
export function similarity(a: readonly string[], b: readonly string[]) {
  return 1 - editDistance(a, b) / Math.max(a.length, b.length, 1)
}
export function estimateSyllables(word: string): number {
  const plain = normalize(word).normalize('NFD').replace(/\p{M}/gu, '')
  const parts = plain.split(/[ _]+/u)
  if (!parts.every(part => /^[a-z'’-]+$/u.test(part))) return 0
  return parts.reduce((count, part) => {
    const vowels = part.replace(/(?<=[^aeiouy])e$/, '').match(/[aeiouy]+/g)
    return count + Math.max(1, vowels?.length ?? 0)
  }, 0)
}
