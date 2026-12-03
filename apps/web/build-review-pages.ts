import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

type Trial = {
  id: string; brief: string; words: string; language: string; wordplay: boolean; style?: true
  lists: { id: string; names: string[] }[]
}
type Review = { slug: string; title: string; packet: string; trials: Trial[] }

export function buildReviewPages(outDir: string) {
  const files = new URL('../../benchmarks/', import.meta.url)
  const reviews = JSON.parse(readFileSync(new URL('public-review-packets.json', files), 'utf8')) as Review[]
  const template = readFileSync(new URL('human-review.html', files), 'utf8')
  const reviewRoot = resolve(outDir, 'review')
  for (const { slug, packet, trials } of reviews) {
    if (!/^[a-z][a-z-]+$/.test(slug)) throw Error(`Invalid public review route: ${slug}`)
    const data = JSON.stringify({ packet, trials: trials.map(({ id, brief, words, language, wordplay, style, lists }) => ({
      id, brief, words, language, wordplay, style, lists: lists.map(({ id, names }) => ({ id, names })),
    })) }).replace(/</g, '\\u003c')
    const directory = resolve(reviewRoot, slug)
    mkdirSync(directory, { recursive: true })
    writeFileSync(resolve(directory, 'index.html'), template
      .replace('{"packet":"","trials":[]}', () => data)
      .replace('<!-- review-index-link -->', '<p><a href="../">All blind reviews</a></p>'))
  }

  const reviewLinks = reviews.map(({ slug, title, trials }) => {
    const label = title.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    return `        <li><a href="./${slug}/">${label}</a><p>${trials.length} paired briefs</p></li>`
  }).join('\n')
  writeFileSync(resolve(reviewRoot, 'index.html'), `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="#253c31">
    <title>Blind naming reviews | Nonameclature</title>
    <link rel="icon" href="../icon-192.png" type="image/png">
    <link rel="stylesheet" href="../landing.css">
  </head>
  <body>
    <header class="bar">
      <div class="wrap bar-inner">
        <a class="brand" href="../"><span aria-hidden="true">⌘</span>Nonameclature</a>
      </div>
    </header>
    <main class="wrap">
      <div class="hero">
        <h1>Blind naming reviews</h1>
        <p>Choose a review and rate two anonymous lists of names for each brief.</p>
      </div>
      <ul class="guide-list">
${reviewLinks}
      </ul>
      <p>Finish both lists for any brief to download your ratings. Share the JSON file with the person who invited you. To continue later, reopen the form in the same browser with the same reviewer code.</p>
    </main>
  </body>
</html>
`)
}
