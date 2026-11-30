# Lexical packs

Open **Corpora → Lexical packs** and download the dictionaries you want to use. The engine uses installed packs on the next generation. The studio keeps the download in IndexedDB and verifies its SHA-256 digest before installing it. Downloads start when requested. The first-generation offline cache includes the app and the license notices.

| Pack | Version | Size | Content |
| --- | --- | ---: | --- |
| Open English WordNet | 2025.1 | 5.3 MB | 120,082 English headwords, their senses, synonyms, and selected relations |
| CMU Pronouncing Dictionary | 7479086.1 | 0.94 MB | 125,923 entries with ARPAbet pronunciations, alternate readings, and stress |
| World Loanword Vocabulary | 4.2.1 | 167 KB | 10,755 vocabulary entries in English, Dutch, Indonesian, Japanese, Mandarin Chinese, Romanian, and Swahili |
| Naming Metaphors | 1.0.0 | 3 KB | 48 analogies for themes such as connection, privacy, repair, exploration, and sound |

WordNet supplies vocabulary for portmanteaus and wordplay. Candidate details identify sourced relationships. CMUdict provides dictionary pronunciations and syllable counts for known words, with spelling heuristics for coined words. The lexical API also supports sense, homophone, and rhyme lookups. Locally written starter roots and associations provide suggestions before a pack is installed.

After installing World Loanword Vocabulary, use **Corpora → Vocabulary preferences** to pick a language. Choose **Linguistic roots** in Studio and enter meaning cues such as `light, moon`. Japanese and Mandarin Chinese support Latin or original script forms from their WOLD entries. Lower the minimum length if you want short original-script names. For English etymology, try `garden` and open **Gardin** to see the recorded Anglo-Norman source. The pack retains selected documented borrowings and paired script forms. Mandarin names in Latin omit tone numbers for display. Their source notation is visible in **Vocabulary sources**. Combining two forms creates a new name with both source entries recorded.

Select **Wordplay** in Studio to explore the Naming Metaphors pack. For example, `repair, reuse` can suggest **Inlay**. The name details identify the analogy and its theme. Wordplay Lab can use an analogy as a source for a blend or compound.

A download sends a request for the static pack file. It does not send your brief, results, or custom corpus. Removing a pack removes its local copy. An update replaces the installed version after the new download passes verification. Each catalog entry records its version, upstream revision, archive and pack digests, distribution paths, and accompanying licenses.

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

The data remains separately attributed and subject to the supplied notices. See the [lexical source evaluation](lexical-source-evaluation.md) for decisions on other candidate resources.
