import type { LexicalIndex, WordSense } from '../lexical/index.ts'
import { inspiration, portmanteau, syllableParts } from './engines.ts'
import { graphemes, seededRandom, terms, unique } from './text.ts'
import type { Candidate, Settings, WordplayDetails, WordplayMode, WordplayTechnique } from './types.ts'

const connectors = new Set('a an the and or of in for to on with by from at is as it into that'.split(' '))
const glossWords = (value: string) => unique(terms(value).filter(word => word.length > 2 && !connectors.has(word)))
const overlap = (left: readonly string[], right: readonly string[]) => left.filter(word => right.includes(word)).length
const sizes = (word: string) => graphemes(word).length

type Proposal = { candidate: Candidate & { wordplay: WordplayDetails }; confidence: number }

function sensePair(lexical: LexicalIndex, word: string, context: readonly string[]) {
  const senses = lexical.senses(word).slice(0, 24).map((sense, index) => {
    const gloss = glossWords(sense.gloss)
    return { sense, gloss, support: overlap(unique([...gloss, ...sense.members.flatMap(terms)]), context), index }
  }).filter(entry => entry.gloss.length > 1)
  let best: { readings: [WordSense, WordSense]; score: number } | undefined
  for (const [index, first] of senses.entries()) {
    for (const second of senses.slice(index + 1)) {
      const shared = overlap(first.gloss, second.gloss) / Math.min(first.gloss.length, second.gloss.length)
      if (shared >= .5 || first.sense.gloss === second.sense.gloss) continue
      const score = Math.min(3, first.support) + Math.min(3, second.support)
        + Number(first.support > 0 && second.support > 0) - .08 * (first.index + second.index) - shared
      if (!best || score > best.score) best = { readings: [first.sense, second.sense], score }
    }
  }
  return best
}

function commonStart(a: readonly string[], b: readonly string[]) {
  let length = 0
  while (length < a.length && length < b.length && a[length] === b[length]) length++
  return length
}

function blendParts(name: string, head: string, tail: string) {
  const tokens = graphemes(name)
  const left = graphemes(head)
  const right = graphemes(tail)
  const prefix = commonStart(tokens, left)
  const suffix = commonStart([...tokens].reverse(), [...right].reverse())
  if (prefix < Math.min(3, left.length) || suffix < Math.min(3, right.length)) return
  return { prefix: left.slice(0, prefix).join(''), suffix: right.slice(-suffix).join(''),
    retained: (prefix / left.length + suffix / right.length) / 2 }
}

export function wordplayProposals(settings: Settings, technique: WordplayMode, lexical?: LexicalIndex) {
  const random = seededRandom(settings.seed)
  const vocabulary = inspiration(settings.brief, settings.words, lexical, { ...settings, method: 'wordplay' })
  const units = (vocabulary.explicit.length ? vocabulary.explicit : vocabulary.topical)
    .filter(word => !connectors.has(word) && sizes(word) <= 24).slice(0, 8)
  const topics = unique([...units, ...vocabulary.topical])
  const context = new Set(topics)
  const matches = new Map(vocabulary.matches.map(match => [match.word, match]))
  const enabled = (mode: WordplayTechnique) => technique === 'all' || mode === technique
  const proposals: Proposal[] = []
  function add(name: string, style: WordplayTechnique, sources: string[], explanation: string, confidence: number,
    evidence: Omit<WordplayDetails, 'technique'> = {}) {
    const relation = sources.map(source => matches.get(source)).find(Boolean)
    proposals.push({
      candidate: { name, method: 'wordplay', sources, explanation, wordplay: { technique: style, ...evidence },
        ...(relation ? { evidence: relation } : {}) },
      confidence,
    })
  }

  if (enabled('acronym')) {
    const phrases = settings.words.split(/[,;\n]/u).map(phrase => terms(phrase).filter(word => !connectors.has(word)))
    phrases.push(units, terms(settings.brief).filter(word => !connectors.has(word)))
    for (const words of phrases) {
      if (words.length < 2 || words.length > 8) continue
      const initials = words.map(word => graphemes(word)[0]).join('')
      add(initials, 'acronym', words, `Initials of “${words.join(' ')}”`, .89)
    }
  }

  for (const anchor of units) {
    const original = graphemes(anchor)
    const close = vocabulary.matches.filter(match => match.via === anchor && match.weight >= .70 && !match.word.includes(' '))
      .map(match => match.word).slice(0, 4)
    const briefTerms = units.length < 2 ? vocabulary.topical.slice(0, 4) : []
    const complements = unique([...units, ...close, ...briefTerms])
      .filter(word => word !== anchor && !connectors.has(word) && sizes(word) <= 24)
    for (const other of complements) {
      const related = matches.get(other)
      const confidence = units.includes(other) ? .9 : related ? .78 * related.weight : .61
      const sources = [anchor, other]
      if (enabled('compound') && !anchor.includes(other) && !other.includes(anchor)) {
        add(`${anchor} ${other}`, 'compound', sources, `Combines “${anchor}” and “${other}” in full`, confidence)
      }
      if (enabled('portmanteau')) {
        const from = syllableParts(anchor)
        const to = syllableParts(other)
        const blends = unique([
          portmanteau(anchor, other, random),
          from.length > 1 ? from.slice(0, -1).join('') + other : undefined,
          to.length > 1 ? anchor + to.slice(1).join('') : undefined,
        ])
        for (const blend of blends) {
          const parts = blend && blend !== anchor && blend !== other && !/(\p{L})\1\1/u.test(blend) && blendParts(blend, anchor, other)
          if (parts) add(blend, 'portmanteau', sources, `Blends “${anchor}” and “${other}” using “${parts.prefix}” and “${parts.suffix}”`,
            .6 * confidence + .4 * parts.retained)
        }
      }
      if (enabled('embedded') && original.length >= 3) {
        if (other.includes(anchor) && sizes(other) - original.length >= 2) {
          add(other, 'embedded', sources, `Contains “${anchor}” intact within “${other}”`, units.includes(other) ? 1 : .83)
        } else {
          const host = graphemes(other)
          const shared = commonStart(original, host)
          if (shared >= 2 && shared < original.length && host.length - shared >= 3 && original.length - shared <= 2) {
            const opening = host.slice(0, shared).join('')
            add(anchor + host.slice(shared).join(''), 'embedded', sources, `Replaces “${opening}” in “${other}” with “${anchor}”`, confidence)
          }
        }
      }
    }

    if (enabled('double') && lexical) {
      const pair = sensePair(lexical, anchor, topics.filter(word => word !== anchor))
      if (pair) {
        const readings = pair.readings.map(({ gloss, source }) => ({ gloss, source }))
        add(anchor, 'double', [anchor], `“${anchor}” can carry both of these readings`, Math.min(1, .72 + .06 * pair.score), { readings })
      }
    }

    if (enabled('phonetic') && lexical) {
      const homophones = lexical.homophones(anchor, 24).filter(word => sizes(word) >= 2 && !word.includes("'"))
      const hasAnchorSense = lexical.senses(anchor).length > 0
      for (const replacement of homophones) {
        const hasContext = context.has(replacement)
        const hasSense = lexical.senses(replacement).length > 0
        if (!hasContext && !hasSense && hasAnchorSense) continue
        const sound = lexical.soundEvidence(anchor, replacement, 'homophone')
        if (!sound) continue
        const confidence = hasContext ? .99 : hasSense ? .85 : .58
        const explanation = `“${replacement}” has the same dictionary pronunciation as “${anchor}”`
        add(replacement, 'phonetic', [anchor, replacement], explanation, confidence, { sound })
        for (const partner of units.filter(word => word !== anchor && word !== replacement).slice(0, 2)) {
          add(`${replacement} ${partner}`, 'phonetic', [anchor, replacement, partner],
            `${explanation}. Keeps “${partner}” from the brief`, confidence + .04, { sound })
        }
      }
    }

    if (enabled('variation')) {
      const plain = /^[a-z]+$/u.test(anchor)
      const clipping = plain && original.length >= 5 && anchor.match(/^[^aeiouy]*[aeiouy]+[^aeiouy]?/u)?.[0]
      if (clipping && clipping.length >= 3 && clipping.length <= anchor.length - 2) {
        add(clipping, 'variation', [anchor], `Shortens “${anchor}” to its opening letters`, .82)
      }
      if (plain) {
        const spelling = anchor.replace(/ph|ck|qu/u, part => ({ ph: 'f', ck: 'k', qu: 'kw' })[part]!)
        if (spelling !== anchor) add(spelling, 'variation', [anchor], `Changes the spelling of “${anchor}” to suggest a similar sound`, .77)
      }
      if (lexical) {
        const related = new Set(close)
        for (const replacement of lexical.rhymes(anchor, 80)) {
          if (!related.has(replacement) && !context.has(replacement)) continue
          const sound = lexical.soundEvidence(anchor, replacement, 'rhyme')
          if (sound) add(replacement, 'variation', [anchor, replacement], context.has(replacement)
            ? `“${replacement}” comes from the brief and rhymes with “${anchor}”`
            : `“${replacement}” is a related word that rhymes with “${anchor}”`, .93, { sound })
        }
      }
    }
  }
  return { proposals, topics, matches: vocabulary.matches }
}
