# Architecture

| Location | Responsibility |
| --- | --- |
| `packages/core` | Framework-independent generation, corpus mixing, grapheme-aware filters, mutation, deterministic sampling, and ranking |
| `packages/datasets` | Built-in provenance, import validation, and preset weights |
| `packages/lexical` | Source-attributed lexicon, typed semantic relations, pronunciation and sound indexes |
| `packages/integrations` | Optional AI, registration, public profile and repository search, and trademark links |
| `packages/cli` | Local command-line entry point |
| `apps/web` | React UI with a Vite build, Tailwind CSS, Zustand state, IndexedDB, Web Workers, and a service worker |

The Markov implementation trains a frequency map per grapheme context, mixes corpora where their contexts overlap, and compiles sorted cumulative distributions. Binary search samples each distribution. An additive prior can sample uniformly from the model alphabet. Backoff only applies to missing contexts. A sampled end token terminates the current part. Training rows separated by underscores create independent models per position. Their sampled parts share a total grapheme budget. The engine bounds attempts and tokens so a cyclic chain or unsatisfiable filter cannot loop indefinitely. The web UI reuses its generation worker across completed requests. The worker caches up to three models using the exact training words, weights, and model parameters. Cancellation and timing out terminate the worker and release those caches.

The procedural engines use source fragments in different ways. Portmanteaux blend recognizable sounds or cuts. Phonetics assemble onset, nucleus, and coda patterns. The syllable engine extracts reusable fragments from the active vocabulary. The starter roots and associations cover common topics. The optional lexical indexes supply sense relationships and dictionary pronunciations. The worker decodes installed packs when their versions or hashes change. The brief's local semantic analysis uses those tags and spelling similarity. Ranking and variants are heuristic.

During generation, the worker sends ranked snapshots of the accepted pool at bounded intervals. The final sort uses the full pool and the same seeded sampling as a run without previews. Only completed batches can be saved, exported, or recorded in history. An unlocked Studio run advances the unchanged seed after the previous run completes. Locking the seed keeps it fixed. Automatic previews and shared configurations use their supplied seed directly, as does the CLI. History stores up to 20 completed explicit generations with applied settings, results, and installed lexical pack versions. Variations have a separate result view that keeps the source batch accessible.

The browser stores settings, imports, and collections in IndexedDB. It uses an in-memory fallback if persistent storage is blocked and shows an export reminder. AI credentials never enter the workspace store. Share links use URL fragments, which are not sent with HTTP requests. The routerless app supports a relative Pages base. In production, a build step hashes the content of every static asset to version the precache. A new service worker activates after its complete cache is ready and retains versioned assets from the preceding build for open tabs. The header offers **Reload to update** when an open page gets a new controller. A failed or interrupted install leaves the prior service worker available. The service worker only intercepts requests within its own same-origin scope.

## Verification

Vitest covers end-of-word behavior, cyclic chains, weighted ratios, Unicode, position joins, multipart names, seed reproducibility, cancellation, all procedural engines, ranking and filtering, corpus import, and optional adapter handling. Playwright covers generation, favorites and collections, export, corpus import, configuration and batch links, persistence, narrow-screen keyboard access, accessibility rules, optional lookup status, and generation after an offline reload. Network results in tests are fixtures. Real AI queries require the user's provider configuration and consent through the dialog.

Supported targets are current browsers with Web Workers and Intl.Segmenter. Service workers require a secure context or localhost. Installed system voices and Unicode fonts vary by device.
