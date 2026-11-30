# Nonameclature

- Run `npm test`, `npm run build`, and `npm run test:e2e` for changes to the generation or workspace flow.
- Keep the generation package independent of DOM and network APIs. Browser-only integration belongs under `apps/web`.
- Preserve seeded output for identical settings within a release. Document intentional changes to generation or ranking behavior.
- Record provenance and a license for every bundled dataset. Keep user corpora out of network requests and shared URLs.
- Keep optional lookup results distinct from availability claims. Test external calls with fixtures.
