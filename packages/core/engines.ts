import { editDistance, graphemes, pick, terms, unique } from './text.ts'
import type { Candidate, Random, Tone } from './types.ts'

type Lexeme = { text: string; meaning: string; tags: string[] }
const lexeme = (text: string, meaning: string, tags: string): Lexeme => ({ text, meaning, tags: tags.split(' ') })

const roots: Lexeme[] = [
  lexeme('lumi', 'Latin lumen, light', 'light camera photo lens optics bright glow'),
  lexeme('photo', 'Greek phōs, light', 'light camera image vision photography'),
  lexeme('focal', 'Latin focus, hearth', 'focus camera lens vision'),
  lexeme('chrono', 'Greek khronos, time', 'time schedule clock history'),
  lexeme('syn', 'Greek syn, together', 'synchronize sync pair team share connection together'),
  lexeme('nex', 'Latin nexus, a bond', 'together community bond connection connect network link'),
  lexeme('opsis', 'Greek opsis, sight', 'camera vision optics image watch'),
  lexeme('terra', 'Latin terra, earth', 'earth land garden nature outdoors travel'),
  lexeme('aqua', 'Latin aqua, water', 'water ocean river sea'),
  lexeme('aero', 'Greek aēr, air', 'air sky flight wind travel'),
  lexeme('son', 'Latin sonus, sound', 'audio sound music voice song'),
  lexeme('vox', 'Latin vox, voice', 'voice podcast speech conversation audio'),
  lexeme('nav', 'Latin navis, ship', 'sail navigation boat travel map route'),
  lexeme('via', 'Latin via, way', 'way travel road route journey navigation'),
  lexeme('kin', 'Greek kinein, to move', 'motion movement dance exercise energy'),
  lexeme('polis', 'Greek polis, city', 'city civic local culture town community'),
  lexeme('memo', 'Latin memoria, memory', 'memory note record journal remember'),
  lexeme('graph', 'Greek graphein, to write', 'write draw design chart data record'),
  lexeme('nova', 'Latin novus, new', 'new star space innovation future'),
  lexeme('folio', 'Latin folium, leaf', 'leaf document portfolio design book page'),
  lexeme('svara', 'Sanskrit svara, tone or note', 'music voice tone sound language india'),
  lexeme('jyoti', 'Sanskrit jyotis, light', 'light bright lamp dawn stars india'),
  lexeme('vana', 'Sanskrit vana, forest', 'forest nature trees garden wilderness india'),
  lexeme('mitra', 'Sanskrit mitra, friend', 'friend community together trust relationship india'),
]
const associations: Lexeme[] = [
  lexeme('clique', 'a social circle and a play on a camera click', 'camera photo friends group community'),
  lexeme('exposure', 'light reaching a camera and gaining attention', 'camera photo light attention publicity'),
  lexeme('focus', 'optical sharpness and deliberate attention', 'camera lens optics productivity clarity'),
  lexeme('aperture', 'a lens opening that controls how much light gets through', 'camera lens photo optics'),
  lexeme('camaraderie', 'the trust and friendship found in a group', 'camera friends together link sharing team group community'),
  lexeme('parallax', 'a shift in appearance when the viewer changes position', 'camera optics astronomy perspective design'),
  lexeme('osmosis', 'a gradual transfer through a boundary', 'osmo membrane diffusion transfer science'),
  lexeme('relay', 'passing a signal or handing off to a teammate', 'network signal team handoff connect radio transfer'),
  lexeme('bridge', 'a physical crossing and a link between systems', 'connect connection app bridge sync network community'),
  lexeme('weave', 'joining threads into a whole', 'team connection together network texture crafting'),
  lexeme('kinship', 'the feeling of belonging and connection', 'friend community social together team relationship'),
  lexeme('waypoint', 'a point of reference along a journey', 'travel map route outdoor navigation hiking'),
  lexeme('compass', 'a navigation tool and a guide for decisions', 'travel map guidance navigation decisions'),
  lexeme('pulse', 'a heartbeat, a beat in music, or a recurring signal', 'health fitness music audio signal'),
  lexeme('groove', 'a record track, a rhythm, and a productive routine', 'music audio habits flow productivity'),
  lexeme('ledger', 'a record of accounts or a place to keep track', 'money finance expense budget record'),
  lexeme('nest', 'shelter and a place where things grow', 'home safety birds garden family growth'),
  lexeme('canopy', 'a layer of leaves or an overhead shelter', 'nature forest garden plants home cover'),
  lexeme('margin', 'space around a page and room to work', 'write book journal productivity notes design'),
]
const stop = new Set('about across after also another because being build could create does every from have idea into make naming names need only other really something than that their them these they thing this through tool used want were what when where which while will with would your app project open source'.split(' '))

export function inspiration(brief: string, words: string) {
  const explicit = unique(terms(words)).filter(word => graphemes(word).length > 1).slice(0, 24)
  const topical = unique(terms(brief)).filter(word => graphemes(word).length > 2 && !stop.has(word)).slice(0, 24)
  const themes = new Set([...explicit, ...topical])
  const relevant = (lexemes: Lexeme[]) => lexemes.filter(item =>
    item.tags.some(tag => themes.has(tag) || themes.has(tag + 's') || themes.has(tag + 'es')),
  )
  return { explicit, topical, roots: relevant(roots), associations: relevant(associations) }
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

export function createEngines(brief: string, words: string, corpus: readonly string[], tone: Tone, syllables: number) {
  const vocabulary = inspiration(brief, words)
  const topicWords = unique([...vocabulary.explicit, ...vocabulary.topical])
  const lexicon = unique([...topicWords, ...vocabulary.associations.map(item => item.text)])
  const neutral = corpus.filter(word => /^[a-z]{3,16}$/.test(word))
  const syllableBank = unique([...lexicon, ...neutral].flatMap(syllableParts)).filter(part => part.length >= 2 && part.length <= 5)
  const explicitBlend = unique([...vocabulary.explicit, ...vocabulary.associations.map(item => item.text)])
  const blendWords = explicitBlend.length > 1 ? explicitBlend : lexicon.length > 1 ? lexicon : unique([...lexicon, ...neutral])
  const rootPool = vocabulary.roots.length ? vocabulary.roots : roots
  const wordplayPool = vocabulary.associations
  const topic = (random: Random) => pick(vocabulary.explicit, random) ?? pick(topicWords, random)
  return {
    topicWords,
    blend(random: Random): Candidate | undefined {
      const first = topic(random) ?? pick(blendWords, random)
      const second = pick(blendWords.filter(word => word !== first), random)
      if (!first || !second) return undefined
      const name = portmanteau(first, second, random)
      return name && name !== first && name !== second ? { name, method: 'blend', explanation: `${first} + ${second}`, sources: [first, second] } : undefined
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
      const first = pick(rootPool, random)
      if (!first) return undefined
      const second = pick(roots.filter(item => item !== first), random)
      const term = random() < 0.36 ? topic(random) : undefined
      const tail = term ?? second?.text
      if (!tail || tail === first.text) return undefined
      return { name: first.text + tail, method: 'roots', explanation: `${first.meaning} + ${term ?? second?.meaning}`, sources: [first.text, tail] }
    },
    wordplay(random: Random): Candidate | undefined {
      const match = pick(wordplayPool, random)
      if (!match) return undefined
      const term = topic(random)
      const plain = random() < 0.63 || !term || match.text === term
      const name = plain ? match.text : portmanteau(term, match.text, random)
      return name ? { name, method: 'wordplay', explanation: `${match.text} — ${match.meaning}`, sources: [match.text, ...(term ? [term] : [])] } : undefined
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
