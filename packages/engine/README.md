# Nonameclature Engine

Seeded name generation for JavaScript and TypeScript. The engine runs locally and takes training data, dictionary indexes, and model data from the caller.

## Install from a packed checkout

Use Node.js 22.12 or later. From a Nonameclature checkout, pack the engine with its JavaScript files, type declarations, examples, and licenses.

```sh
npm ci
npm run pack:engine
```

Install the resulting `subtlesayak-nonameclature-engine-0.3.0.tgz` into your project.

```sh
npm install /path/to/subtlesayak-nonameclature-engine-0.3.0.tgz
```

## Generate a batch

```ts
import { generate, sanitizeSettings } from '@subtlesayak/nonameclature-engine'
import { activeDatasets, modeWeights } from '@subtlesayak/nonameclature-engine/datasets'

const settings = sanitizeSettings({
  brief: 'An open-source app that connects cameras across manufacturers',
  words: 'lens, sync, camera',
  method: 'markov',
  mode: 'Project',
  seed: 'camera-11',
  count: 8,
})

const results = generate(settings, activeDatasets(modeWeights.Project))
console.log(results.map(({ name, score }) => ({ name, score })))
```

### Train on your own words

```ts
import { generate, sanitizeSettings } from '@subtlesayak/nonameclature-engine'
import { importCorpus } from '@subtlesayak/nonameclature-engine/datasets'

const dataset = importCorpus('lumen\niris\nvista\nprism\noptic\nverge', 'optics.txt')
const settings = sanitizeSettings({ method: 'markov', seed: 'optics-1', count: 6 })
const results = generate(settings, [{ dataset, weight: 100 }])
```

For family names, pass `{ familyNames: 'Marta, Elena' }` as the fourth argument to `generate` with `method: 'family'`. For Name DNA, pass `{ nameDna: { examples: 'Milo, Nico, Luca' } }` with `method: 'dna'`. The package includes runnable [preset](examples/generate.mjs) and [custom corpus](examples/custom-corpus.mjs) examples.

## API

### Generation

| API | Behavior |
| --- | --- |
| `sanitizeSettings(input)` | Fills defaults and clamps supported settings. Use it with partial settings or input loaded from JSON. |
| `generate(settings, corpora, shouldCancel?, options?)` | Returns ranked results for the selected method. Corpora are an ordered array of `{ dataset, weight }` entries. `GenerateOptions` accepts a lexical index, semantic scorer, Markov cache, family names, Name DNA input, or an `onProgress` callback. |
| `generateWordplay(settings, corpora, technique, options?)` | Runs a selected Wordplay Lab technique or `'all'`. |
| `variants(name, settings, corpora, lexical?)` | Generates and ranks variations of a name using the supplied settings. |
| `scoreExternal(names, settings, corpora, lexical?, semantic?)` | Applies the same filters and ranking to suggestions supplied by your code. |
| `nameConstraints(settings, lexical?)` | Builds a predicate for the supplied filters. An invalid regular expression throws an error. |
| `trainMarkov(corpora, settings, guidance?)` | Builds a lower-level sampler that takes a random function, a maximum length, and an optional array of prefix graphemes. Use `seededRandom(seed)` for repeatable draws. |
| `findMeanings(name, lexical?)` | Finds recorded spellings and meanings in the starter glossary and supplied lexical index. Entries carry language, source, and exact or related spelling evidence. |
| `analyzeNameDna(input)` | Summarizes the naming profile that the Name DNA method can use. |

`Result` includes the display name, generation method, source words, and heuristic scores. Optional fields contain dictionary evidence, readings, and other signals when the method supplies them. A run may return fewer results than requested when the filters leave too few candidates. Cancellation is cooperative and returns the results found so far. Set a time limit in your calling code, such as a worker timeout, when you need to interrupt synchronous work.

### Datasets and lexical tools

- **`/datasets`** exports `datasets`, `studioDatasets`, `themedPresets`, `modeWeights`, and `activeDatasets`. For text and CSV input, use `importCorpus`, `parseCorpusCsv`, and `importCorpusColumn`. Each bundled dataset includes its source and license. For multipart Markov training, use underscores between name parts.
- **`/lexical`** exports `LexicalIndex`, `readPack`, `readEmbeddings`, `createSemanticScorer`, and catalog metadata. Pass decompressed dictionary JSON to `readPack(text, manifest)`, then supply the resulting packs to `new LexicalIndex(packs)`. For the optional semantic model, pass decompressed bytes to `readEmbeddings(bytes, manifest)` and build a scorer with `createSemanticScorer(model, settings)`. The package includes the starter glossary and dataset presets. The optional pack payloads are distributed separately through Nonameclature. [Pack formats, sources, and licenses](https://github.com/subtlesayak/Nonameclature/blob/main/docs/lexical-packs.md)
- **`checkMeaningsByLanguage(name, lexical?)`** groups exact, related, and accent-insensitive Latin matches in the supplied dictionaries. **`transliterateIndic(spelling)`** provides an orthographic Latin guide for supported Devanagari and Malayalam spellings. For the multilingual model, call `createSemanticScorer(model, settings, { multilingual: true })`.

## Compatibility

- The package ships ESM JavaScript and TypeScript declarations, with zero runtime dependencies. Use ESM imports in Node.js 22.12 or later or load the modules with a modern browser bundler. Use TypeScript 5.9 or later when compiling against the declarations. The runtime needs Unicode property escapes, `Intl.Segmenter`, `Array.prototype.findLastIndex`, and `TextDecoder`. CommonJS programs can load the engine with dynamic `import()`.
- The package root, `/datasets`, and `/lexical` are the public import paths. Patch releases preserve documented signatures. During the 0.x beta, minor versions can revise the API with migration notes. From v1.0, breaking changes require a major version.
- For repeatable output, pin the exact engine package version, ordered corpora and weights, pack and model versions, and runtime Unicode segmentation. Supply the same seed, settings, and callbacks. Engine and ranking fixes can change results across versions.
- Use `npm run test:engine-package` from the checkout to build and test the packed artifact. The check installs it in a fresh project, compiles a TypeScript consumer, and runs the shipped examples.

The archive includes the project license in `LICENSE` and the full redistribution notices in `licenses/`. [Data and code notices](THIRD_PARTY_NOTICES.md)
