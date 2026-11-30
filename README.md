# Nonameclature

A local-first naming studio for brands, projects, usernames, characters, and fictional worlds.

[Open Nonameclature on GitHub Pages](https://subtlesayak.github.io/Nonameclature/)

## About

Start with a short brief and a few inspiration words. Nonameclature can blend them, build names from sounds or linguistic roots, or learn spelling patterns from a corpus. Use Hybrid for a mixed batch or pick a single method to explore a direction.

The studio runs in the browser. Generation, ranking, and saved collections work offline after the first successful load.

## What’s in v0.2

- **Six generation methods.** Markov chains, portmanteaus, phonetics, syllables, linguistic roots, and wordplay.
- **Weighted and multipart corpora.** Mix built-in word lists or import your own. Use underscores in training rows, such as `Mira_Voss`, to train each part separately and recombine the results.
- **Repeatable batches.** Set a seed, adjust the Markov model, and filter by length, syllables, text, regular expression, similarity, or novelty.
- **A workspace for shortlisting.** Save favorites in project collections, preview type, hear names with an installed local voice, and generate variations.
- **Sharing and exports.** Share the exact names in a batch or send a separate configuration link. Download TXT, CSV, results JSON, or a workspace file that includes the settings and custom corpus.

## First use

1. Choose **Brand**, **Project**, **Username**, or **Fantasy**.
2. Describe what you’re naming, add inspiration words, and select **Generate names**.
3. Open a result to inspect its score or generate variations. Bookmark the options you want to keep.
4. Open **Corpora** to add training words, or **Advanced controls** to change the seed, model, filters, and ranking weights.

A seed reproduces a batch with the same app version, settings, corpora, and compatible Unicode segmentation. The v0.2 changes to multipart generation and novelty sampling can change batches made with older builds.

## Privacy and research

The browser stores settings, custom corpora, and collections in IndexedDB on this device. Names-only links include the displayed names. Configuration links include the seed, controls, and built-in corpus weights, with an option to add the brief and inspiration words. Custom corpora are included only when you explicitly export the workspace file.

Optional research checks report records from the .com registry, public GitHub repositories, and GitHub profiles. The app also links to official trademark search tools. A missing record does not establish availability or clearance. Ranking scores are heuristics. Pronounceability and syllable estimates use Latin-script spelling patterns.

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

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The **Deploy Pages** workflow publishes `dist/` from `main`. The production build uses relative asset URLs so it can run at a repository subpath.

## Command line

```sh
npm run cli -- --words "lens, sync, camera" --seed camera-11 --method blend --count 8 --json
```

Use `--brief`, `--mode`, or `--corpus` for more control. The CLI and browser share the TypeScript engine in `packages/core`.

## Project notes and license

- [Architecture and tests](docs/architecture.md)
- [Upstream fork and port audit](FORK_AUDIT.md)
- [Roadmap](ROADMAP.md)
- [License](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md)

The Markov engine builds on Sam Twidale’s MIT-licensed [markov-namegen-lib](https://github.com/Tw1ddle/markov-namegen-lib). The interface and bundled corpora were created separately. Each corpus has its own provenance and license record.
