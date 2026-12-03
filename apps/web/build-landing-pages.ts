import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { canonical, directory, guidePages, indexablePages, publicSite } from './landing-content.ts'
import { studioStarters } from './src/studio-starters.ts'

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escape = (value: string) => value.replace(/[&<>"']/g, character => escapes[character])
type Page = typeof indexablePages[number]
type Guide = typeof guidePages[number]

export function metadataHead(page: Page) {
  const title = page.slug ? `${page.title} | Nonameclature` : page.title
  const url = canonical(page)
  const image = new URL(`previews/${page.image}.png`, publicSite).href
  const tags = [
    ['name', 'description', page.description],
    ['property', 'og:type', 'website'], ['property', 'og:site_name', 'Nonameclature'],
    ['property', 'og:title', title], ['property', 'og:description', page.description], ['property', 'og:url', url],
    ['property', 'og:image', image], ['property', 'og:image:type', 'image/png'],
    ['property', 'og:image:width', '1200'], ['property', 'og:image:height', '630'],
    ['property', 'og:image:alt', title],
    ['name', 'twitter:card', 'summary_large_image'],
  ]
  return [`<title>${escape(title)}</title>`, `<link rel="canonical" href="${escape(url)}">`,
    ...tags.map(([attribute, key, value]) => `<meta ${attribute}="${key}" content="${escape(value)}">`)].join('\n    ')
}

function pageDocument(page: Page, content: string) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#253c31">
    ${metadataHead(page)}
    <link rel="icon" href="../icon-192.png" type="image/png">
    <link rel="stylesheet" href="../landing.css">
  </head>
  <body>
    <a class="skip" href="#main">Skip to content</a>
    <header class="bar">
      <div class="wrap bar-inner">
        <a class="brand" href="../"><span aria-hidden="true">⌘</span>Nonameclature</a>
        <nav aria-label="Main navigation">
          <a href="../generators/"${page.slug === directory.slug ? ' aria-current="page"' : ''}>Generators</a>
          <a href="../?view=help">Help</a>
        </nav>
      </div>
    </header>
    <main class="wrap" id="main" tabindex="-1">
      <div class="hero">
        <h1>${escape(page.title)}</h1>
        <p>${escape(page.description)}</p>
        ${page.slug === directory.slug ? '' : `<a class="action" href="../?start=${page.slug}">Open in Studio</a>`}
      </div>
      ${content}
    </main>
    <footer class="wrap footer">Generation runs on this device.</footer>
  </body>
</html>
`
}

function guideDocument(page: Guide) {
  return pageDocument(page, `<div class="guide-body">
        <section aria-labelledby="steps">
          <h2 id="steps">How to use it</h2>
          <ol>${page.steps.map(step => `<li>${escape(step)}</li>`).join('')}</ol>
        </section>
        <nav class="related" aria-labelledby="related">
          <h2 id="related">Related generators</h2>
          <ul>${page.related.map(slug => `<li><a href="../${slug}/">${escape(studioStarters[slug].label)}</a></li>`).join('')}</ul>
        </nav>
      </div>`)
}

export function buildLandingPages(outDir: string) {
  for (const page of indexablePages) {
    const image = resolve(outDir, 'previews', page.image + '.png')
    const header = readFileSync(image).subarray(0, 24)
    if (header.toString('hex', 0, 8) !== '89504e470d0a1a0a' || header.readUInt32BE(16) !== 1200 || header.readUInt32BE(20) !== 630) {
      throw new Error(`Expected a 1200 × 630 PNG at ${image}`)
    }
  }
  for (const page of guidePages) {
    const destination = resolve(outDir, page.slug)
    mkdirSync(destination, { recursive: true })
    writeFileSync(resolve(destination, 'index.html'), guideDocument(page))
  }
  const directoryPath = resolve(outDir, directory.slug)
  mkdirSync(directoryPath, { recursive: true })
  writeFileSync(resolve(directoryPath, 'index.html'), pageDocument(directory,
    `<ul class="guide-list">${guidePages.map(page => `<li><a href="../${page.slug}/">${escape(page.title)}</a><p>${escape(page.description)}</p></li>`).join('')}</ul>`))
  writeFileSync(resolve(outDir, 'sitemap.xml'), ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...indexablePages.map(page => `  <url><loc>${escape(canonical(page))}</loc></url>`), '</urlset>', ''].join('\n'))

  const assets = readdirSync(resolve(outDir, 'assets'))
  function font(family: string, prefix: string, weight: string) {
    const file = assets.find(name => name.startsWith(prefix) && name.endsWith('.woff2'))
    if (!file) throw new Error(`Missing built font for ${family}`)
    return `@font-face { font-family: ${family}; src: url(./assets/${file}) format('woff2'); font-weight: ${weight}; font-display: swap; }\n`
  }
  const fonts = font('Geist', 'geist-latin-wght-normal-', '100 900')
    + font('Instrument Serif', 'instrument-serif-latin-400-normal-', '400')
  writeFileSync(resolve(outDir, 'landing.css'), fonts + readFileSync(new URL('./landing.css', import.meta.url), 'utf8'))
}
