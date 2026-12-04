import type { LexicalIndex } from '../lexical/index.ts'
import { associations, roots, type StarterLexeme } from '../lexical/starter.ts'
import type { LexicalMatch } from '../lexical/types.ts'
import { editDistance, graphemes, normalize, pick, terms, unique } from './text.ts'
import { defaultSettings, type Candidate, type Random, type Settings, type Tone } from './types.ts'

const stop = new Set('about across after also another because being build could create does every from have idea into make naming names need only other really something than that their them these they thing this through tool used want were what when where which while will with would your app project open source'.split(' '))
const lexicalConnectors = new Set('and are but for how the via was who why yet'.split(' '))

type WordplaySource = StarterLexeme & { evidence?: LexicalMatch }

export function inspiration(brief: string, words: string, lexical?: LexicalIndex,
  { method, vocabularyLanguage, vocabularyScript }: Pick<Settings, 'method' | 'vocabularyLanguage' | 'vocabularyScript'> = defaultSettings) {
  const explicit = unique(terms(words)).filter(word => graphemes(word).length > 1).slice(0, 24)
  const topical = unique(terms(brief)).filter(word => graphemes(word).length > 2 && !stop.has(word)).slice(0, 24)
  const themes = new Set([...explicit, ...topical])
  const relevant = (lexemes: StarterLexeme[]) => lexemes.filter(item =>
    item.tags.some(tag => themes.has(tag) || themes.has(tag + 's') || themes.has(tag + 'es')),
  )
  const anchors = explicit.length ? explicit : topical
  const phrases = words.split(/[,;\n]/u).map(normalize).filter(word => word.includes(' ')).slice(0, 12)
  const cues = unique([...phrases, ...anchors]).filter(word => !lexicalConnectors.has(word))
  const useVocabulary = vocabularyLanguage !== 'en' || method === 'roots'
  const forms = useVocabulary ? lexical?.vocabulary(cues, vocabularyLanguage, vocabularyScript)
    .filter(match => vocabularyLanguage !== 'en' || !!match.form?.origin) ?? [] : []
  const metaphor = method === 'wordplay' && vocabularyLanguage === 'en' ? lexical?.metaphors(anchors, topical) ?? [] : []
  const specialized = [...metaphor, ...(vocabularyLanguage === 'en' ? [] : forms)]
  const specializedWords = new Set(specialized.map(match => match.word))
  const local: WordplaySource[] = relevant(associations).filter(item => !specializedWords.has(item.text))
  const relations = lexical?.related(anchors, 40, topical) ?? []
  const matches = [...relations.filter(match => !specializedWords.has(match.word)), ...specialized]
  const known = new Set(local.map(item => item.text))
  const expanded = matches.filter(match => !known.has(match.word)).map(evidence => ({
    text: evidence.word, meaning: evidence.gloss, tags: [evidence.via], evidence,
  }))
  const selectedVocabulary = vocabularyLanguage !== 'en' && (lexical?.hasVocabulary(vocabularyLanguage) ?? false)
  return { explicit, topical, roots: relevant(roots), forms, selectedVocabulary, associations: [...local, ...expanded], matches }
}

function preserveSourceWord(first: string, second: string, random: Random) {
  const a = graphemes(first)
  const b = graphemes(second)
  if (a.length < 3 || b.length < 3) return portmanteau(first, second, random)
  const exactOverlap = Math.min(5, a.length - 1, b.length - 1)
  for (let size = exactOverlap; size > 1; size--) {
    if (a.slice(-size).join('') === b.slice(0, size).join('')) return first + b.slice(size).join('')
  }
  const keepFirst = a.length <= 5 || (b.length > 5 && random() < .5)
  return keepFirst
    ? first + b.slice(-Math.max(3, Math.ceil(.6 * b.length))).join('')
    : a.slice(0, Math.max(3, Math.ceil(.6 * a.length))).join('') + second
}

export function portmanteau(first: string, second: string, random: Random) {
  const a = graphemes(first)
  const b = graphemes(second)
  if (a.length < 2 || b.length < 2 || first === second) return undefined
  if (a.length >= 4 && b.length >= a.length + 2 && a[0] === b[0] && a[1] === b[1]
    && editDistance(a, b.slice(0, a.length)) === 1) return first + b.slice(a.length).join('')
  for (let length = Math.min(a.length - 1, b.length - 1, 5); length >= 1; length--) {
    if (a.slice(-length).join('') === b.slice(0, length).join('')) return [...a, ...b.slice(length)].join('')
  }
  // A shared sound allows both sides to retain recognizable material without doubling it.
  const anchors: { left: number; right: number; length: number }[] = []
  for (let left = Math.min(7, a.length - 1); left >= 1; left--) {
    for (let right = 0; right < Math.min(5, b.length - 1); right++) {
      let length = 0
      while (a[left + length] && b[right + length] && a[left + length] === b[right + length]) length++
      if (length > 0 && left + length < a.length && right + length < b.length) anchors.push({ left, right, length })
    }
  }
  anchors.sort((x, y) => y.length - x.length || y.left - x.left || x.right - y.right)
  const anchor = anchors[0]
  if (anchor && (anchor.length >= 2 || random() < 0.5)) return [...a.slice(0, anchor.left), ...b.slice(anchor.right)].join('')
  const prefix = a.slice(0, Math.max(2, Math.round(a.length * (0.48 + random() * 0.28)))).join('')
  const suffix = b.slice(Math.min(b.length - 2, Math.round(b.length * (0.2 + random() * 0.36)))).join('')
  return prefix + suffix
}

export function syllableParts(word: string) {
  const normalized = word.normalize('NFD').replace(/\p{M}/gu, '')
  if (!/^[a-z]+$/.test(normalized)) return []
  return normalized.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy](?=[^aeiouy]|$))?/g) ?? []
}

export function corpusFragmentWords(words: readonly string[]) {
  return words.filter(word => /^[a-z]{3,16}$/.test(word))
}

export function usableSyllableParts(words: readonly string[]) {
  return unique(words.flatMap(syllableParts)).filter(part => part.length >= 2 && part.length <= 5)
}

const phonetics = {
  'Clever & playful': { onset: 'b bl c ch f fl l m n p pl r s sh t v z', nucleus: 'a e i o u ai ee oo', coda: 'n m s t x l r' },
  'Clean & direct': { onset: 'b c d f g k l m n p r s t v', nucleus: 'a e i o u', coda: 'n m t k s l' },
  'Elegant & warm': { onset: 'b d f l m n r s v', nucleus: 'a e i o ae io au ou', coda: 'l n m r' },
  'Bold & unusual': { onset: 'br cr dr k kr pr st tr v x z', nucleus: 'a i o u ae oi', coda: 'r k x n st' },
} satisfies Record<Tone, { onset: string; nucleus: string; coda: string }>

export function phoneticName(tone: Tone, random: Random, syllables = 0) {
  const { onset, nucleus, coda } = phonetics[tone]
  const count = syllables || (random() < 0.68 ? 2 : 3)
  return Array.from({ length: count }, (_, i) => {
    const opening = i === 0 && random() < 0.15 ? '' : pick(onset.split(' '), random)
    const ending = random() < (i === count - 1 ? 0.72 : 0.2) ? pick(coda.split(' '), random) : ''
    return opening + pick(nucleus.split(' '), random)! + ending
  }).join('')
}

export function createEngines(vocabulary: ReturnType<typeof inspiration>, corpus: readonly string[], tone: Tone, syllables: number) {
  const topicWords = unique([...vocabulary.explicit, ...vocabulary.topical])
  const lexicon = unique([...topicWords, ...vocabulary.associations.map(item => item.text)])
  const neutral = corpusFragmentWords(corpus)
  const syllableBank = usableSyllableParts([...lexicon, ...neutral])
  const explicitBlend = unique([...vocabulary.explicit, ...vocabulary.associations.map(item => item.text)]).filter(word => !word.includes(' '))
  const blendWords = explicitBlend.length > 1 ? explicitBlend : lexicon.length > 1 ? lexicon : unique([...lexicon, ...neutral])
  const blendEvidence = new Map(vocabulary.matches.map(item => [item.word, item]))
  const relationsByTerm = new Map<string, string[]>()
  for (const item of vocabulary.matches) {
    if (item.weight < .64 || item.word.includes(' ')) continue
    const words = relationsByTerm.get(item.via) ?? []
    words.push(item.word)
    relationsByTerm.set(item.via, words)
  }
  const rootPool = vocabulary.roots.length ? vocabulary.roots : roots
  const wordplayPool = vocabulary.associations
  const metaphorPool = wordplayPool.filter(item => item.evidence?.relation === 'metaphor')
  const topic = (random: Random) => pick(vocabulary.explicit, random) ?? pick(topicWords, random)
  return {
    topicWords,
    blend(random: Random): Candidate | undefined {
      const first = topic(random) ?? pick(blendWords, random)
      if (!first) return undefined
      const contextual = unique([...vocabulary.explicit, ...(relationsByTerm.get(first) ?? [])]).filter(word => word !== first)
      const pool = vocabulary.matches.length && contextual.length && random() < .8 ? contextual : blendWords.filter(word => word !== first)
      const second = pick(pool, random)
      if (!second) return undefined
      const name = vocabulary.matches.length && random() < .65
        ? preserveSourceWord(first, second, random) : portmanteau(first, second, random)
      const evidence = blendEvidence.get(second)
      return name && name !== first && name !== second ? {
        name, method: 'blend', explanation: `${first} + ${second}`, sources: [first, second],
        ...(evidence ? { evidence } : {}),
      } : undefined
    },
    phonetic(random: Random): Candidate {
      return { name: phoneticName(tone, random, syllables), method: 'phonetic', explanation: 'Built from sound patterns', sources: [] }
    },
    syllable(random: Random): Candidate | undefined {
      if (!syllableBank.length) return undefined
      const parts = Array.from({ length: syllables || (random() < 0.65 ? 2 : 3) }, () => pick(syllableBank, random)!)
      return { name: parts.join(''), method: 'syllable', explanation: parts.join(' · '), sources: parts }
    },
    roots(random: Random): Candidate | undefined {
      const sourced = vocabulary.forms.length ? pick(vocabulary.forms, random) : undefined
      if (sourced?.form) {
        const origin = sourced.form.origin
        const donor = origin && sourced.form.language === 'en' && normalize(origin.form) !== sourced.word && random() < .35
        if (donor) return {
          name: normalize(origin.form), method: 'roots',
          explanation: `Recorded ${origin.language} source of “${sourced.word}”`,
          sources: [sourced.via, sourced.word, origin.form], evidence: sourced,
        }
        const other = random() < .58 ? undefined : pick(vocabulary.forms.filter(item => item.via !== sourced.via), random)
        const join = sourced.word === sourced.form.native && other?.word === other?.form?.native ? '' : ' '
        return other ? {
          name: sourced.word + join + other.word, method: 'roots',
          explanation: `“${sourced.word}” (${sourced.gloss}) + “${other.word}” (${other.gloss})`,
          sources: [sourced.via, sourced.word, other.via, other.word], evidence: sourced,
          contributingEvidence: [other],
        } : {
          name: sourced.word, method: 'roots', explanation: `“${sourced.word}” is listed for “${sourced.gloss}”`,
          sources: [sourced.via, sourced.word], evidence: sourced,
        }
      }
      if (vocabulary.selectedVocabulary) return undefined
      const first = pick(rootPool, random)
      if (!first) return undefined
      const second = pick(roots.filter(item => item !== first), random)
      const term = random() < 0.36 ? topic(random) : undefined
      const tail = term ?? second?.text
      if (!tail || tail === first.text) return undefined
      return { name: first.text + tail, method: 'roots', explanation: `${first.meaning} + ${term ?? second?.meaning}`, sources: [first.text, tail] }
    },
    wordplay(random: Random): Candidate | undefined {
      const match = pick(metaphorPool.length && random() < .32 ? metaphorPool : wordplayPool, random)
      if (!match) return undefined
      const term = match.evidence?.via ?? topic(random)
      const plain = random() < 0.63 || !term || match.text === term || !!match.evidence?.form || match.evidence?.relation === 'metaphor'
      const name = plain ? match.text : portmanteau(term, match.text, random)
      return name ? {
        name, method: 'wordplay', explanation: `${match.text} — ${match.meaning}`, sources: [match.text, ...(term ? [term] : [])],
        ...(match.evidence ? { evidence: match.evidence } : {}),
      } : undefined
    },
  }
}

export function mutateName(name: string, random: Random, tone: Tone): Candidate[] {
  const letters = graphemes(name)
  const candidates = new Map<string, Candidate>()
  for (let i = 0; i < 16 && candidates.size < 6; i++) {
    const sound = phoneticName(tone, random, 1)
    const replacement = pick(['a', 'e', 'i', 'o', 'u', 'y'], random)!
    const index = Math.floor(random() * Math.max(1, letters.length - 1))
    const changes = [...letters]
    changes[index] = replacement
    const variation = i % 3 === 0 ? letters.slice(0, -1).join('') + sound
      : i % 3 === 1 ? changes.join('') : sound + letters.slice(1).join('')
    if (variation && variation !== name) candidates.set(variation, {
      name: variation, method: 'mutation', explanation: `Variation of ${name}`, sources: [name],
    })
  }
  return [...candidates.values()]
}
