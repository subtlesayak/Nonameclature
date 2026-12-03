import { readFile, readdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

const packet = { packet: 'synthetic-resume-test', trials: [
  { id: 'first', brief: 'A name for a park', words: '', language: 'en', wordplay: false, lists: [
    { id: 'a', names: ['Fern', 'Cedar'] }, { id: 'b', names: ['Arbor', 'Alder'] },
  ] },
  { id: 'second', brief: 'A name for a river', words: '', language: 'en', wordplay: false, lists: [
    { id: 'empty-a', names: [] }, { id: 'empty-b', names: [] },
  ] },
] }

async function fixture(path: string) {
  const template = await readFile(new URL('../../benchmarks/human-review.html', import.meta.url), 'utf8')
  await writeFile(path, template.replace('{"packet":"","trials":[]}', JSON.stringify(packet)))
  return pathToFileURL(path).href
}

async function start(page: Page, code?: string) {
  if (code) await page.getByLabel('Reviewer code').fill(code)
  await page.getByRole('button', { name: 'Start or resume review' }).click()
}

async function rateList(page: Page, level: string) {
  for (const choice of await page.locator('select').all()) await choice.selectOption(level)
  await page.getByRole('button', { name: 'Continue to recall' }).click()
}

test('resumes a saved offline review without mixing reviewers or skipping recall', async ({ context, page }, info) => {
  const url = await fixture(info.outputPath('review.html'))
  await page.setViewportSize({ width: 320, height: 720 })
  await context.setOffline(true)
  await page.goto(url)
  await start(page, 'synthetic-reviewer')
  const firstNames = await page.getByRole('listitem').allTextContents()
  expect(firstNames).toHaveLength(2)
  await rateList(page, '3')
  await page.getByLabel('Names you remember').fill(firstNames[0])
  await page.getByRole('button', { name: 'Save and continue' }).click()
  const secondNames = await page.getByRole('listitem').allTextContents()
  await rateList(page, '2')
  await expect(page.getByRole('heading', { name: 'Recall the names' })).toBeFocused()

  const other = await context.newPage()
  await other.goto(url)
  await start(other, 'synthetic-other')
  await expect(other.getByRole('heading', { name: 'Brief 1 of 2 · List 1' })).toBeFocused()
  await other.close()

  await page.reload()
  await expect(page.getByLabel('Reviewer code')).toHaveValue('synthetic-other')
  await start(page, 'synthetic-reviewer')
  await expect(page.getByRole('heading', { name: 'Brief 1 of 2 · List 2' })).toBeFocused()
  await expect(page.getByRole('listitem')).toHaveText(secondNames)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await rateList(page, '4')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.reload()
  await expect(page.getByLabel('Reviewer code')).toHaveValue('synthetic-reviewer')
  await start(page)
  await expect(page.getByRole('heading', { name: 'Brief 2 of 2 · List 2' })).toBeFocused()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Review ready to download' })).toBeFocused()

  await page.reload()
  await start(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download ratings', exact: true }).click()
  const file = await download
  const firstId = packet.trials[0].lists.find(list => list.names[0] === firstNames[0])!.id
  const secondId = packet.trials[0].lists.find(list => list.id !== firstId)!.id
  expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toEqual({ format: 1, packet: packet.packet,
    reviewer: 'synthetic-reviewer', ratings: {
      [firstId]: { relevance: 3, pronunciation: 3, diversity: 3, wordplay: null, recall: [firstNames[0]] },
      [secondId]: { relevance: 4, pronunciation: 4, diversity: 4, wordplay: null, recall: [] },
    } })
})

test('can finish and download a review when document storage is unavailable', async ({ page }, info) => {
  const url = await fixture(info.outputPath('review.html'))
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () { throw new DOMException('Blocked', 'SecurityError') }
  })
  await page.goto(url)
  await start(page, 'synthetic-storage-blocked')
  await expect(page.getByRole('status')).toHaveText(/could not save progress/)
  for (let list = 0; list < 2; list++) {
    await rateList(page, '2')
    await page.getByRole('button', { name: 'Save and continue' }).click()
  }
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download ratings', exact: true }).click()
  expect((await download).suggestedFilename()).toBe('nonameclature-review-synthetic-resume-test-synthetic-storage-blocked.json')
})

test('publishes anonymous review forms and resumes a hosted review offline', async ({ page, context, request }) => {
  const routes = ['general', 'vocabulary', 'style', 'pronunciation']
  const root = new URL('../../dist/review/', import.meta.url)
  expect((await readdir(root)).sort()).toEqual([...routes, 'index.html'].sort())
  const sitemap = await request.get('/sitemap.xml')
  expect(await sitemap.text()).not.toContain('/review/')
  for (const route of routes) {
    expect(await readdir(new URL(route + '/', root))).toEqual(['index.html'])
    const response = await request.get(`/review/${route}/`)
    expect(response.ok()).toBe(true)
    const html = await response.text()
    expect(html).toContain('<meta name="robots" content="noindex">')
    const data = JSON.parse(html.match(/<script id="packet" type="application\/json">([^<]+)<\/script>/)![1])
    expect(Object.keys(data).sort()).toEqual(['packet', 'trials'])
    expect(data.packet).toMatch(/^[a-f0-9]{16}$/)
    for (const trial of data.trials) {
      expect(Object.keys(trial).sort()).toEqual(['brief', 'id', 'language', 'lists', 'wordplay', 'words', ...(trial.style ? ['style'] : [])].sort())
      for (const list of trial.lists) expect(Object.keys(list).sort()).toEqual(['id', 'names'])
    }
  }

  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')
  await expect(page.getByText('Offline ready', { exact: true })).toBeVisible()
  await context.setOffline(true)
  await page.goto('/review/')
  await expect(page.getByRole('heading', { name: 'Blind naming reviews' })).toBeVisible()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  await page.getByRole('link', { name: 'Spelling and pronunciation' }).click()
  await start(page, 'synthetic-public-review')
  await rateList(page, '2')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await page.reload()
  await start(page)
  await expect(page.getByRole('heading', { name: 'Brief 1 of 2 · List 2' })).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
