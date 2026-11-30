import type { RecordedMeaning } from './types.ts'

type StarterMeaning = Omit<RecordedMeaning, 'match'> & { cues: readonly string[]; family?: string }
const glosses = 'Nonameclature starter glossary'
const historicalHindi = 'Hindi Śabdasāgar, vol. 10, p. 5078'
const hindiScan = 'https://hi.wikisource.org/wiki/पृष्ठ:हिंदी_शब्दसागर_भाग_10.djvu/२५८'
const historicalMalayalam = 'Adhyātma Rāmāyaṇam, Ayodhyākāṇḍam, p. 125'
const malayalamScan = 'https://artifacts.keraladigitalarchive.org/public/1954-adhyathmaramayanam-ayodhyakandam/1954-adhyathmaramayanam-ayodhyakandam.pdf'

// Independently written glosses. The Indic notes record individual lexical facts and cite the printed evidence.
export const starterMeanings: readonly StarterMeaning[] = [
  { language: 'hi', form: 'sayak', native: 'सायक', reading: 'sāyak', gloss: 'arrow',
    source: historicalHindi, sourceUrl: hindiScan, cues: ['arrow', 'archery', 'aim', 'direction'], family: 'sayaka' },
  { language: 'sa', form: 'sayaka', native: 'सायक', reading: 'sāyaka', gloss: 'arrow; a projectile',
    source: 'Monier-Williams Sanskrit–English Dictionary', sourceUrl: 'https://sanskrit.uohyd.ac.in/SKT/MW/292.html',
    cues: ['arrow', 'archery', 'aim', 'direction'], family: 'sayaka' },
  { language: 'ml', form: 'sayakam', native: 'സായകം', reading: 'sāyakaṃ', gloss: 'arrow, in literary Malayalam',
    source: historicalMalayalam, sourceUrl: malayalamScan, cues: ['arrow', 'archery', 'aim', 'direction'], family: 'sayaka' },
  { language: 'ml', form: 'ampu', native: 'അമ്പ്', reading: 'ampŭ', gloss: 'arrow',
    source: 'Hermann Gundert, A Malayalam and English Dictionary', sourceUrl: 'https://www.columbia.edu/cu/lweb/digital/collections/cul/texts/ldpd_8661431_000/ldpd_8661431_000.pdf',
    cues: ['arrow', 'archery', 'aim'] },
  { language: 'sa', form: 'citra', native: 'चित्र', reading: 'citra', gloss: 'a picture or sketch',
    source: 'Monier-Williams Sanskrit–English Dictionary', sourceUrl: 'https://sanskrit.uohyd.ac.in/SKT/MW/89.html',
    cues: ['picture', 'drawing', 'art', 'image'] },
  ...([
    ['apricity', 'the warmth of sunlight in winter', ['sun', 'light', 'warmth', 'winter']],
    ['beryl', 'a mineral that includes emerald and aquamarine', ['stone', 'mineral', 'green', 'crystal']],
    ['brio', 'lively energy or spirit', ['energy', 'life', 'music', 'vitality']],
    ['cairn', 'a mound of stones marking a place or route', ['trail', 'mark', 'direction', 'travel']],
    ['cerulean', 'a clear sky-blue color', ['blue', 'sky', 'color', 'air']],
    ['dapple', 'a spot or patch of color or light', ['light', 'color', 'forest', 'pattern']],
    ['eddy', 'a small current that turns in a circle', ['water', 'river', 'flow', 'current']],
    ['estuary', 'a coastal place where a river meets the sea', ['ocean', 'river', 'water', 'coast']],
    ['flume', 'a channel carrying water', ['water', 'flow', 'channel', 'river']],
    ['gloaming', 'the fading light around sunset', ['dusk', 'sun', 'night', 'light']],
    ['gossamer', 'a very fine, light thread or fabric', ['thread', 'lightness', 'weave', 'fabric']],
    ['lucent', 'giving off or reflecting light', ['light', 'clarity', 'bright', 'glow']],
    ['murmur', 'a soft, low, continuous sound', ['voice', 'sound', 'music', 'quiet']],
    ['nacre', 'the lustrous lining inside some shells', ['sea', 'shell', 'pearl', 'ocean']],
    ['penumbra', 'the partly shaded region around a shadow', ['light', 'shade', 'shadow', 'eclipse']],
    ['spruce', 'an evergreen tree; also neat or smart in appearance', ['tree', 'forest', 'nature', 'style']],
    ['timbre', 'the quality that distinguishes one sound or voice from another', ['music', 'voice', 'sound', 'tone']],
    ['verdure', 'green vegetation or the freshness of growth', ['green', 'garden', 'forest', 'growth']],
    ['verve', 'energy and enthusiasm in an artistic expression', ['energy', 'art', 'writing', 'music']],
    ['vesper', 'a term associated with evening or evening prayer', ['dusk', 'evening', 'quiet', 'night']],
  ] as const).map(([form, gloss, cues]) => ({ language: 'en', form, gloss, cues, source: glosses })),
]

export const starterMeaningLanguages = new Map([
  ['en', 'English'], ['hi', 'Hindi'], ['ml', 'Malayalam'], ['sa', 'Sanskrit'],
])
