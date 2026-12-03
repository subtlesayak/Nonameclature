# Lexical packs

Open **Corpora → Lexical packs** and download the dictionaries you want to use. The engine uses installed packs on the next generation. The studio keeps the download in IndexedDB and verifies its SHA-256 digest before installing it. Downloads start when requested. The first-generation offline cache includes the app and the license notices.

| Pack | Version | Size | Content |
| --- | --- | ---: | --- |
| Open English WordNet | 2025.1 | 5.3 MB | 120,082 English headwords, their senses, synonyms, and selected relations |
| CMU Pronouncing Dictionary | 7479086.1 | 0.94 MB | 125,923 entries with ARPAbet pronunciations, alternate readings, and stress |
| World Loanword Vocabulary | 4.2.1 | 167 KB | 10,755 vocabulary entries in English, Dutch, Indonesian, Japanese, Mandarin Chinese, Romanian, and Swahili |
| Hindi and Malayalam Dictionary | 2026.10.1 | 1.94 MB | 41,452 definitions with native headwords, English glosses, recorded Latin spellings, and IPA where available |
| Naming Metaphors | 1.0.0 | 3 KB | 48 analogies for themes such as connection, privacy, repair, exploration, and sound |
| English Semantic Model | bf8b056.1 | 5.1 MB | Static 256-dimensional embeddings for 21,719 English word forms |
| Multilingual Semantic Model | 73908c3.1 | 3.97 MB | Static 256-dimensional embeddings for 16,900 selected English, Hindi, and Malayalam word forms |

WordNet supplies vocabulary for portmanteaus and wordplay. Candidate details identify sourced relationships. CMUdict provides dictionary pronunciations and syllable counts for known words, with spelling heuristics for coined words. The lexical API also supports sense, homophone, and rhyme lookups. Locally written starter roots and associations provide suggestions before a pack is installed.

After installing World Loanword Vocabulary, use **Corpora → Vocabulary preferences** to pick a language. Choose **Linguistic roots** in Studio and enter meaning cues such as `light, moon`. Japanese and Mandarin Chinese support Latin or original script forms from their WOLD entries. Lower the minimum length if you want short original-script names. For English etymology, try `garden` and open **Gardin** to see the recorded Anglo-Norman source. The pack retains selected documented borrowings and paired script forms. Mandarin names in Latin omit tone numbers for display. Their source notation is visible in **Vocabulary sources**. Combining two forms creates a new name with both source entries recorded.

**Meaning Discovery** samples documented spellings using the built-in glossary and any installed word packs. With no brief, the seed determines the order. When inspiration is supplied, exact spellings and meanings tied to those terms come first. The result details distinguish exact headwords or recorded romanizations from explicitly documented related forms. A spelling match identifies a dictionary meaning, and naming origin depends on additional evidence. The starter glossary contains original short English glosses and a limited set of Indic lexical facts cited at the [individual record](../packages/lexical/meaning-starter.ts). No external dictionary query runs during generation.

**Compare meanings by language** in Semantic Explorer checks the built-in glossary and installed dictionaries. Results distinguish exact records, documented related forms, and Latin spellings that coincide when accents are ignored. An empty row means the local sources returned no record. The script guide maps common Devanagari and Malayalam spellings into Latin from their written letters, including written vowels. Recorded romanizations and IPA come from the dictionary entries and can differ from the guide. For example, Hindi **जल** has the guide **jala**, the recorded Latin spelling **jal**, and recorded IPA **/d͡ʒəl/**. [Unicode transliteration guidelines](https://cldr.unicode.org/index/cldr-spec/transliteration-guidelines) · [Dictionary record for जल](https://en.wiktionary.org/wiki/%E0%A4%9C%E0%A4%B2#Hindi)

**Reading guide** in name details groups Japanese kana or recorded Japanese romanization into moras. It shows the recorded tone-number syllables for Mandarin spellings in WOLD. For regular recorded Swahili forms, it segments vowel-based syllables and marks typical penultimate stress. These are spelling-based aids, and the pronounceability score stays unassessed for these languages. [Tokyo University of Foreign Studies on Japanese moras](https://www.coelang.tufs.ac.jp/ja/en/pmod/practical/01-10-01.php) · [Swahili Language Handbook, sections 2.1.4 and 2.1.5](https://files.eric.ed.gov/fulltext/ED012888.pdf)

Select **Wordplay** in Studio to explore the Naming Metaphors pack. For example, `repair, reuse` can suggest **Inlay**. The name details identify the analogy and its theme. Wordplay Lab can use an analogy as a source for a blend or compound.

After downloading **English Semantic Model**, enable **Use local semantic ranking**. The generation worker compares the brief and inspiration with supported English words in a candidate, recognizable fragments of its source words, or applicable dictionary glosses. Cosine similarity adjusts heuristic relevance and may change the order of suggestions. Unsupported terms use the ordinary ranking. The browser preference and model stay local. A detailed JSON export records the model version when it contributed.

The **Multilingual Semantic Model** extends this opt-in setting to selected English, Hindi, and Malayalam words, and can use the native headword and gloss of an exact supported dictionary entry. When both models are installed, the English model is preferred for English-only input. Selecting Hindi or Malayalam, or entering their scripts in the brief or inspiration, selects the multilingual model when installed. English pronunciation estimates remain limited to supported English candidates.

A download sends a request for the static pack file. It does not send your brief, results, or custom corpus. Removing a pack removes its local copy. An update replaces the installed version after the new download passes verification. Each catalog entry records its version, upstream revision, archive and pack digests, distribution paths, and accompanying licenses.

**Workspace backup** records installed pack IDs, versions, and SHA-256 digests. The backup carries version metadata, and pack files download separately when you choose a matching version from the restore checklist. The checklist uses the app’s catalog and reports older versions without a matching download. Older backups use the most recent version of each pack recorded in their history. Saved generations retain their own pack references. Reproducing a batch also requires its original app build, settings, and corpora.

## Rebuild the packs

The tracked artifacts let contributors run tests and build the app without contacting the upstream dictionaries. To reproduce or inspect the inputs, download these exact files into an input directory, preserving the filenames in the left column.

| Local filename | Pinned source |
| --- | --- |
| `english-wordnet-2025-json.zip` | [Open English WordNet 2025 JSON archive](https://github.com/globalwordnet/english-wordnet/releases/download/2025-edition/english-wordnet-2025-json.zip) |
| `oewn-LICENSE.md` | [Open English WordNet 2025 attribution and license](https://github.com/globalwordnet/english-wordnet/blob/2025-edition/LICENSE.md) |
| `oewn-WNDB_License.txt` | [The Princeton WordNet notice shipped in that release](https://github.com/globalwordnet/english-wordnet/blob/2025-edition/WNDB_License.txt) |
| `cmudict.dict` | [CMUdict at 7479086](https://github.com/cmusphinx/cmudict/blob/74790861f652b15e4ac49015a90074ad62a27690/cmudict.dict) |
| `cmudict-LICENSE` | [CMUdict license at 7479086](https://github.com/cmusphinx/cmudict/blob/74790861f652b15e4ac49015a90074ad62a27690/LICENSE) |
| `wold-v4.2.zip` | [World Loanword Database CLDF archive at tag v4.2](https://codeload.github.com/lexibank/wold/zip/refs/tags/v4.2) |

```sh
python3 tools/build-lexical-packs.py /path/to/pinned-inputs
```

The builder checks the six input hashes. It retains one- and two-word English headwords that match its naming alphabet, up to eight senses per term, and a bounded set of typed links and synset members. It caps gloss length and omits examples and unrelated metadata. The pronunciation pack normalizes casing and removes pronunciation-number suffixes, retaining distinct ARPAbet readings. Each pack is encoded as gzip-compressed UTF-8 JSON with a fixed gzip timestamp.

For WOLD, the builder reads the v4.2 CLDF forms, concepts, and borrowings tables. It filters display forms for use as names, uses the first listed original spelling, and preserves a donor for clearly borrowed entries with one supported immediate source. The pack includes the release’s CC BY 4.0 license, credits for each vocabulary contributor, the data release DOI, and a record identifier for each retained word. The metaphor pack builds from the project's [CC0 source file](../packages/lexical/data/metaphors.json).

For the English model, save `model.safetensors`, `tokenizer.json`, `config.json`, and `README.md` from the pinned Potion revision as `potion-model.safetensors`, `potion-tokenizer.json`, `potion-config.json`, and `potion-model-card.md`. Save the two linked MIT notices as `potion-model2vec-LICENSE.txt` and `potion-FlagEmbedding-LICENSE.txt`. [Pinned Potion Base 8M model](https://huggingface.co/minishlab/potion-base-8M/tree/bf8b056651a2c21b8d2565580b8569da283cab23) · [Minish Lab notice](https://github.com/MinishLab/model2vec/blob/f6052f3b3ef4e0a60937a2fcc3d3aed95c80fa5a/LICENSE) · [FlagEmbedding notice](https://github.com/FlagOpen/FlagEmbedding/blob/c086741f5e117b7b8ce1745ea00b6c262f281a01/LICENSE)

```sh
python3 tools/build-semantic-pack.py /path/to/pinned-inputs
```

The builder checks input hashes, selects whole lowercase ASCII word forms from the WordPiece vocabulary, and stores each row as signed 8-bit values with a 32-bit scale. The worker pools and normalizes those rows in TypeScript.

For the Hindi and Malayalam dictionary, obtain the postprocessed Kaikki language exports from the October 1, 2026 English Wiktionary dump. Save them as `hindi.jsonl` and `malayalam.jsonl`, and save the plain-text CC BY-SA 4.0 license as `CC-BY-SA-4.0.txt`. The builder checks the pinned input hashes before processing. It retains selected content-word headwords, short English glosses, recorded Latin spellings and IPA, and a per-record source link. [Hindi export](https://kaikki.org/dictionary/Hindi/) · [Malayalam export](https://kaikki.org/dictionary/Malayalam/words/index.html) · [CC BY-SA 4.0 plain-text license](https://creativecommons.org/licenses/by-sa/4.0/legalcode.txt)

```sh
python3 tools/build-indic-pack.py /path/to/pinned-indic-inputs
```

For the multilingual model, use Python with `tokenizers==0.22.2` and the four source files named in the pinned model revision. Save `model.safetensors`, `tokenizer.json`, `config.json`, and `README.md` under the same names. The builder consumes the verified Indic dictionary and the pinned upstream tokenizer and weights. It pools the subword vectors for selected vocabulary, then quantizes each word row. The browser downloads this compact table on request. [Pinned multilingual Potion model](https://huggingface.co/minishlab/potion-multilingual-128M/tree/73908c3438cf03b6a01bcb9611d62b23d0726f08) · [Tokenizer release](https://github.com/huggingface/tokenizers/releases/tag/v0.22.2)

```sh
python3 tools/build-multilingual-model.py /path/to/pinned-multilingual-model
```

The data remains separately attributed and subject to the supplied notices. See the [lexical source evaluation](lexical-source-evaluation.md) for decisions on other candidate resources.
