# Nonameclature

A local-first naming studio for people, places, brands, projects, usernames, and fictional worlds.

[Open Nonameclature on GitHub Pages](https://subtlesayak.github.io/Nonameclature/)

[Browse the name generators](https://subtlesayak.github.io/Nonameclature/generators/)

![Nonameclature’s live studio showing a sample camera brief and a grid of generated names](docs/screenshots/nonameclature-v0.2.png)

## About

Start with a short brief and a few inspiration words. Nonameclature can blend them, build names from sounds or linguistic roots, or learn spelling patterns from a corpus. Use Hybrid for a mixed batch or pick a single method to explore a direction.

The studio runs in the browser. Generation, ranking, and saved collections work offline after the first successful load.

## Features

- **Generation methods.** Markov chains, portmanteaus, phonetics, syllables, linguistic roots, Wordplay Lab, Meaning Discovery, Family Tree, and Name DNA.
- **Searchable name data presets.** Mix themed training lists from animals and places to given names and mythology, or import your own words. Presets work offline and show their source and license.
- **Repeatable batches.** Set a seed, adjust the Markov model, and filter by length, syllables, text, regular expression, similarity, or novelty.
- **A workspace for shortlisting.** Save favorites in project collections, preview type, hear names with an installed local voice, and generate variations.
- **Sharing and exports.** Share the exact names in a batch or send a separate configuration link. Download TXT, CSV, results JSON, or a workspace file that includes the settings and custom corpus.

## How to use Nonameclature

Choose **Help** in the app to [open the guide in Nonameclature](https://subtlesayak.github.io/Nonameclature/?view=help).

### First use

To start from a training list, tick **Indian given names**, **Birds**, or **Japanese cities** at the top of Studio, then select **Generate from presets**. Select **All presets** to find another list. This works offline and keeps your Studio draft.

1. On **Studio**, choose what you’re naming. Open **Person or place** to use the given-name or place-name presets, or select **Family Tree** to build from relatives’ names.
2. Add a description or comma-separated inspiration words to give the batch a theme. You can leave both fields blank or fill them from **Example briefs**. The studio suggests relevant optional vocabulary packs as you work.
3. Use the suggested method for your purpose or pick any method under **Method**. Select **Generate names**.
4. To refine a batch, open **Advanced controls** and adjust the length, syllables, novelty, or other filters. Enable **Lock seed** to rerun the same seed. If nothing matches, relax a filter and generate again.

The studio advances an unchanged seed after a completed run, using suffixes such as `~1` and `~2`. A manually entered seed is used for the next run. The seed lock and the CLI use the supplied seed on each run. Reproducing a batch also requires the same app build, settings, corpora, lexical pack versions, and compatible Unicode segmentation. Generation and ranking changes across builds can change the results for a seed.

If you select **Markov**, the engine uses recognizable fragments from **Inspiration words**. Clear that field to train from the selected corpora alone. Use **Corpora → Disable all** to generate from the supplied inspiration alone. **Join by position** reserves room for the inspiration and each corpus part, shortening source material when the length limit is tight. This changes seeded joined Markov batches that use inspiration. For more room, raise **Maximum length** or include fewer corpora.

Markov gives a name an English pronunciation estimate when English training data supports its spelling. A mix can contain names with estimates and names with pronunciation unassessed. Set **Syllables** to **0** to include names without a count.

**Person** starts with Indian, American, and Spanish given-name lists. **Place** starts with cities, islands, and rivers. Both purposes preserve your explicit corpus choices and selected method. Their Markov batches in **Weighted** or **Append words** mode follow the number of name parts observed in the source lists. **Join by position** continues to use each joined part.

Open **History** above the results to review up to 20 completed batches in the same browser. Reopening a batch keeps your current brief and controls in place.

### Explore the Wordplay Lab

Open **Wordplay Lab**, choose a technique, and enter a few source words or a phrase. Try `camera, camaraderie` for **Cameraderie**, `art, smart` to expose the word inside **Smart**, or `Local Archive and Sync Toolkit` for **LAST**.

With Open English WordNet installed, **Double meaning** can find a related word whose two dictionary readings each match a cue in the brief. **Embedded word** can discover longer dictionary spellings from a short cue. With CMU Pronouncing Dictionary installed, use **Rhyming compound** for combinations such as **Night Light**, or **Phonetic substitution** to change a word while keeping the rest of a phrase. The Naming Metaphors pack adds the **Metaphor** technique for images such as **Inlay** from repair and reuse.

Download Open English WordNet for dictionary senses and the CMU Pronouncing Dictionary for homophones and rhymes. Both packs run offline once installed. Open a result’s details for its source words, dictionary definitions, or pronunciation evidence. Lab batches keep their own results and appear in the shared generation history. The Lab follows the Studio’s naming mode and filters. Lower the minimum length for short acronyms and clippings.

### Build a name from family names

Choose **Family Tree** under **What are you naming?** in Studio and enter up to 12 given names. Try `Marta, Elena` to get blends such as **Marlena** and **Martena**. Use the details panel to see the source names and fragments. Family Tree works offline and uses the Studio’s advanced filters and seed lock.

The Family Tree draft stays in this browser when you switch methods. Return to **Family Tree** to edit it.

### Generate from naming examples

Choose **Name DNA** under **Method** and enter at least two distinct examples in the same script. Try `Milo, Nico, Luca` for short, two-vowel-group names. Name DNA looks for typical lengths, word parts, recurring endings, and the positions of vowels and consonants in Latin spellings. When recombination yields too few candidates, it tries related Latin spellings or learns spelling transitions from your examples in other scripts. It still rejects near copies. With CMU Pronouncing Dictionary installed, it also checks recorded English stress where available.

Use **Style match** to try more varied spellings with **Flexible**, or emphasize the patterns in your examples with **Close**. **Balanced** is the default. Add **Names to avoid** in the same script to exclude close spellings and downrank distinctive patterns from that list.

Use **Naming profiles** to save both lists and the style setting. **Learn from recent favorites** is off by default. Turn it on to include up to six compatible Favorites. Name DNA drafts, profiles, and preferences stay in this browser. Use **Share results** to send the generated names.

### Explore another language or a metaphor

Choose **Meaning Discovery** in Studio to find words with recorded meanings. Select **Surprise me** for a seeded sample, or use a theme such as `river, current`. The built-in glossary covers English and a small selection of Hindi, Malayalam, and Sanskrit words. Install **Hindi and Malayalam Dictionary** in Corpora for 41,452 definitions with source links, recorded Latin spellings, and IPA where available. Open **Recorded meanings** in a result’s details to inspect the entries. Open English WordNet and World Loanword Vocabulary add other coverage. [Pack sources and licenses](docs/lexical-packs.md)

Install **World Loanword Vocabulary** from **Corpora**, choose a vocabulary language, then use **Linguistic roots** with a cue such as `light`. For Japanese, the pack offers **Hikari** in Latin spelling and **光** in original script when the length filter allows it. Candidate details show the paired spelling and any recorded borrowing. **Reading guide** shows mora divisions for supported Japanese forms, tone-number Pinyin for recorded Mandarin forms, and syllables and typical stress for regular Swahili forms.

Install **Naming Metaphors** and select **Wordplay** to explore analogies. Try `repair, reuse` for ideas such as **Inlay**.

For optional meaning-based ranking, download **English Semantic Model** or **Multilingual Semantic Model** in **Corpora → Lexical packs**, then select **Use local semantic ranking**. The multilingual model covers selected English, Hindi, and Malayalam words. Set **Semantic influence** in Studio’s **Advanced controls** to change its contribution. Open a result’s details to see its similarity score when available. Repeat a model-assisted batch with the same model version and preference.

### Generate from your own corpus

In Studio, pick one or more training lists and select **Generate from presets**. **All presets** lets you search by theme, preset name, or an exact training word. Select **Generate again** for another batch from the same lists or **Edit presets** to change the mix. For weights, custom lists, or inspiration words, use **Corpora → Name data presets** and choose **Use in Markov**.

To mix lists, select **Include** on several presets. Set weights to change their influence, or switch to **Append words** or **Join by position** from Studio’s **Advanced controls**. Use **Included only** to review the mix.

For Indian-style given names, select just **Indian given names** in Studio. The preset contains 939 Latin-script given names with language associations recorded in Wikidata. [Preset sources and selection](docs/name-data-presets.md#indian-given-names)

1. Open **Corpora** and enter a corpus name. Paste into **Training words** and select **Use these words**, or choose **Import file** for a TXT or CSV file. For a CSV table, choose the name column, check whether the first row contains headers, and review the preview before selecting **Import column**. Spaces within a name cell become underscores.
2. Use underscores to separate parts that should be learned independently. For example, enter `Mira_Voss, Noli_Ross, Tavi_Mora` to train first and last names separately.
3. In **Corpus combinations**, choose **Weighted** to set each corpus’s influence, **Append words** to pool entries, or **Join by position** to pair rows. Name and save the combination to load those lists, weights, and mix method again later.
4. In **Corpora**, select **Disable all** and turn on **Include** for your custom corpus. Return to **Studio**, select **Markov**, clear **Inspiration words**, and generate. Re-enabling a corpus restores its previous weight.

Use **Corpus to edit** to switch lists or start a new one. Each list keeps its draft when you switch views or refresh. **Use these words** applies the draft to generation. Explicit include and weight choices carry across naming modes. **Reset weights** restores the selected mode’s presets.

Editing the brief, generation settings, or training lists keeps the previous batch visible with a notice. Select **Generate names** to use your current selections. **Join by position** pairs rows up to the length of the shortest list and accepts up to eight name parts per joined row. Other methods can still use enabled corpora when checking novelty.

### Save and share a shortlist

- Bookmark a result to save it to **Favorites**. Create a project collection from **Saved names → New collection**, then open a result’s details to add it to that collection.
- Use the arrow on a result card to see its scores, preview its typography, or select **Generate variations**. Select **Back to results** to return to the original batch.
- In **Saved names**, select two to four names in a collection and choose **Compare names** to see their methods and scores side by side.
- Open **Export → Share results** for a link to the exact batch. Choose **Share configuration** to send the seed and settings that produced the displayed batch. Including its brief and inspiration words is optional.
- A configuration link opens a preview. Choose **Apply configuration** to replace the local generation settings, or **Keep my workspace** to return to your draft. Applying a configuration leaves imported corpora on this device and excludes them from the shared mix.
- Choose **Download TXT**, **Download CSV**, or **Download JSON** to save the results. **Export results and settings** includes the settings and any lexical pack versions used for that batch. Current batches can also include the custom corpora that produced the results.

### Explore a name’s relationships

Open a result’s details and choose **Semantic Explorer**. Follow a source word, dictionary relationship, metaphor, or sound match, or enter a word of your own. Use **Compare meanings by language** to see exact records, related spellings, accent-insensitive matches, and available pronunciation evidence. Try **Sayak** for the exact Hindi entry and a related Malayalam spelling. Built-in meanings work offline, and installed lexical packs add more definitions and links.

Choose **Name Genealogy** in the same dialog to follow a result’s parent and variations. Generate variations from a result to add branches. The browser keeps the links in your workspace and includes them in workspace backups. Clearing history keeps the ancestry of saved names. Names-only links include the displayed names.

### Use it offline

Open the app once while connected and wait for **Offline ready** in the header. You can then reload, generate names, and access saved collections offline in the same browser. Export a shortlist as a file to take it to another device.

Choose **Workspace backup** in the footer to download your settings, drafts, private lists, corpus combinations, Name DNA profiles, saved names, history, and installed lexical pack versions. On the receiving device, choose the file in the same dialog, review it, and select **Replace workspace**. The pack checklist shows matching versions you can download and flags versions that are unavailable in the current build. Reopen **Workspace backup** to finish the checklist later.

## Privacy and research

The browser stores settings, custom corpora, collections, and generation history in IndexedDB on this device. Names-only links include the displayed names. Configuration links include the seed, controls, and built-in corpus weights, with an option to add the brief and inspiration words. A custom corpus is only included when you explicitly export a current batch with settings. History keeps results and settings without copying custom corpus text. Use **History → Clear history** to remove stored batches.

Family names are kept in a separate local field. Source attributions can appear in saved details, history, and detailed export files. The names-only link contains the selected batch’s generated names.

In **Saved names**, select up to four candidates and open **Research shortlist**. Choose the .com registry, npm, GitHub repositories, GitHub profiles, or Bluesky and Mastodon. Review the queries, then choose **Check public records**. Missing records leave availability and trademark clearance unverified. [Shortlist research and source documentation](docs/shortlist-research.md)

Ranking scores are heuristics. English pronunciation estimates use dictionary evidence when available and English spelling patterns otherwise. Sourced forms outside that model can have a reading guide and an unassessed pronunciation score.

From a name’s details, open **Research this name → Social search** for public Bluesky and Mastodon.social results and direct links to X, TikTok, and Instagram. The in-app search sends the candidate’s displayed name when you select **Search public profiles**. Each provider reports its own result or error. Account availability remains unverified. [Bluesky actor search](https://docs.bsky.app/docs/api/app-bsky-actor-search-actors) · [Mastodon account search](https://docs.joinmastodon.org/methods/search/#v2)

**AI assist** supports OpenAI, Gemini, OpenAI-compatible endpoints, and Ollama. It sends the brief, inspiration words, mode, tone, and result count when you submit a request. The API key remains in memory while the dialog is open. Responses go through the studio’s filters and scoring locally.

## Build from source

Use Node.js 22.12 or later.

```sh
git clone https://github.com/subtlesayak/Nonameclature.git
cd Nonameclature
npm ci
npm run dev
```

Use `npm run build` and `npm run preview` to try the production service worker locally. The header shows **Offline ready** once the service worker has cached the app.

The production build writes the static generator guides and `sitemap.xml`. The guides open Studio with suggested settings that you can apply while keeping your drafts. After editing a guide’s title or description, run `npm run build:social-previews` with Chromium installed to refresh its sharing image.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The **Deploy Pages** workflow runs the full test suite and publishes `dist/` on pushes to `main`. Refresh the app online to load the latest published build. Offline refreshes use the last fully cached build. The production build uses relative asset URLs so it can run at a repository subpath.

## Command line

```sh
npm run cli -- --words "lens, sync, camera" --seed camera-11 --method blend --count 8 --json
```

Use `--brief`, `--mode`, or `--corpus` for more control. The CLI and browser share the TypeScript engine in `packages/core`.

For a CSV table, add `--csv-column 2` to train on its second column. Add `--csv-header` if the first row contains column names. `--corpus` by itself reads a flat word list.

Use `--method meaning` for a seeded discovery batch. Add `--meaning-language hi` or `--vocabulary-script native` to choose a language or spelling from the CLI’s built-in glossary.

`npm run cli -- --method family --family-names "Marta, Elena" --count 8` generates family-name blends locally.

## TypeScript engine

Run `npm run pack:engine` to build the standalone engine tarball. It includes ESM, TypeScript declarations, example programs, and attributed presets. The same engine powers Studio and the CLI. [Engine API and compatibility](packages/engine/README.md)

For an engine release, set the version in [the engine package manifest](packages/engine/package.json), run `npm run test:engine-package`, and pack the archive. Use `npm publish ./subtlesayak-nonameclature-engine-0.3.0.tgz --access public --dry-run` to inspect the archive for this version before publishing it under the maintainer's npm scope.

## Project notes and license

- [Take a blind naming review](https://subtlesayak.github.io/Nonameclature/review/)
- [Architecture and tests](docs/architecture.md)
- [Lexical packs and attribution](docs/lexical-packs.md)
- [Naming quality benchmark](docs/quality-benchmark.md)
- [Upstream fork and port audit](FORK_AUDIT.md)
- [Roadmap](ROADMAP.md)
- [License](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md)

The Markov engine builds on Sam Twidale’s MIT-licensed [markov-namegen-lib](https://github.com/Tw1ddle/markov-namegen-lib). The interface and bundled corpora were created separately. Each corpus has its own provenance and license record.
