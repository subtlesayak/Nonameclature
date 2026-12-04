import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { openNameBrief } from './studio-helpers.ts'

const site = 'https://subtlesayak.github.io/Nonameclature/'

test('publishes a crawlable directory, distinct metadata, a sitemap, and social cards', async ({ baseURL, browser, request }) => {
  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.ok()).toBe(true)
  const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])
  expect(urls).toHaveLength(13)
  expect(urls).toContain(site)
  expect(urls).toContain(site + 'family-name-generator/')
  expect(urls).toContain(site + 'person-name-generator/')
  expect(urls).toContain(site + 'place-name-generator/')
  expect(urls).toContain(site + 'generators/')
  const metadata = await Promise.all(urls.map(async url => {
    expect(url.startsWith(site)).toBe(true)
    const response = await request.get('/' + url.slice(site.length))
    expect(response.ok()).toBe(true)
    const html = await response.text()
    expect(html).toContain(`<link rel="canonical" href="${url}">`)
    expect(html).toContain(`<meta property="og:url" content="${url}">`)
    if (url !== site) expect(html).toMatch(/<h1>.+<\/h1>/)
    const description = html.match(/<meta name="description" content="([^"]+)">/)?.[1]
    expect(description).toBeTruthy()
    expect(html).toContain(`<meta property="og:description" content="${description}">`)
    const preview = html.match(/<meta property="og:image" content="([^"]+)">/)?.[1] ?? ''
    expect(preview.startsWith(site + 'previews/')).toBe(true)
    const image = await request.get('/' + preview.slice(site.length))
    expect(image.ok()).toBe(true)
    expect(image.headers()['content-type']).toContain('image/png')
    const data = await image.body()
    expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([1200, 630])
    return { description, preview }
  }))
  expect(new Set(metadata.map(item => item.description)).size).toBe(urls.length)
  expect(new Set(metadata.map(item => item.preview)).size).toBe(urls.length)

  const page = await browser.newPage({ baseURL, javaScriptEnabled: false })
  try {
    await page.goto('/generators/')
    await expect(page.getByRole('heading', { name: 'Name Generators' })).toBeVisible()
    await page.getByRole('link', { name: 'Family Tree Name Generator' }).click()
    await expect(page.getByRole('heading', { name: 'How to use it' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open in Studio' })).toHaveAttribute('href', '../?start=family-name-generator')
  } finally {
    await page.close()
  }
})

test('opens a mobile guide offline and applies settings while keeping private drafts', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')
  await openNameBrief(page)
  await expect(page.getByText('Offline ready', { exact: true })).toBeVisible()
  const method = page.getByLabel('Method', { exact: true })
  const brief = page.getByLabel('Describe it (optional)')
  const inspiration = page.getByLabel('Inspiration words (optional)')
  const familyNames = page.getByLabel('Family names')
  const exampleNames = page.getByLabel('Example names', { exact: true })
  await brief.fill('A private photography tool')
  await inspiration.fill('iris, lens, light')
  await page.getByRole('button', { name: 'Family Tree', exact: true }).click()
  await familyNames.fill('Marta, Elena')
  await method.selectOption('dna')
  await exampleNames.fill('Milo, Nico, Luca')
  await method.selectOption('hybrid')
  await context.setOffline(true)

  await page.getByRole('link', { name: 'Name generators', exact: true }).click()
  await page.getByRole('link', { name: 'Family Tree Name Generator' }).click()
  await expect(page.getByRole('heading', { name: 'Family Tree Name Generator' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations).toEqual([])

  await page.getByRole('link', { name: 'Open in Studio' }).click()
  await expect(page).toHaveURL(/\?start=family-name-generator$/)
  await page.getByRole('button', { name: 'Keep my workspace' }).click()
  await expect(method).toHaveValue('hybrid')
  await expect(brief).toHaveValue('A private photography tool')

  await page.goto('/family-name-generator/index.html')
  await page.getByRole('link', { name: 'Open in Studio' }).click()
  await page.getByRole('button', { name: 'Use these settings' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Name brief' })).toBeFocused()
  await expect(method).toHaveValue('family')
  await expect(familyNames).toHaveValue('Marta, Elena')
  await method.selectOption('dna')
  await expect(exampleNames).toHaveValue('Milo, Nico, Luca')
  await expect(brief).toHaveValue('A private photography tool')
  await expect(inspiration).toHaveValue('iris, lens, light')
})

test('opens the username purpose and its suggested method together and links to Wordplay Lab', async ({ page }) => {
  await page.goto('/username-generator/')
  await page.getByRole('link', { name: 'Open in Studio' }).click()
  await page.getByRole('button', { name: 'Use these settings' }).click()
  await expect(page.getByRole('button', { name: 'Username', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Method', { exact: true })).toHaveValue('blend')

  await page.goto('/wordplay-lab/')
  await page.getByRole('link', { name: 'Open in Studio' }).click()
  await page.getByRole('button', { name: 'Open Wordplay Lab' }).click()
  await expect(page.getByRole('heading', { name: 'Wordplay Lab', exact: true })).toBeVisible()
})
