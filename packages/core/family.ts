import { graphemes, normalize, seededRandom, terms, unique } from './text.ts'
import type { Candidate, Settings } from './types.ts'

export const familyNamesLimit = 600
export const familyMembersLimit = 12

const nameKey = (name: string) => normalize(name).replace(/[^\p{L}\p{M}]/gu, '')
const endings: Record<Settings['tone'], readonly string[]> = {
  'Clever & playful': ['a', 'ie', 'ina', 'o', 'el'],
  'Clean & direct': ['a', 'an', 'en', 'el', 'in'],
  'Elegant & warm': ['a', 'ia', 'elle', 'ina', 'en'],
  'Bold & unusual': ['ar', 'or', 'en', 'ia', 'is'],
}

type FamilyMember = { name: string; parts: { word: string; tokens: string[] }[] }
type FamilyProposal = { candidate: Candidate; retention: number; tie: number }

function familyMembers(raw: string) {
  const members = new Map<string, FamilyMember>()
  for (const entry of raw.slice(0, familyNamesLimit).split(/[,;\n\r]+/u)) {
    const name = entry.trim().normalize('NFC').replace(/[\p{Zs}\t]+/gu, ' ')
    if (!/^[\p{L}][\p{L}\p{M} '-’\p{Join_Control}]*$/u.test(name) || graphemes(name).length > 36) continue
    const parts = terms(name).map(word => ({ word, tokens: graphemes(word) }))
      .filter(part => part.tokens.length >= 2 && part.tokens.length <= 24).slice(0, 2)
    if (parts.length && !members.has(nameKey(name))) members.set(nameKey(name), { name, parts })
    if (members.size >= familyMembersLimit) break
  }
  return [...members.values()]
}

function joinFragments(first: string[], second: string[]) {
  for (let overlap = Math.min(2, first.length - 1, second.length - 1); overlap > 0; overlap--) {
    if (first.slice(-overlap).join('') === second.slice(0, overlap).join('')) {
      return first.join('') + second.slice(overlap).join('')
    }
  }
  return first.join('') + second.join('')
}

function fragmentLengths(length: number) {
  return unique([Math.max(2, Math.round(length * .55)), Math.max(2, Math.round(length * .75)), length])
}

function seamPenalty(prefix: string[], suffix: string[]) {
  const before = prefix.slice(-2).join('').normalize('NFD').replace(/\p{M}/gu, '')
  const after = suffix.slice(0, 2).join('').normalize('NFD').replace(/\p{M}/gu, '')
  if (!/^[a-z]+$/u.test(before + after) || before.at(-1) === after[0]) return 0
  const consonants = (before.match(/[^aeiouy]+$/u)?.[0].length ?? 0) + (after.match(/^[^aeiouy]+/u)?.[0].length ?? 0)
  if (consonants >= 3 && /[^aeiouy]$/u.test(before) && /^[^aeiouy]/u.test(after)) return .18
  if (/[aeiouy]$/u.test(before) && /^[aeiouy]/u.test(after)) return .13
  return 0
}

export function familyProposals(raw: string, { seed, tone }: Pick<Settings, 'seed' | 'tone'>) {
  const members = familyMembers(raw)
  const originals = new Set(members.flatMap(member => [nameKey(member.name), ...member.parts.map(part => nameKey(part.word))]))
  const proposals = new Map<string, FamilyProposal>()
  const random = seededRandom(seed + '|family')

  function add(name: string, sources: string[], explanation: string, retention: number) {
    const key = nameKey(name)
    if (originals.has(key) || !/^[\p{L}][\p{L}\p{M}’'-]*$/u.test(name) || /(\p{L})\1\1/u.test(name)) return
    const tie = random()
    const existing = proposals.get(key)
    if (!existing || retention > existing.retention || (retention === existing.retention && tie > existing.tie)) {
      proposals.set(key, { candidate: { name, sources, explanation, method: 'family' }, retention, tie })
    }
  }

  for (const member of members) {
    for (const [index, part] of member.parts.entries()) {
      const latin = /^\p{Script=Latin}[\p{Script=Latin}\p{M}]+$/u.test(part.word)
      const length = part.tokens.length
      for (const keep of fragmentLengths(length)) {
        if (keep === length) continue
        const prefix = part.tokens.slice(0, keep)
        add(prefix.join(''), [member.name], `Shortens ${member.name} to “${prefix.join('')}”`, .52 + .12 * keep / length)
      }
      if (latin) {
        // Keep a recognizable stem. A final vowel is often replaced rather than doubled.
        const finalVowel = /^[aeiouy]$/u.test(part.tokens.at(-1)?.normalize('NFD').replace(/\p{M}/gu, '') ?? '')
        const stem = part.tokens.slice(0, finalVowel && length > 2 ? -1 : length)
        for (const ending of endings[tone]) {
          const fragment = stem.join('')
          add(joinFragments(stem, graphemes(ending)), [member.name],
            `Keeps “${fragment}” from ${member.name} and adds “${ending}”`, .63 + .12 * stem.length / length)
        }
      }
      for (const other of members) {
        if (member === other) continue
        for (const [otherIndex, tail] of other.parts.entries()) {
          for (const front of fragmentLengths(length)) {
            for (const back of fragmentLengths(tail.tokens.length)) {
              if (front === length && back === tail.tokens.length && length + back > 5) continue
              const prefix = part.tokens.slice(0, front)
              const suffix = tail.tokens.slice(-back)
              const name = joinFragments(prefix, suffix)
              const balance = Math.min(front / length, back / tail.tokens.length)
              const retention = .81 + .18 * balance - .025 * (index + otherIndex)
                - seamPenalty(prefix, suffix) - .015 * Math.max(0, front + back - 7)
              add(name, [member.name, other.name], `Uses “${prefix.join('')}” from ${member.name} and “${suffix.join('')}” from ${other.name}`, retention)
            }
          }
        }
      }
    }
  }

  return {
    proposals: [...proposals.values()],
    topics: unique(members.flatMap(member => member.parts.map(part => part.word))),
  }
}
