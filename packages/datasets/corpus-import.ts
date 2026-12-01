import { maxNameParts } from '../core/markov.ts'
import { graphemes, normalize, unique } from '../core/text.ts'
import type { Dataset } from '../core/types.ts'

export const maxCorpusFileSize = 750_000

function checkSize(contents: string) {
  if (contents.length > maxCorpusFileSize) throw new Error('Choose a text file smaller than 750 KB.')
}

function customCorpus(candidates: string[], filename: string, emptyMessage: string): Dataset {
  const words = unique(candidates).filter(value => {
    if (value.length > 256 || graphemes(value).length > 48) return false
    const parts = value.split('_')
    return parts.length <= maxNameParts && parts.every(part => /^[\p{L}\p{M}\p{N}'’-]+$/u.test(part) && /[\p{L}\p{N}]/u.test(part))
  }).slice(0, 2_500)
  if (words.length < 2) throw new Error(emptyMessage)
  return { id: 'custom', name: 'Custom corpus', language: 'und', source: filename, license: 'User-provided', words }
}

export function importCorpus(contents: string, filename: string): Dataset {
  checkSize(contents)
  const candidates = contents.split(/[,;\s]+/u).map(value => normalize(value.replace(/^"|"$/g, '')))
  return customCorpus(candidates, filename, 'Add at least two distinct words, separated by commas or spaces.')
}

export function parseCorpusCsv(contents: string): string[][] {
  checkSize(contents)
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quote: 'open' | 'closed' | undefined

  function finishField() {
    row.push(field)
    field = ''
    quote = undefined
  }

  function finishRow() {
    finishField()
    if (row.some(value => value.trim())) rows.push(row)
    row = []
  }

  for (let i = contents.charCodeAt(0) === 0xfeff ? 1 : 0; i < contents.length; i++) {
    const character = contents[i]
    if (quote === 'open') {
      if (character !== '"') field += character
      else if (contents[i + 1] === '"') {
        field += '"'
        i++
      } else quote = 'closed'
    } else if (character === ',') finishField()
    else if (character === '\r' || character === '\n') {
      finishRow()
      if (character === '\r' && contents[i + 1] === '\n') i++
    } else if (character === '"' && !quote && !field.trim()) {
      field = ''
      quote = 'open'
    } else if (quote !== 'closed' && character !== '"') field += character
    else if (quote !== 'closed' || !/^[ \t]$/u.test(character)) throw new Error('Check the quotation marks in the CSV file.')
  }

  if (quote === 'open') throw new Error('Close the quoted field in the CSV file.')
  finishRow()
  return rows
}

export function importCorpusColumn(rows: readonly (readonly string[])[], filename: string, column: number, hasHeader: boolean): Dataset {
  if (!Number.isInteger(column) || column < 0 || !rows.some(row => column < row.length)) {
    throw new Error('Choose an existing CSV column.')
  }
  const candidates = rows.slice(hasHeader ? 1 : 0).map(row => normalize(row[column] ?? '').replace(/\s+/gu, '_'))
  return customCorpus(candidates, filename, 'Choose a column with at least two distinct names.')
}
