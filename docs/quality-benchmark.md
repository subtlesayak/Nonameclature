# Naming quality benchmark

The [benchmark fixtures](../benchmarks/briefs.json) contain eight briefs across brand, project, username, and fantasy naming. The runner generates ten names per brief for three fixed seeds. It records candidate names, methods, sources, and metrics by seed. Keep the fixture, seed choices, and pack versions fixed when comparing engine changes.

```sh
npm run benchmark -- --label control --runs 3
npm run benchmark -- --label initial-packs --runs 3 --packs oewn,cmudict
```

Timing measures in-process generation with packs already decoded, after one warm-up per brief and seed. It excludes downloads and browser rendering. Use the same device and Node version for timing comparisons.

| Metric | How to read it |
| --- | --- |
| Visible topic overlap | Fraction of names containing a reference word from the fixture. This is a surface-level relevance proxy. It can miss a good synonym and reward an awkward literal blend. |
| English reading rate | Fraction of Latin-script names passing vowel and consonant-run checks. A fluent speaker should assess pronounceability and ambiguity. |
| Diversity | Mean pairwise normalized edit distance within each batch. A higher value means the returned spellings differ more. |
| Fill rate and duplicate rate | Number returned as a fraction of the requested batch, and duplicate Unicode-normalized names as a fraction of names returned. |
| Constraint compliance | Fraction meeting the fixture’s length, text, pattern, similarity, syllable, and minimum novelty constraints. Syllable checks use the installed dictionary where a pronunciation exists, and the spelling estimator otherwise. A batch with no results contributes to fill rate and has no compliance value. |
| Generation time | Median wall time for each repeated batch. The aggregate averages those medians. |

## Initial comparison

The [frozen v0.2 baseline](../benchmarks/v0.2-baseline.json) contains the deterministic result portion. The initial dictionary upgrade with packs off matched it byte for byte. Use the same pack versions as well as the same app, seed, settings, and corpora to reproduce a packed run.

| Metric | v0.2 baseline | WordNet 2025.1 and CMUdict 7479086.1 |
| --- | ---: | ---: |
| Visible topic overlap | 23.3% | 74.6% |
| English reading rate | 99.2% | 99.6% |
| Diversity | 0.701 | 0.780 |
| Fill rate | 100% | 100% |
| Duplicate rate | 0% | 0% |
| Constraint compliance | 100% | 100% |
| Generation time on the development machine | 17.1 ms | 16.5 ms |

The first packed run had 17.5% visible overlap. Limiting expansion to the supplied inspiration words where available, checking sense descriptions against the brief, and favoring blends that carry visible source material raised that result. Treat the timing differences as run-to-run measurements.

## Vocabulary and metaphor cases

The [vocabulary fixtures](../benchmarks/vocabulary-briefs.json) cover original-script Japanese, Swahili, historical English forms, and naming by analogy. The same three seeds run with and without the packs.

```sh
npm run benchmark -- --suite vocabulary --label control --runs 3
npm run benchmark -- --suite vocabulary --label extended --runs 3 --lexical-packs
```

Across these four briefs, the installed packs raised visible reference overlap from 21.1% to 75.0% and edit-distance diversity from 0.642 to 0.684. Both runs had zero duplicates and 100% constraint compliance among returned names. Average fill was 75.0% with the control and 72.5% with the packs. For example, the Japanese brief returned four supported names for the first seed, including **光月** and **光**. The metaphor brief returned **Inlay** and **Graft**. The reading metric is a Latin spelling heuristic. Source-language pronunciation requires review. The eight original English Hybrid cases produce identical names with the initial two packs and all four packs installed.

## Optional English semantic ranking

```sh
npm run benchmark -- --label dictionaries --runs 3 --lexical-packs
npm run benchmark -- --label local-model --runs 3 --lexical-packs --semantic-model
```

With the same 24 core batches, enabling Potion bf8b056.1 kept visible topic overlap at 74.6%, fill and constraint compliance at 100%, and duplicates at zero. The spelling-based reading proxy moved from 99.6% to 98.8% and edit-distance diversity from 0.780 to 0.778. The model supplied a score for 94.2% of the returned names. Generation time averaged 17.6 ms per batch with dictionaries and 18.7 ms with the model on the development machine. These runs exclude loading the model from disk.

Five fixed paraphrase checks compare related and unrelated words on topics such as camera optics, privacy, and repair. For example, the optics brief scores **Photograph** at 0.669 and **Mountain** at 0.156. These checks exercise the model's ability to find vocabulary beyond literal anchor overlap. Use the review below to judge whether its suggestions fit a naming brief.

## Markov, Family Tree, and Wordplay Lab

The [workflow fixtures](../benchmarks/workflow-briefs.json) test joined and inspiration-only Markov generation, family names, a portmanteau with a similarity target, and dictionary-backed phonetic substitution with a syllable limit.

```sh
npm run benchmark -- --suite workflows --lexical-packs --without-timing
```

The joined Markov case returned ten names with visible inspiration for each of the three seeds. The phonetic fixture returned one name per seed. This narrow test checks the sound-alike and syllable behavior even when the valid result set is small.

For a separate WordNet smoke check, use **Double meaning** with `heartbeat, rhythm` and the brief “A music app with songs that follow the heartbeat.” **Beat** now ranks first. Its two readings refer to the heartbeat and the rhythmic unit in music. **Rhythm** remains available with its dictionary readings.

## Human review

Reviewers can open the four current forms from the app’s Help page. After rating and recalling both lists for a brief, they can download the completed briefs as JSON and return the file to the person who shared the review. The Pages build includes the anonymous trials and keeps the version keys in the local review workspace. [Live blind reviews](https://subtlesayak.github.io/Nonameclature/review/)

Prepare two benchmark reports from distinct revisions or configurations using the same suite and seeds. Use a distinct label for each. The review form picks one shared seed per brief and presents up to five names per version. It assigns the lists opaque IDs and shuffles the version order per brief.

```sh
npm run benchmark:review -- prepare control.json candidate.json --out /tmp/naming-review
npm run benchmark:review -- summarize /tmp/naming-review/review-key.json reviewer-a.json reviewer-b.json
```

Give reviewers the generated `review.html` and retain `review-key.json` for scoring. The HTML runs offline. Use `--case CASE_ID` more than once to create a shorter review. Reviewers rate creative fit, ease of saying names in the indicated language, diversity of ideas, and recognizable wordplay where applicable. After the list is hidden, they enter the names they remember. Recall matching ignores casing and preserves spelling. Reviewers can skip pronunciation for a language they cannot assess.

Each list is saved after the recall step when browser storage is available. The form starts with a randomly generated reviewer code and presents comparable pairs first for new sessions. Reopening the same form in the same browser with that code resumes the saved sequence. An unfinished list starts again from its names so the recall step follows a fresh reading. If a reviewer returns both a partial export and a more complete one, summarize the most complete export for that code.

The summary reports per-version ratings, pronunciation by language, and recalled names out of names shown. It also compares ratings from the same reviewer on the same brief. A positive change favors the candidate. The paired results give wins, ties, and mean changes overall and for each brief. Partial exports identify the completed briefs and contribute only those ratings. The summary reports how many returned reviews included each brief. Recall change uses percentage points so short and long lists can be compared.

The comparison records how many names each reviewer was shown. Briefs with an empty list or two identical ordered lists contribute no paired differences. Pronunciation, diversity, and wordplay contribute a difference only when both lists have a rating for that measure. Check paired counts alongside each change and use the benchmark reports for full-batch fill rates. Exact sample counts and per-brief results help distinguish a broad improvement from one that applies to a single workflow.

Record human responses separately from automated test fixtures. Assess the results before declaring a stable release.

### Name DNA style comparison

The [style fixtures](../benchmarks/style-briefs.json) pair Name DNA with inspiration-guided Markov on the same examples, filters, and seeds, with the default corpora disabled. They cover short character names, lyrical fantasy place names, and Hindi given names in Devanagari, including a two-example case with the Studio’s default minimum length. The form asks how well each list fits the examples and brief, then measures resemblance to the example names separately. The summary reports that style rating when supplied. Reviewers can skip style and pronunciation ratings when they cannot assess the language.

```sh
npm run --silent benchmark -- --suite style --label guided-markov --style-control --lexical-packs --without-timing > style-control.json
npm run --silent benchmark -- --suite style --label name-dna --lexical-packs --without-timing > style-candidate.json
npm run benchmark:review -- prepare style-control.json style-candidate.json --out /tmp/naming-style-review
```

Both methods filled all nine seeded batches for the original three briefs. They met all filters and returned no exact copies of the examples across all four briefs. For the two-example Devanagari brief, Name DNA returned two, four, and two candidates across the three seeds. Inspiration-guided Markov returned ten, five, and six. The smaller Name DNA batches reflect its limits on near copies, unfamiliar spelling transitions, and differences in length. At revision `95e791e`, Name DNA returned eight of ten requested per seed for the short Latin-script names. The spelling variation brought that fixture to ten. Each method gave byte-identical reports across two runs. The style suite leaves literal topic overlap unmeasured. Human ratings are pending.

Adding Name DNA’s **Style match** and **Names to avoid** left all 12 default style batches byte-identical to revision `9dc2ff1`. **Flexible** tries more spelling variations and gives positive style match less ranking weight. **Close** requires a higher match and gives it more weight. Names to avoid exclude close copies and downrank distinctive spelling patterns in the same script. The displayed style fit measures the match to the positive examples.

## Indexed corpus novelty

Novelty now uses the closest spelling across the entire selected corpus. A grapheme index rules out entries that cannot beat the best match found so far, then the same Damerau–Levenshtein distance verifies the remaining matches. The older scorer checked exact matches plus a sample of up to 320 entries. Run the same seed and corpus on the same build to reproduce the new ranking.

In one local comparison of 24 core batches with five timing runs per batch, the index changed the ordered names in 13 batches. Fill rate and constraint compliance stayed at 100%, and edit-distance diversity went from 0.701 to 0.706. The mean of the batch medians went from 15.4 ms to 12.2 ms on that machine. The foreground timing excludes loading and browser rendering.

The beta ranking also accounts for word length, phrase length, heavy repetition, and alliteration in its memorability estimate. General generation and imported suggestions diversify the shortlist while honoring explicit similarity targets and Markov inspiration priority. Setting Semantic influence to 50% maintains the previous model adjustment scale. The model is optional and 0% skips it.

## Beta candidate results

Revision `9db294a` was run twice on Node 26.12.0 with WordNet 2025.1, CMUdict 7479086.1, WOLD 4.2.1, and Naming Metaphors 1.0.0. The core suite also used the English semantic model bf8b056.1. Each suite produced byte-identical output across its two runs.

```sh
npm run benchmark -- --suite core --label beta --lexical-packs --semantic-model --without-timing
npm run benchmark -- --suite vocabulary --label beta --lexical-packs --without-timing
npm run benchmark -- --suite workflows --label beta --lexical-packs --without-timing
```

| Suite | Batches | Fill | Constraint compliance among results | Edit-distance diversity |
| --- | ---: | ---: | ---: | ---: |
| Core | 24 | 100% | 100% | 0.784 |
| Vocabulary | 12 | 72.5% | 100% | 0.702 |
| Workflows | 15 | 82% | 100% | 0.576 |

All three suites returned zero duplicates within batches. The Japanese, Swahili, and historical English fixtures returned four, nine, and six candidates respectively per ten requested. The sound-alike fixture returned one candidate per ten requested under its phonetic and syllable requirements.

Human ratings are pending. The automated runs measure spelling differences and constraint compliance. The blind review measures creative fit, ease of pronunciation, diversity of ideas, recognizable wordplay, and recall.

### Markov pronunciation in mixed corpora

Markov applies the English spelling estimate when English training data supports every transition used to build the name and at least one transition is specific to that data. It checks copied inspiration prefixes and each part of a joined name. Pronunciation remains unassessed when that evidence is missing. For compatibility, an explicit syllable filter still uses the English spelling estimator for wholly unlabelled input when it can parse the spelling.

This intentionally changes some seeded rankings across builds. Against the saved beta reports and the same pack versions, the ordered names changed in 2 of 24 core batches and 6 of 15 workflow batches. The 12 vocabulary batches matched. Fill, constraint compliance, and duplicate rates stayed constant across all three suites. Workflow edit-distance diversity rose from 0.576 to 0.587. The Latin spelling reading proxy moved from 1.000 to 0.993.

For the seed `field-notes-01` and the inspirations `Sayak, Sajith, Sheenu, Savanna`, the Indian given names corpus at weight 100 plus English at weight 1 still returned 12 guided names. The old scoring assigned all 12 an English pronunciation estimate. The new scoring leaves their pronunciation unassessed.

### Person and Place purposes

The Person and Place Markov models sample the number of name parts from observed rows in Weighted and Append words. This allows one-part names when a corpus also contains some multi-part entries. Join by position keeps all joined parts. Blank Hybrid briefs in the two new purposes use the active training lists through Markov.

With the available lexical packs installed and timing omitted, the core, vocabulary, workflow, and style benchmark reports matched `1f9d4c2` byte for byte across all 63 previously defined batches. Each new purpose filled the default 12-name batch for all three fixed seeds in the core tests.
