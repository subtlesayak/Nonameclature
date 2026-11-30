# Nonameclature

Nonameclature is a local-first naming studio for brands, projects, usernames, characters, and fictional worlds. It combines a TypeScript port of the MIT-licensed Markov engine with five other procedural approaches. The studio works without an account or API key.

## Run locally

Use Node 22.12 or later.

```sh
npm ci
npm run dev
```

To test installation and offline use, build the production version with `npm run build` and open the local URL printed by `npm run preview`. The service worker precaches the production bundle and its Web Worker on the first successful visit. The header shows when the offline cache is ready. Install the app from a browser that supports web app installation.

## Generate, collect, and share

1. Choose a naming mode, enter a brief and inspiration words, and generate a batch. Hybrid uses several procedural engines. The Method menu runs one engine at a time.
2. Open a result to see where it came from, inspect its heuristic scores, preview typography, hear it with an installed local voice, or generate variants. Save favorites directly from a card and add names to project collections from their details.
3. Open **Advanced controls** to set a seed, length limits, prefixes and suffixes, required and excluded text, a regex, a similarity target, estimated syllable count, model order, smoothing, time limit, or ranking weights.
4. Use **Corpora** to change built-in dataset weights and paste or import custom words. Append combines word lists. Join pairs rows up to the size of the shortest list. Enter multipart names with underscores, such as `Mira_Voss`, to train separate models for each part. Weighted mode mixes each corpus's transition probabilities where it has evidence.
5. Export plain text, CSV, results JSON, or a workspace JSON with settings and its local corpus. **Share results** copies a link with the exact names in the current batch. **Share configuration** includes the seed, controls, and built-in corpus weights, with an option to include the brief and inspiration. Links keep custom corpora on your device.

A seed reproduces the batch with the same app version, settings, corpora, and compatible Unicode segmentation data. Version 0.2 restored positional generation and updated novelty sampling, which can change batches from version 0.1. Restrictive filters, small corpora, or time limits may yield fewer names. A similarity target sorts eligible candidates by normalized edit distance. The novelty check rejects exact corpus matches above a zero threshold and estimates near matches from a bounded sample spread across the corpus. Latin-script pronounceability and syllable estimates use spelling heuristics. Other scripts receive a neutral pronounceability score and have an unknown syllable count.

## Research and AI

Generating, ranking, mutating, and saving names runs on this device. The workspace is saved in IndexedDB and tied to the site's origin. Optional searches can send a candidate to GitHub or the .com registry. Trademark and additional username links open official or public search pages. Search responses report what the service returned. A missing record does not establish availability or trademark clearance.

AI suggestions are opt-in. The dialog supports OpenAI, Gemini, OpenAI-compatible endpoints, and Ollama when the chosen host allows browser requests. The request sends the brief, inspiration words, mode, tone, and requested count. The custom corpus and collections stay local. The key remains in memory while the dialog is open. Responses go through local constraints and scoring.

## Command line and library

```sh
npm run cli -- --words "lens, sync, camera" --seed camera-11 --method blend --count 8 --json
```

Other options include `--brief`, `--mode`, and `--corpus`. The CLI and UI share the same TypeScript engine. Library consumers in this checkout can import `generate`, `trainMarkov`, `sanitizeSettings`, and `variants` from `packages/core/index.ts`.

## Verify and deploy

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

`dist/` is the deployable static site. The relative asset URLs support a repository subpath. On GitHub, select **Settings → Pages → GitHub Actions**, then manually dispatch the **Deploy Pages** workflow. GitHub's [Pages plan requirements](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) apply to private repositories.

- [Fork audit](FORK_AUDIT.md) records the upstream snapshots, exact branch differences, and related implementations.
- [Architecture and verification](docs/architecture.md) explains data flow, boundaries, and tests.
- [Third-party notices](THIRD_PARTY_NOTICES.md) records the engine and font licenses.
