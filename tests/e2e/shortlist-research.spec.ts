import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import type { Result } from '../../packages/core/index.ts'

async function openShortlist(page: Page) {
  const items: Result[] = ['Lens Sync', 'Meadow'].map(name => ({
    name, explanation: 'Shortlist fixture', method: 'blend', sources: ['private prompt'], score: 70,
    scores: { relevance: 70, pronunciation: 70, novelty: 70, brevity: 70, memorability: 70 },
  }))
  await page.goto('/')
  await expect(page.getByText('Offline ready', { exact: true })).toBeVisible()
  await page.evaluate(items => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('nonameclature', 1)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('workspace', 'readwrite')
      tx.objectStore('workspace').put(JSON.stringify({ state: {
        settings: { brief: 'Private brief', words: 'private prompt' },
        collections: [{ id: 'favorites', name: 'Favorites', items }],
      } }), 'studio-v1')
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => reject(tx.error)
    }
    request.onerror = () => reject(request.error)
  }), items)
  await page.reload()
  await page.getByRole('button', { name: 'Saved names', exact: true }).click()
  const open = page.getByRole('button', { name: 'Research shortlist', exact: true })
  await expect(open).toBeDisabled()
  for (const { name } of items) await page.getByRole('checkbox', { name: 'Select ' + name, exact: true }).check()
  await open.click()
  return page.getByRole('dialog', { name: 'Research shortlist' })
}

test('previews an opt-in shortlist and reports distinct public record results and failures', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  const lookups: string[] = []
  await page.route(/^https:\/\/(rdap\.verisign\.com|registry\.npmjs\.org|api\.github\.com|public\.api\.bsky\.app|mastodon\.social)\//u, async route => {
    const request = route.request()
    const url = new URL(request.url())
    expect(request.method()).toBe('GET')
    expect(request.postData()).toBeNull()
    expect(request.headers().authorization).toBeUndefined()
    expect(request.headers().referer).toBeUndefined()
    expect(decodeURIComponent(url.href)).not.toMatch(/private brief|private prompt/i)
    lookups.push(url.hostname)
    const lens = /lens/iu.test(url.href)
    if (url.hostname === 'rdap.verisign.com') {
      return route.fulfill(lens ? { json: { objectClassName: 'domain', ldhName: 'LENSSYNC.COM' } } : { status: 404 })
    }
    if (url.hostname === 'registry.npmjs.org') {
      return route.fulfill(lens ? { json: { name: 'lens-sync', versions: { '1.0.0': {} } } } : { status: 404, json: { error: 'Not found' } })
    }
    if (url.pathname === '/search/repositories') {
      return route.fulfill({ json: lens ? {
        items: [{ name: 'LensSync', full_name: 'example/LensSync', html_url: 'https://github.com/example/LensSync' }],
        incomplete_results: false, total_count: 1,
      } : { items: [], incomplete_results: true, total_count: 90 } })
    }
    if (url.pathname.startsWith('/users/')) return route.fulfill(lens ? { status: 404 } : { json: { login: 'meadow' } })
    if (url.hostname === 'public.api.bsky.app') {
      return route.fulfill({ json: { actors: lens ? [{ handle: 'lenssync.bsky.social', did: 'did:plc:fixture' }] : [] } })
    }
    return route.fulfill({ status: 503 })
  })
  const dialog = await openShortlist(page)
  const run = dialog.getByRole('button', { name: 'Check public records' })
  await expect(run).toBeDisabled()
  for (const label of ['.com registry', 'npm registry', 'GitHub repositories', 'GitHub profiles', 'Bluesky and Mastodon']) {
    await dialog.getByRole('checkbox', { name: label, exact: true }).check()
  }
  const lens = dialog.getByRole('article', { name: 'Lens Sync', exact: true })
  await expect(lens.getByText('lenssync.com', { exact: true })).toBeVisible()
  await expect(lens.getByText('lens-sync', { exact: true })).toBeVisible()
  expect(lookups).toEqual([])

  await context.setOffline(true)
  await expect(run).toBeDisabled()
  await expect(dialog.getByText('Connect to the internet to run these checks.')).toBeVisible()
  await context.setOffline(false)
  await run.click()
  await expect(dialog.getByRole('status')).toHaveText('Public record checks finished.')
  await expect(lens.getByText('Registered', { exact: true })).toBeVisible()
  await expect(lens.getByText('Public npm package found', { exact: true })).toBeVisible()
  await expect(lens.getByText('Exact matches', { exact: true })).toBeVisible()
  await expect(lens.getByText('No public profile found', { exact: true })).toBeVisible()
  await expect(lens.getByRole('link', { name: '@lenssync.bsky.social', exact: true })).toBeVisible()
  await expect(lens.getByText('Unavailable', { exact: true })).toBeVisible()
  const meadow = dialog.getByRole('article', { name: 'Meadow', exact: true })
  for (const status of ['No registration record', 'No public npm record', 'Unknown', 'Public profile found', 'No public profiles returned']) {
    await expect(meadow.getByText(status, { exact: true })).toBeVisible()
  }
  expect(lookups).toHaveLength(12)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  expect(await dialog.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(await dialog.evaluate(element => element.clientWidth))
  const { violations } = await new AxeBuilder({ page }).include('dialog').analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes.map(node => node.target)])).toEqual([])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Research shortlist', exact: true })).toBeFocused()
})

test('stops queued lookups and starts a fresh checklist on reopening', async ({ page }) => {
  const requests: string[] = []
  let release: () => void = () => {}
  const held = new Promise<void>(resolve => { release = resolve })
  await page.route('https://registry.npmjs.org/**', async route => {
    requests.push(new URL(route.request().url()).pathname)
    if (requests.length === 1) await held
    await route.fulfill({ status: 404, json: { error: 'Not found' } }).catch(() => undefined)
  })
  const dialog = await openShortlist(page)
  const run = dialog.getByRole('button', { name: 'Check public records' })
  await dialog.getByRole('checkbox', { name: 'npm registry' }).check()
  await run.click()
  await expect.poll(() => requests).toEqual(['/lens-sync'])
  await dialog.getByRole('button', { name: 'Stop checks' }).click()
  await expect(dialog.getByRole('status')).toHaveText('Public record checks stopped.')
  release()
  await run.click()
  await expect(dialog.getByRole('status')).toHaveText('Public record checks finished.')
  expect(requests).toEqual(['/lens-sync', '/lens-sync', '/meadow'])
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Research shortlist', exact: true }).click()
  await expect(dialog.getByRole('checkbox', { name: 'npm registry' })).not.toBeChecked()
  await expect(dialog.getByText('No public npm record', { exact: true })).toHaveCount(0)
  expect(requests).toHaveLength(3)
})
