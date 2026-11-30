# Lexical packs

Open **Corpora → Lexical packs** and download the dictionaries you want to use. The engine uses installed packs on the next generation. The studio keeps the download in IndexedDB and verifies its SHA-256 digest before installing it. Downloads start when requested. The first-generation offline cache includes the app and the license notices.

| Pack | Version | Size | Content |
| --- | --- | ---: | --- |
| Open English WordNet | 2025.1 | 5.3 MB | 120,082 English headwords, their senses, synonyms, and selected relations |
| CMU Pronouncing Dictionary | 7479086.1 | 0.94 MB | 125,923 entries with ARPAbet pronunciations, alternate readings, and stress |

WordNet supplies vocabulary for portmanteaus and wordplay. Candidate details identify sourced relationships. CMUdict provides dictionary pronunciations and syllable counts for known words, with spelling heuristics for coined words. The lexical API also supports sense, homophone, and rhyme lookups. Locally written starter roots and associations provide suggestions before a pack is installed.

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

```sh
python3 tools/build-lexical-packs.py /path/to/pinned-inputs
```

The builder checks all five input hashes. It retains one- and two-word English headwords that match its naming alphabet, up to eight senses per term, and a bounded set of typed links and synset members. It caps gloss length and omits examples and unrelated metadata. The pronunciation pack normalizes casing and removes pronunciation-number suffixes, retaining distinct ARPAbet readings. Each pack is encoded as gzip-compressed UTF-8 JSON with a fixed gzip timestamp.

The data remains separately attributed and subject to the supplied notices. See the [lexical source evaluation](lexical-source-evaluation.md) for decisions on other candidate resources.
