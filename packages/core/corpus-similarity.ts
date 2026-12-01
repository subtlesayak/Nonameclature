import { graphemes, normalize, similarity } from './text.ts'

function counts(letters: readonly string[]) {
  const frequencies = new Map<string, number>()
  for (const letter of letters) frequencies.set(letter, (frequencies.get(letter) ?? 0) + 1)
  return frequencies
}

export class CorpusSimilarity {
  private readonly words: Set<string>
  private readonly rows: string[][]
  private readonly byLetter = new Map<string, { row: number; count: number }[]>()

  constructor(words: readonly string[]) {
    this.words = new Set(words.map(normalize))
    this.rows = [...this.words].map(graphemes)
    for (const [row, letters] of this.rows.entries()) {
      for (const [letter, count] of counts(letters)) {
        const entries = this.byLetter.get(letter) ?? []
        entries.push({ row, count })
        this.byLetter.set(letter, entries)
      }
    }
  }

  nearest(name: string, letters = graphemes(normalize(name))) {
    if (this.words.has(normalize(name))) return 1
    const sharedLetters = new Map<number, number>()
    for (const [letter, count] of counts(letters)) {
      for (const entry of this.byLetter.get(letter) ?? []) {
        sharedLetters.set(entry.row, (sharedLetters.get(entry.row) ?? 0) + Math.min(count, entry.count))
      }
    }
    // An edit can account for at most one letter missing from the longer word.
    // A transposition preserves all letter counts. The resulting upper bound
    // remains safe for the restricted Damerau–Levenshtein distance.
    const candidates = [...sharedLetters].map(([row, count]) => {
      const length = Math.max(letters.length, this.rows[row].length)
      return { row, bound: 1 - (length - count) / length }
    }).sort((a, b) => b.bound - a.bound)
    let best = 0
    for (const { row, bound } of candidates) {
      if (bound <= best) break
      best = Math.max(best, similarity(letters, this.rows[row]))
    }
    return best
  }
}
