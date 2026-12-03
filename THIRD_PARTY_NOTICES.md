# Third-party notices

| Component | License and source |
| --- | --- |
| Markov model algorithmic foundation | Sam Twidale's [markov-namegen-lib](https://github.com/Tw1ddle/markov-namegen-lib/tree/e6c80568ade600402769f4e060d95aa777dadc51), MIT. [Full license](docs/MARKOV-LICENSE.txt). |
| Geist | [Vercel Geist](https://github.com/vercel/geist-font), SIL Open Font License 1.1. Distributed by Fontsource. [Full license](docs/GEIST-LICENSE.txt). |
| Instrument Serif | [Instrument Serif](https://github.com/Instrument/instrument-serif), SIL Open Font License 1.1. Distributed by Fontsource. [Full license](docs/INSTRUMENT-SERIF-LICENSE.txt). |
| React, React DOM, Zustand, Tailwind CSS | MIT. The npm lockfile lists the package versions. |
| Lucide icons | [ISC](https://github.com/lucide-icons/lucide/blob/main/LICENSE), with MIT notices for inherited Feather icons. |

The original MarkovNameGenerator demo uses [CC BY-NC 4.0](https://github.com/Tw1ddle/MarkovNameGenerator/blob/c62d781b7d294c3110faf71c8c7f54691fdce236/LICENSE). Its website code, assets, and training data are outside this distribution.

The independently curated corpus entries and descriptive lexicons are provided under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Every built-in corpus carries an ID, language, source, and license. An imported corpus remains user-provided and has no inferred license.

## Name data presets

- Themed English words and folklore names derive from [Open English WordNet Plus 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition). The presets reorganize a subset of noun headwords by concept and normalize spelling for training. Credit goes to the Open English WordNet team and Princeton WordNet. [CC BY 4.0 attribution](apps/web/public/lexical-packs/oewn/2025.1/LICENSE.md) · [Princeton WordNet terms](apps/web/public/lexical-packs/oewn/2025.1/WNDB_License.txt)
- Place names are selected from [Natural Earth’s 1:10m populated places layer](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/). [Public domain terms](https://www.naturalearthdata.com/about/terms-of-use/)
- Given-name samples retain spellings from the [Faker 40.63.0 locale fixtures](https://github.com/joke2k/faker/tree/v40.63.0/faker/providers/person). The American fixture cites the [U.S. Social Security Administration’s national records](https://www.ssa.gov/oact/babynames/decades/names1960s.html). [Faker MIT license](docs/FAKER-LICENSE.txt)
- The Indian given-name preset uses Latin-script labels for Wikidata given-name entities with recorded language associations. [Archived Wikidata extract](tools/preset-sources/indian-given-names.tsv) · [CC0 1.0 structured-data license](https://www.wikidata.org/wiki/Wikidata:Licensing)
- Language samples are selected from World Loanword Vocabulary using the same data release and attribution as the optional pack. [World Loanword Database release](https://doi.org/10.5281/zenodo.21415389) · [Vocabulary contributor credits](apps/web/public/lexical-packs/wold/4.2.1/ATTRIBUTION.txt)

The [preset build guide](docs/name-data-presets.md) describes the pinned inputs and how to regenerate the bundled training rows.

## Optional lexical packs

- **Open English WordNet 2025.1** derives from the Global Wordnet Association’s [Open English WordNet 2025 release](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition). The pack retains selected headwords, senses, and links. [Open English WordNet attribution and CC BY 4.0 terms](https://github.com/globalwordnet/english-wordnet/blob/2025-edition/LICENSE.md) and the [Princeton WordNet license](https://github.com/globalwordnet/english-wordnet/blob/2025-edition/WNDB_License.txt) accompany it.
- **CMU Pronouncing Dictionary 7479086.1** derives from the [pinned Carnegie Mellon University dictionary](https://github.com/cmusphinx/cmudict/tree/74790861f652b15e4ac49015a90074ad62a27690). The pack removes variant number suffixes, normalizes its keys, and retains distinct readings. The [CMUdict redistribution notice and disclaimer](https://github.com/cmusphinx/cmudict/blob/74790861f652b15e4ac49015a90074ad62a27690/LICENSE) accompany it.
- **World Loanword Vocabulary 4.2.1** adapts Haspelmath and Tadmor’s *World Loanword Database* (2009) from the [Lexibank CLDF release v4.2](https://doi.org/10.5281/zenodo.21415389). The pack selects seven languages, trims the form and origin fields, and simplifies the Mandarin display spelling. The [release’s CC BY 4.0 terms](https://github.com/lexibank/wold/blob/v4.2/LICENSE) and the [vocabulary contributor credits](apps/web/public/lexical-packs/wold/4.2.1/ATTRIBUTION.txt) accompany it.
- **Hindi and Malayalam Dictionary 2026.10.1** adapts entries by English Wiktionary contributors. The distribution uses Tatu Ylönen’s Wiktextract and Kaikki’s language exports for the October 1, 2026 dump. Each retained entry links to the original record. [Attribution and changes](apps/web/public/lexical-packs/indic-wiktionary/2026.10.1/ATTRIBUTION.txt) · [CC BY-SA 4.0 license](apps/web/public/lexical-packs/indic-wiktionary/2026.10.1/CC-BY-SA-4.0.txt)
- **Naming Metaphors 1.0.0** is a Nonameclature-authored vocabulary distributed under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- **English Semantic Model bf8b056.1** uses selected, quantized word vectors from [Minish Lab Potion Base 8M](https://huggingface.co/minishlab/potion-base-8M/tree/bf8b056651a2c21b8d2565580b8569da283cab23), an MIT model distilled from [BAAI BGE base English v1.5](https://huggingface.co/BAAI/bge-base-en-v1.5). [Minish Lab MIT notice](apps/web/public/lexical-packs/potion-english/bf8b056.1/potion-model2vec-LICENSE.txt) · [FlagEmbedding MIT notice](apps/web/public/lexical-packs/potion-english/bf8b056.1/potion-FlagEmbedding-LICENSE.txt)
- **Multilingual Semantic Model 73908c3.1** derives quantized word vectors from Minish Lab’s MIT-licensed Potion Multilingual 128M, distilled from BAAI BGE-M3. The vocabulary selection also draws on the Indic dictionary under CC BY-SA 4.0. [Pinned model](https://huggingface.co/minishlab/potion-multilingual-128M/tree/73908c3438cf03b6a01bcb9611d62b23d0726f08) · [Model notices and dictionary attribution](apps/web/public/lexical-packs/potion-multilingual/73908c3.1)

The Devanagari and Malayalam script guide adapts letter correspondences from Unicode ICU 78. [Unicode license](docs/UNICODE-LICENSE.txt)

The [pack builder and provenance guide](docs/lexical-packs.md) explains how to reproduce the files and verify their source hashes.

The [Meaning Discovery starter glossary](packages/lexical/meaning-starter.ts) contains independently written short glosses and individual lexical facts. The source fields cite the printed works consulted for the Hindi, Malayalam, and Sanskrit spellings. No upstream dictionary files are bundled for these starter records.
