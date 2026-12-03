import { readFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { indexablePages } from '../apps/web/landing-content.ts'

const output = new URL('../apps/web/public/previews/', import.meta.url)
const [serif, sans] = await Promise.all([
  readFile(new URL('../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2', import.meta.url)),
  readFile(new URL('../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2', import.meta.url)),
])
await mkdir(output, { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
    @font-face { font-family: Instrument; src: url(data:font/woff2;base64,${serif.toString('base64')}) }
    @font-face { font-family: Geist; src: url(data:font/woff2;base64,${sans.toString('base64')}); font-weight: 100 900 }
    * { box-sizing: border-box }
    body { margin: 0; background: #253c31; color: #f8f5e8; font: 26px/1.4 Geist, sans-serif }
    main { position: relative; display: grid; grid-template-rows: auto 1fr auto; gap: 20px; margin: 28px; padding: 43px 56px 48px;
      height: 574px; border: 1px solid #768a6d; border-radius: 28px; background: radial-gradient(ellipse at 110% 100%, #3c5742, #253c31 64%) }
    .brand { display: flex; align-items: center; gap: 14px; font-weight: 650; color: #d4e4a4 }
    .brand span { display: grid; place-items: center; width: 44px; height: 44px; border: 1px solid #a4b594; border-radius: 10px; font: 28px system-ui }
    h1 { align-self: center; max-width: 920px; margin: 0; font: 102px/.94 Instrument, Georgia, serif; letter-spacing: -3px; text-wrap: balance }
    p { max-width: 875px; margin: 0; padding-top: 21px; border-top: 1px solid #72886f; color: #e3e8d7 }
  </style></head><body><main><div class="brand"><span aria-hidden="true">⌘</span>Nonameclature</div><h1></h1><p></p></main></body></html>`)
  for (const { slug, title, description, image } of indexablePages) {
    await page.locator('h1').evaluate((node, heading) => { node.textContent = heading }, slug ? title : 'Naming Studio')
    await page.locator('p').evaluate((node, summary) => { node.textContent = summary }, description)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: fileURLToPath(new URL(image + '.png', output)) })
  }
} finally {
  await browser.close()
}
