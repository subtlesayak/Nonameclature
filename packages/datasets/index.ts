import { graphemes, normalize, unique } from '../core/text.ts'
import { maxNameParts } from '../core/markov.ts'
import type { Dataset, Mode, WeightedDataset } from '../core/types.ts'
import { themedPresets } from './presets.ts'
export { presetCategories, themedPresets, type PresetCategory } from './presets.ts'

const authored = (id: string, name: string, language: string, source: string, values: string): Dataset => ({
  id, name, language, source,
  license: 'CC0-1.0', words: unique(values.trim().split(/\s+/u)),
})

export const studioDatasets: Dataset[] = [
  authored('studio', 'English', 'en', 'Nonameclature selection of everyday English words', `
    amber atlas austere beacon bloom breeze bridge bright brisk cadence cameo canvas cascade cedar charm chrysalis circle clarity
    coda comet concord contour copper corona creek dawn drift echo ember essence fable facet fern field filament finch flare
    flora flourish flux focal focus forge frame fresco frost gleam glide glow grain grove harbor haven haze horizon hue
    iris isle ivory jade juniper kindle kinship lagoon larch lark lattice leaf lens lilac linen lumen lunar lyric maple
    marble meadow mellow meridian mist mosaic moss nova nuance oasis ochre opal optics orbit ornament palette petal pine
    pivot prism pulse quartz quill radiant raven relay ripple rivulet rove sail seed shade shimmer signal slate solar
    sonnet sound spectrum sprig stem still stream stride studio summit sycamore sync tapestry teal tempo terra tide tint
    together trail umber union vale velvet verge verse vista weave whisper willow wisp wonder wren zephyr
  `),
  authored('classical', 'Latin & Greek', 'la, grc', 'Nonameclature selection of Latin and romanized Greek vocabulary', `
    aer anima aqua ara astrum aurea aurora axis caelum calor caput celer centrum chronos cito civis collis cor cordis corpus
    crux cutis domus dorsum duo echo equus exigo felix ferrum fibra flamma flos folium forma fortis forum frons habito
    helio herba hodie ignis imago initium insula iunctus lacus laetus lapis laurus liber lingua locus lucis lumen luna mare
    mater medius melior metus minor mirus montis motus multus natura navis nebula nexus nomen novus nubes oculus omne onoma
    opus orbis ordo ortus osse pax pectus peritus phos pictura pluma planus plenus polus porta prior pulvis radius
    radix regula rivus rosa scala silva sol stella tempus terra textus thalassa toga unda unus urbs usus velox verbum via vita vox
  `),
  authored('malayalam', 'Malayalam', 'ml', 'Nonameclature selection of everyday Malayalam words', `
    ആകാശം അക്ഷരം അടയാളം അനൽ അമ്പിളി അരുവി ഇല ഇളം ഈണം ഉണർവ് ഊർജം എരിവ് ഏലം ഓളം കതിർ കനൽ കടൽ കാട് കാറ്റ് കാഴ്ച കിളി കിനാവ് കുയിൽ കുളം
    കൊമ്പ് ചായ ചിറക് ചെമ്പ് ചേല ചോല തണൽ താളം തിങ്കൾ തീരം തുമ്പി തേൻ നക്ഷത്രം നദി നിറം നിലാവ് നീലം നെല്ല് പകൽ പക്ഷി പാത പാട്ട് പുഴ പൂവ്
    പെരുമഴ പൊൻമണി മഞ്ഞ് മരം മഴ മുകിൽ മുള മേഘം മൊഴി യാമം രാഗം വനം വയൽ വാനം വിളക്ക് വെളിച്ചം വേനൽ ശലഭം സന്ധ്യ സ്വരം
  `),
  authored('technology', 'Technology', 'en', 'Nonameclature selection of common computing and engineering terms', `
    agent anchor array async atom binary bit block boot buffer byte cache cipher circuit cloud cluster codec compile compute
    console core data debug delta disk domain driver echo edge encode engine epoch fiber firmware flux frame gateway graph
    grid hash heap index input kernel lattice layer link logic loop matrix memory mesh micro module network node octet optical
    packet parse patch peer pixel pointer port process pulse query queue radix raster render repo route runtime scalar schema
    script sector shard signal socket source stack static stream string sync syntax system tensor thread token trace tuple vector vertex
  `),
  authored('fantasy', 'Fictional sounds', 'und', 'Fictional naming examples curated for Nonameclature', `
    aelora aevrin ailoren alarien althera amevor arandel ardelin arvessa athrel avalune avendra balorin belvara branneth cairiel
    calador camoril celvaren cerith coravel darianth delorin dovaryn elarion elaveth elmorin elunara envaris erolyn ethaven
    faelira faereth fenorin firalyn gaelvar galorin galthen halverin ilavora iralei isariel ithoren kaelven kaloria karovin
    kelmora lariven leoneth levorin limarel loravyn lumareth lyravin maeloria maralen melveth merovin myralen naeloren naravin
    nevalis noravel novareth orelian orvessa ralorin raveth saelora seravin silvaren talorien thalorin tharevyn ularen valemor
    varalin velmora veralion voralen wyrenna xeloria yalorin zarelith
  `),
]

export const datasets = [...studioDatasets, ...themedPresets.map(({ dataset }) => dataset)]

export const modeWeights: Record<Mode, Record<string, number>> = {
  Brand: { studio: 55, classical: 30, malayalam: 0, technology: 5, fantasy: 10 },
  Project: { studio: 50, classical: 25, malayalam: 0, technology: 20, fantasy: 5 },
  Username: { studio: 60, classical: 10, malayalam: 0, technology: 15, fantasy: 15 },
  Fantasy: { studio: 15, classical: 20, malayalam: 0, technology: 0, fantasy: 65 },
}

export function importCorpus(contents: string, filename: string): Dataset {
  if (contents.length > 750_000) throw new Error('Choose a text file smaller than 750 KB.')
  const candidates = contents.split(/[,;\s]+/u)
  const words = unique(candidates.map(value => normalize(value.replace(/^"|"$/g, ''))))
    .filter(value => {
      if (value.length > 256 || graphemes(value).length > 48) return false
      const parts = value.split('_')
      return parts.length <= maxNameParts && parts.every(part => /^[\p{L}\p{M}\p{N}'’-]+$/u.test(part) && /[\p{L}\p{N}]/u.test(part))
    })
    .slice(0, 2_500)
  if (words.length < 2) throw new Error('Add at least two distinct words, separated by commas or spaces.')
  return { id: 'custom', name: 'Custom corpus', language: 'und', source: filename, license: 'User-provided', words }
}

export function activeDatasets(weights: Record<string, number>, custom?: Dataset): WeightedDataset[] {
  return [...datasets, ...(custom ? [custom] : [])]
    .map(dataset => ({ dataset, weight: weights[dataset.id] ?? 0 }))
    .filter(({ weight }) => weight > 0)
}
