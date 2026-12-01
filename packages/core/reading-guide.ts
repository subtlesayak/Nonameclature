import { normalize } from './text.ts'
import type { Candidate, ReadingGuide } from './types.ts'

const longVowel: Record<string, string> = { ā: 'a', ē: 'e', ī: 'i', ō: 'o', ū: 'u' }
const kana = /^[ぁ-ゖァ-ヶー]+$/u
const smallKana = /^[ァィゥェォャュョヮぁぃぅぇぉゃゅょゎ]$/u

function kanaMoras(spelling: string) {
  const units: string[] = []
  for (const character of spelling) {
    if (!smallKana.test(character)) {
      if (character === 'ー' && (!units.length || /[っッんン]$/u.test(units.at(-1)!))) return
      units.push(character)
      continue
    }
    const previous = units.at(-1)
    if (!previous || previous.length > 1 || /[っッんンー]$/u.test(previous)) return
    units[units.length - 1] += character
  }
  return units
}

function romanMoras(spelling: string) {
  const entries: string[] = []
  const unit = /(?:(?:ch|sh|ts)|[bcdfghjkmnprstvwz]y?)?[aeiouāēīōū]/uy
  let offset = 0
  while (offset < spelling.length) {
    const remaining = spelling.slice(offset)
    const dependent = /^(?:n'|([kstp])(?=\1)|t(?=ch))/u.exec(remaining)?.[0]
    if (dependent) {
      entries.push(dependent.replace("'", ''))
      offset += dependent.length
      continue
    }
    unit.lastIndex = offset
    const mora = unit.exec(spelling)?.[0]
    if (mora) {
      const vowel = longVowel[mora.at(-1)!]
      if (vowel) entries.push(mora.slice(0, -1) + vowel, vowel)
      else entries.push(mora)
      offset += mora.length
    } else if (/^n(?:$|[^aeiouāēīōūy])/u.test(remaining)) {
      entries.push('n')
      offset++
    } else return
  }
  return entries.length ? entries : undefined
}

function swahiliSyllables(spelling: string) {
  const regular = spelling.replace(/’/gu, "'")
  const syllables = regular.match(/(?:ch|sh|gh|dh|kh|th|ny|ng'|mb|nd|ng|nj|nz|[bcdfghjklmnprstvwyz])?[aeiou]/gu)
  return syllables?.join('') === regular ? syllables : undefined
}

export function readingGuide(candidate: Candidate): ReadingGuide | undefined {
  const name = normalize(candidate.name).normalize('NFKC')
  const exact = (entry: { form: string; native?: string; reading?: string }) =>
    [entry.form, entry.native, entry.reading].some(value => value && normalize(value).normalize('NFKC') === name)
  const forms = [candidate.evidence, ...(candidate.contributingEvidence ?? [])].flatMap(match => match?.form ? [match.form] : [])
  const record = [...forms, ...(candidate.method === 'meaning' ? candidate.meanings ?? [] : [])].find(exact)
  const moras = kana.test(name) ? kanaMoras(name)
    : record?.language === 'ja' ? romanMoras(normalize(record.reading ?? record.form)) : undefined
  if (moras?.length) return { language: 'ja', kind: 'mora', units: moras }
  if (record?.language === 'sw') {
    const units = swahiliSyllables(normalize(record.form))
    if (units?.length) return { language: 'sw', kind: 'syllable', units,
      ...(units.length > 1 ? { stress: units.length - 2 } : {}) }
  }
  if (record?.language === 'zh' && record.reading) {
    const written = normalize(record.reading).replace(/[\s'’-]/gu, '')
    const units = written.match(/[a-züê]+[0-5]/gu)
    if (units?.join('') === written) return { language: 'zh', kind: 'syllable', units }
  }
}
