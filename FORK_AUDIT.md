# Upstream fork and port audit

Audited 2026-11-30. GitHub’s public fork API returned 38 website forks and two library forks. All 40 default branches were fetched. The older brief reported one extra website fork. It is absent from the current public list, so its identity and history remain unverified. This comparison covers publicly listed forks and their default branches.

- Website baseline: [Tw1ddle/MarkovNameGenerator](https://github.com/Tw1ddle/MarkovNameGenerator) at [`c62d781b7`](https://github.com/Tw1ddle/MarkovNameGenerator/commit/c62d781b7d294c3110faf71c8c7f54691fdce236).
- Library baseline: [Tw1ddle/markov-namegen-lib](https://github.com/Tw1ddle/markov-namegen-lib) at [`e6c80568a`](https://github.com/Tw1ddle/markov-namegen-lib/commit/e6c80568ade600402769f4e060d95aa777dadc51).
- Website outcomes: **10 identical**, **26 only behind**, and **2 with unique commits**. The two library forks match their baseline.

## Diverged website forks

- **fizzy123** moved 17 compiled website files from `bin/` to `docs/` for Pages. The file changes add no generator behavior.
- **karmicRetribution** added a large bird list, added a 64-line troll list, and then deleted the bird list. Only the troll list remains in the fork diff. Its licensing was not independently established.

Neither fork contributes code to Nonameclature. The independently built UI uses the MIT library as the reference for contexts, backoff, smoothing, and filtering. The legacy website is CC BY-NC 4.0 and its noUiSlider dependency is identified by the README as WTFPL. The library README gives no blanket license assurance for historical training corpora. See [third-party notices](THIRD_PARTY_NOTICES.md).

## Default-branch comparison

Ahead and behind are fork-relative and come from `git rev-list --left-right --count upstream...fork` after fetching both refs. For each branch with unique commits, the linked hashes come from `git log upstream..fork`. The comparison uses source history. It does not execute each fork.

### Website forks

| Fork | Branch | Tip | Behind | Ahead | Unique commits |
| --- | --- | --- | ---: | ---: | --- |
| [AboutToy/MarkovNameGenerator](https://github.com/AboutToy/MarkovNameGenerator) | `master` | [`c62d781b7`](https://github.com/AboutToy/MarkovNameGenerator/commit/c62d781b7d294c3110faf71c8c7f54691fdce236) | 0 | 0 | — |
| [akill317/MarkovNameGenerator](https://github.com/akill317/MarkovNameGenerator) | `master` | [`74a88577d`](https://github.com/akill317/MarkovNameGenerator/commit/74a88577d5ae89b8649b3be1c5833c277c508105) | 115 | 0 | — |
| [alemansec/MarkovNameGenerator](https://github.com/alemansec/MarkovNameGenerator) | `master` | [`621cea011`](https://github.com/alemansec/MarkovNameGenerator/commit/621cea01184b53c363f0a5d4f585bb8f257a9d59) | 67 | 0 | — |
| [antozz/MarkovNameGenerator](https://github.com/antozz/MarkovNameGenerator) | `master` | [`74a88577d`](https://github.com/antozz/MarkovNameGenerator/commit/74a88577d5ae89b8649b3be1c5833c277c508105) | 115 | 0 | — |
| [bartektomas/MarkovNameGenerator](https://github.com/bartektomas/MarkovNameGenerator) | `master` | [`4b31d2409`](https://github.com/bartektomas/MarkovNameGenerator/commit/4b31d2409a1f1691eea2ebab63a68e85881d787e) | 68 | 0 | — |
| [CodeMason/MarkovNameGenerator](https://github.com/CodeMason/MarkovNameGenerator) | `master` | [`636e85155`](https://github.com/CodeMason/MarkovNameGenerator/commit/636e851551b0df52a429f52391623e7ecdf20985) | 231 | 0 | — |
| [davout1806/MarkovNameGenerator](https://github.com/davout1806/MarkovNameGenerator) | `master` | [`621cea011`](https://github.com/davout1806/MarkovNameGenerator/commit/621cea01184b53c363f0a5d4f585bb8f257a9d59) | 67 | 0 | — |
| [devendrasr/MarkovNameGenerator](https://github.com/devendrasr/MarkovNameGenerator) | `master` | [`74a88577d`](https://github.com/devendrasr/MarkovNameGenerator/commit/74a88577d5ae89b8649b3be1c5833c277c508105) | 115 | 0 | — |
| [dubrousky/MarkovNameGenerator](https://github.com/dubrousky/MarkovNameGenerator) | `master` | [`4b31d2409`](https://github.com/dubrousky/MarkovNameGenerator/commit/4b31d2409a1f1691eea2ebab63a68e85881d787e) | 68 | 0 | — |
| [fizzy123/MarkovNameGenerator](https://github.com/fizzy123/MarkovNameGenerator) | `master` | [`2e01c3637`](https://github.com/fizzy123/MarkovNameGenerator/commit/2e01c3637be7441b622ef50c9a52c49ad967d558) | 67 | 1 | [`2e01c3637`](https://github.com/fizzy123/MarkovNameGenerator/commit/2e01c3637be7441b622ef50c9a52c49ad967d558) |
| [Flakhound/MarkovNameGenerator](https://github.com/Flakhound/MarkovNameGenerator) | `master` | [`2bbc83f8a`](https://github.com/Flakhound/MarkovNameGenerator/commit/2bbc83f8a1d3641184e0c9a68334b4fe8a2239d1) | 105 | 0 | — |
| [Gabriano/MarkovNameGenerator](https://github.com/Gabriano/MarkovNameGenerator) | `master` | [`621cea011`](https://github.com/Gabriano/MarkovNameGenerator/commit/621cea01184b53c363f0a5d4f585bb8f257a9d59) | 67 | 0 | — |
| [gauravkrp/MarkovNameGenerator](https://github.com/gauravkrp/MarkovNameGenerator) | `master` | [`c62d781b7`](https://github.com/gauravkrp/MarkovNameGenerator/commit/c62d781b7d294c3110faf71c8c7f54691fdce236) | 0 | 0 | — |
| [havwm9rk/MarkovNameGenerator](https://github.com/havwm9rk/MarkovNameGenerator) | `master` | [`c62d781b7`](https://github.com/havwm9rk/MarkovNameGenerator/commit/c62d781b7d294c3110faf71c8c7f54691fdce236) | 0 | 0 | — |
| [HImports/MarkovNameGenerator](https://github.com/HImports/MarkovNameGenerator) | `master` | [`6c14f92b2`](https://github.com/HImports/MarkovNameGenerator/commit/6c14f92b216d163462f0554584286dc40f5484d6) | 16 | 0 | — |
| [incoboggart/MarkovNameGenerator](https://github.com/incoboggart/MarkovNameGenerator) | `master` | [`758f5ac36`](https://github.com/incoboggart/MarkovNameGenerator/commit/758f5ac364301e31f6479f2bc04655b8f23dacef) | 86 | 0 | — |
| [joeclark-phd/MarkovNameGenerator](https://github.com/joeclark-phd/MarkovNameGenerator) | `master` | [`4b31d2409`](https://github.com/joeclark-phd/MarkovNameGenerator/commit/4b31d2409a1f1691eea2ebab63a68e85881d787e) | 68 | 0 | — |
| [karmicRetribution/MarkovNameGenerator](https://github.com/karmicRetribution/MarkovNameGenerator) | `master` | [`d1e143696`](https://github.com/karmicRetribution/MarkovNameGenerator/commit/d1e143696370c93e143fd13e5cd8c070cd415488) | 86 | 3 | [`d1e143696`](https://github.com/karmicRetribution/MarkovNameGenerator/commit/d1e143696370c93e143fd13e5cd8c070cd415488), [`1e057bdeb`](https://github.com/karmicRetribution/MarkovNameGenerator/commit/1e057bdeb272dd6d594715891a81d5412f1520e9), [`3159bd143`](https://github.com/karmicRetribution/MarkovNameGenerator/commit/3159bd1431d64417848e35ec585422b7cfc8f39d) |
| [matt-t-johnson/MarkovNameGenerator](https://github.com/matt-t-johnson/MarkovNameGenerator) | `master` | [`5548f97c1`](https://github.com/matt-t-johnson/MarkovNameGenerator/commit/5548f97c1a5e2f92cd32729acfeb9fa2a4c90a1d) | 97 | 0 | — |
| [memilian/MarkovNameGenerator](https://github.com/memilian/MarkovNameGenerator) | `master` | [`d0671651b`](https://github.com/memilian/MarkovNameGenerator/commit/d0671651b293857d1ebdb0d8b693c418bceda3b8) | 160 | 0 | — |
| [mgdevereux/MarkovNameGenerator](https://github.com/mgdevereux/MarkovNameGenerator) | `master` | [`c62d781b7`](https://github.com/mgdevereux/MarkovNameGenerator/commit/c62d781b7d294c3110faf71c8c7f54691fdce236) | 0 | 0 | — |
| [msgpo/MarkovNameGenerator](https://github.com/msgpo/MarkovNameGenerator) | `master` | [`c62d781b7`](https://github.com/msgpo/MarkovNameGenerator/commit/c62d781b7d294c3110faf71c8c7f54691fdce236) | 0 | 0 | — |
| [mwhardesty/MarkovNameGenerator](https://github.com/mwhardesty/MarkovNameGenerator) | `master` | [`4b31d2409`](https://github.com/mwhardesty/MarkovNameGenerator/commit/4b31d2409a1f1691eea2ebab63a68e85881d787e) | 68 | 0 | — |
| [renokun/MarkovNameGenerator](https://github.com/renokun/MarkovNameGenerator) | `master` | [`89d3c4982`](https://github.com/renokun/MarkovNameGenerator/commit/89d3c4982ba8736451940fc29d003b2d46bb7f6e) | 14 | 0 | — |
| [RoyVB-Git/MarkovNameGenerator](https://github.com/RoyVB-Git/MarkovNameGenerator) | `master` | [`c62d781b7`](https://github.com/RoyVB-Git/MarkovNameGenerator/commit/c62d781b7d294c3110faf71c8c7f54691fdce236) | 0 | 0 | — |
| [sangohan/MarkovNameGenerator](https://github.com/sangohan/MarkovNameGenerator) | `master` | [`bf2bb944d`](https://github.com/sangohan/MarkovNameGenerator/commit/bf2bb944d23314f0a993c82d679451c860d1a1fb) | 151 | 0 | — |
| [sanmayad/MarkovNameGenerator](https://github.com/sanmayad/MarkovNameGenerator) | `master` | [`c62d781b7`](https://github.com/sanmayad/MarkovNameGenerator/commit/c62d781b7d294c3110faf71c8c7f54691fdce236) | 0 | 0 | — |
| [sh-dave/MarkovNameGenerator](https://github.com/sh-dave/MarkovNameGenerator) | `master` | [`621cea011`](https://github.com/sh-dave/MarkovNameGenerator/commit/621cea01184b53c363f0a5d4f585bb8f257a9d59) | 67 | 0 | — |
| [Steven-OConnell/MarkovNameGenerator](https://github.com/Steven-OConnell/MarkovNameGenerator) | `master` | [`c62d781b7`](https://github.com/Steven-OConnell/MarkovNameGenerator/commit/c62d781b7d294c3110faf71c8c7f54691fdce236) | 0 | 0 | — |
| [Tessi12/MarkovNameGenerator](https://github.com/Tessi12/MarkovNameGenerator) | `master` | [`758f5ac36`](https://github.com/Tessi12/MarkovNameGenerator/commit/758f5ac364301e31f6479f2bc04655b8f23dacef) | 86 | 0 | — |
| [ToddAT/MarkovNameGenerator](https://github.com/ToddAT/MarkovNameGenerator) | `master` | [`51088796c`](https://github.com/ToddAT/MarkovNameGenerator/commit/51088796c5462b9d5a0e41df1ff7bae294acac1a) | 98 | 0 | — |
| [twobob/MarkovNameGenerator](https://github.com/twobob/MarkovNameGenerator) | `master` | [`621cea011`](https://github.com/twobob/MarkovNameGenerator/commit/621cea01184b53c363f0a5d4f585bb8f257a9d59) | 67 | 0 | — |
| [tylerseymour/MarkovNameGenerator](https://github.com/tylerseymour/MarkovNameGenerator) | `master` | [`c62d781b7`](https://github.com/tylerseymour/MarkovNameGenerator/commit/c62d781b7d294c3110faf71c8c7f54691fdce236) | 0 | 0 | — |
| [uratmangun/MarkovNameGenerator](https://github.com/uratmangun/MarkovNameGenerator) | `master` | [`0e927dedf`](https://github.com/uratmangun/MarkovNameGenerator/commit/0e927dedf7abbfa094bf93c88243524f53717e90) | 125 | 0 | — |
| [urnenfeld/MarkovNameGenerator](https://github.com/urnenfeld/MarkovNameGenerator) | `master` | [`621cea011`](https://github.com/urnenfeld/MarkovNameGenerator/commit/621cea01184b53c363f0a5d4f585bb8f257a9d59) | 67 | 0 | — |
| [VegetablePrison/MarkovNameGenerator](https://github.com/VegetablePrison/MarkovNameGenerator) | `master` | [`c62d781b7`](https://github.com/VegetablePrison/MarkovNameGenerator/commit/c62d781b7d294c3110faf71c8c7f54691fdce236) | 0 | 0 | — |
| [xlabsoft/MarkovNameGenerator](https://github.com/xlabsoft/MarkovNameGenerator) | `master` | [`c980c9e09`](https://github.com/xlabsoft/MarkovNameGenerator/commit/c980c9e097231248582cd2a008ed6c8cd1b77b9f) | 155 | 0 | — |
| [zeteticl/MarkovNameGenerator](https://github.com/zeteticl/MarkovNameGenerator) | `master` | [`4b31d2409`](https://github.com/zeteticl/MarkovNameGenerator/commit/4b31d2409a1f1691eea2ebab63a68e85881d787e) | 68 | 0 | — |

### Library forks

| Fork | Branch | Tip | Behind | Ahead | Unique commits |
| --- | --- | --- | ---: | ---: | --- |
| [brandonbisel/markov-namegen-lib](https://github.com/brandonbisel/markov-namegen-lib) | `master` | [`e6c80568a`](https://github.com/brandonbisel/markov-namegen-lib/commit/e6c80568ade600402769f4e060d95aa777dadc51) | 0 | 0 | — |
| [imedadel/markov-namegen-lib](https://github.com/imedadel/markov-namegen-lib) | `master` | [`e6c80568a`](https://github.com/imedadel/markov-namegen-lib/commit/e6c80568ade600402769f4e060d95aa777dadc51) | 0 | 0 | — |

## Related ports and tools

These stand-alone repositories have separate histories. The branch tips pin the code and license snapshot reviewed. No source, assets, or datasets from these ports are included.

| Project | Branch tip | Detected license | Finding |
| --- | --- | --- | --- |
| [bicobus/pyMarkovNameGenerator](https://github.com/bicobus/pyMarkovNameGenerator) | `master` [`f6ecbdeaf`](https://github.com/bicobus/pyMarkovNameGenerator/commit/f6ecbdeafa9409cb365fe94d8c5231b1825a940a) | EUPL-1.2 | Reference for a reusable engine and fixtures. Package code is EUPL-1.2 and the bundled data has a separate license file. |
| [MagicMau/ProceduralNameGenerator](https://github.com/MagicMau/ProceduralNameGenerator) | `master` [`cc1684451`](https://github.com/MagicMau/ProceduralNameGenerator/commit/cc168445116fe9f766a2b208541cf1caf56c83be) | Unidentified | C# port useful for a game integration comparison. No standalone repository license was found in the tracked files. |
| [IljaN/MarkovNameGenerator](https://github.com/IljaN/MarkovNameGenerator) | `master` [`590ec28f9`](https://github.com/IljaN/MarkovNameGenerator/commit/590ec28f9e1a1eb5126850286dc7eb77788b4a8f) | MIT | MIT C# port with unit tests for basic generator behavior and utilities. |
| [Tomdieu/namegen](https://github.com/Tomdieu/namegen) | `main` [`50fa09347`](https://github.com/Tomdieu/namegen/commit/50fa09347864cfedd8e528d25d42b7f6e9b1ce48) | Unidentified | Phonetic constraints, root blending, pronunciation and a favorites workflow. No standalone license was found in tracked files. |
| [vruntime-labs/nameforge](https://github.com/vruntime-labs/nameforge) | `main` [`dd7586e34`](https://github.com/vruntime-labs/nameforge/commit/dd7586e34ebf3d8e863c0fc69081a39c9ff2d6a8) | MIT | MIT JavaScript naming utility with official trademark shortcuts. Used as a workflow reference. |
| [kesac/Syllabore](https://github.com/kesac/Syllabore) | `main` [`138e14d34`](https://github.com/kesac/Syllabore/commit/138e14d34461e63f6ca18ad12e58e1aa1e7944fc) | MIT | MIT syllable generator with tests for filters, serialization and separate generation stages. |

## Verified upstream defects and port changes

- `NameGenerator.hx` compares the current time in the wrong direction for a batch deadline and mixes documented seconds with milliseconds. TypeScript batches use finite attempts and the UI worker enforces a timeout in milliseconds.
- `Generator.hx` can back off after an end token and generate beyond the intended word. The port backs off after missing contexts and stops at a sampled end token. Tokens and attempts are capped.
- `Model.hx` scans observations repeatedly and rebuilds totals for every draw. The port counts transitions once, precomputes cumulative weights, and samples them with binary search and a seeded generator.
- The demo trains and generates on its application thread. The new interface trains and generates in a Web Worker.

## Legacy behavior carried over

- The demo's append and join modes combine corpora before training. Its underscore syntax trains each name position independently. Nonameclature retains these modes and adds probability-weighted mixing. Project and fantasy results use spaces between parts. Username results use underscores.
- The demo can share just its output. Nonameclature has a names-only link and a separate configuration link. A workspace export includes the settings, results, and custom corpus for an intentional file transfer.
- Models retain configurable order, prior, backoff, result count, runtime limit, length and substring filters, regex matching, and similarity sorting. Built-in examples have individual provenance records. Legacy corpora with mixed or unverified licensing remain outside the distribution.

The behavior comparison uses the pinned [demo generation code](https://github.com/Tw1ddle/MarkovNameGenerator/blob/c62d781b7d294c3110faf71c8c7f54691fdce236/source/Main.hx) and [sharing code](https://github.com/Tw1ddle/MarkovNameGenerator/blob/c62d781b7d294c3110faf71c8c7f54691fdce236/source/ShareResults.hx).

## Repeat the comparison

Query `https://api.github.com/repos/Tw1ddle/MarkovNameGenerator/forks?per_page=100` and `https://api.github.com/repos/Tw1ddle/markov-namegen-lib/forks?per_page=100` and follow any pagination. Fetch the upstream branch and each `full_name`/ `default_branch` pair into distinct local refs. Compare the refs with `git rev-list --left-right --count`, then inspect unique commits and their file changes. Record the upstream and fork tip hashes alongside the counts.
