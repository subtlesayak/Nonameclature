import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { openNameBrief } from './studio-helpers.ts'

test('migrates saved work and merges simultaneous edits from two open tabs', async ({ page, context }) => {
  await page.goto('/')
  await openNameBrief(page)
  await expect(page.locator('.name-card').first()).toBeVisible()
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('nonameclature', 1)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('workspace', 'readwrite')
      tx.objectStore('workspace').put(JSON.stringify({ state: {
        settings: { brief: 'A legacy workspace', words: 'fern' },
        weights: { studio: 32, classical: 0 },
        familyNames: 'Marta, Elena',
      }, version: 0 }), 'studio-v1')
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => reject(tx.error)
    }
    request.onerror = () => reject(request.error)
  }))
  await page.reload()
  await expect(page.getByLabel('Describe it')).toHaveValue('A legacy workspace')
  const other = await context.newPage()
  await other.goto('/')
  await openNameBrief(other)
  await expect(other.getByLabel('Describe it')).toHaveValue('A legacy workspace')

  await Promise.all([
    page.getByLabel('Describe it').fill('A new brief from the first tab'),
    other.getByLabel('Inspiration words').fill('alder, willow'),
  ])
  await expect(page.getByLabel('Inspiration words')).toHaveValue('alder, willow')
  await expect(other.getByLabel('Describe it')).toHaveValue('A new brief from the first tab')
  await other.reload()
  await expect(other.getByLabel('Describe it')).toHaveValue('A new brief from the first tab')
  await expect(other.getByLabel('Inspiration words')).toHaveValue('alder, willow')
  await other.getByRole('button', { name: 'Family Tree', exact: true }).click()
  await expect(other.getByLabel('Family names')).toHaveValue('Marta, Elena')
  await other.getByRole('button', { name: 'Corpora', exact: true }).click()
  await expect(other.getByRole('slider', { name: 'English weight' })).toHaveValue('32')
})

test('keeps an unapplied corpus draft and explicit weights across views, modes, and refresh', async ({ page }) => {
  await page.goto('/')
  await openNameBrief(page)
  const corpora = page.getByRole('button', { name: 'Corpora', exact: true })
  const studio = page.getByRole('button', { name: 'Studio', exact: true })
  const draft = page.getByLabel('Training words')
  await corpora.click()
  await draft.fill('alder, willow, fern')
  await page.getByRole('button', { name: 'Disable all', exact: true }).click()
  await studio.click()
  await page.getByRole('button', { name: 'Project', exact: true }).click()
  await page.getByRole('button', { name: 'Brand', exact: true }).click()
  await corpora.click()
  await expect(draft).toHaveValue('alder, willow, fern')
  await expect(page.getByRole('checkbox', { name: /^Include / }).and(page.locator(':checked'))).toHaveCount(0)
  await page.reload()
  await corpora.click()
  await expect(draft).toHaveValue('alder, willow, fern')
  await expect(page.getByRole('heading', { name: 'Custom corpus', level: 3 })).toHaveCount(0)
})

test('shows every Export action at 320px and refreshes repeated completion notices', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto('/')
  await openNameBrief(page)
  const generate = page.getByRole('button', { name: 'Generate names', exact: true })
  const status = page.locator('div[role="status"]')
  await expect(status.filter({ hasText: /^12 names found\.$/ })).toHaveCount(1)
  const oldStatus = await status.allTextContents()
  await generate.click()
  await expect(status.nth(oldStatus[0] ? 1 : 0)).toHaveText('12 names found.')
  await expect(page.locator('.status-message')).toHaveCSS('opacity', '1')

  await page.getByText('Export', { exact: true }).click()
  for (const action of await page.locator('.menu-popup button').all()) {
    const rect = await action.boundingBox()
    expect(rect).not.toBeNull()
    expect(rect!.x).toBeGreaterThanOrEqual(0)
    expect(rect!.x + rect!.width).toBeLessThanOrEqual(320)
  }
  await page.keyboard.press('Escape')
  await expect(page.getByText('Export', { exact: true })).toBeFocused()
  const selected = page.getByRole('button', { name: 'Grid view' })
  const idle = page.getByRole('button', { name: 'List view' })
  await expect(selected).toHaveCSS('background-color', 'rgb(35, 69, 54)')
  await idle.click()
  await expect(idle).toHaveCSS('background-color', 'rgb(35, 69, 54)')
})

test('advances the unlocked Wordplay seed after a page refresh', async ({ page }) => {
  await page.goto('/')
  const lab = page.getByRole('button', { name: 'Wordplay Lab', exact: true })
  const generate = page.getByRole('button', { name: 'Generate wordplay', exact: true })
  await lab.click()
  await page.getByLabel('Inspiration words').fill('camera, camaraderie, optic')
  await generate.click()
  await expect(page.locator('.name-card').first()).toBeVisible()
  await page.reload()
  await lab.click()
  await generate.click()
  await expect(page.locator('.name-card').first()).toBeVisible()
  await page.getByRole('button', { name: 'History', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Generation history' }).locator('bdi'))
    .toHaveText(['field-notes-01~1', 'field-notes-01'])
})

test('labels the previous batch and exports the method and corpora that produced the Wordplay batch', async ({ page, context }) => {
  await page.goto('/')
  await openNameBrief(page)
  await expect(page.getByText('Offline ready', { exact: true })).toBeVisible()
  await context.setOffline(true)
  const studio = page.getByRole('button', { name: 'Studio', exact: true })
  const corpora = page.getByRole('button', { name: 'Corpora', exact: true })
  const lab = page.getByRole('button', { name: 'Wordplay Lab', exact: true })
  const method = page.getByLabel('Method', { exact: true })
  const note = page.getByText('Showing the previous batch. Generate again to use your current selections.')
  await corpora.click()
  await page.getByLabel('Training words').fill('lumen, optica, closeness, focala, lensora')
  await page.getByRole('button', { name: 'Use these words' }).click()
  const custom = page.getByRole('checkbox', { name: 'Include Custom corpus' })
  await expect(custom).toBeChecked()
  await custom.click()
  await expect(custom).not.toBeChecked()
  await studio.click()
  await method.selectOption('family')
  await page.getByLabel('Family names').fill('Marta, Elena, Ravi')
  await page.getByRole('button', { name: 'Generate names', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Family name ideas' })).toBeVisible()
  await expect(note).toHaveCount(0)
  await page.getByLabel('Family names').fill('Marta, Elena, Imani')
  await expect(note).toBeVisible()
  await page.getByLabel('Family names').fill('Marta, Elena, Ravi')
  await expect(note).toHaveCount(0)
  await method.selectOption('markov')
  await expect(note).toBeVisible()
  await method.selectOption('family')
  await expect(page.getByLabel('Family names')).toHaveValue('Marta, Elena, Ravi')

  await lab.click()
  await page.getByLabel('Inspiration words').fill('moon, grove')
  await page.getByLabel('Technique').selectOption('compound')
  await page.getByRole('button', { name: 'Generate wordplay' }).click()
  await expect(page.getByRole('heading', { name: 'Moon Grove', exact: true })).toBeVisible()
  await page.getByLabel('Inspiration words').fill('harbor, lantern')
  await expect(note).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Moon Grove', exact: true })).toBeVisible()
  await page.getByLabel('Inspiration words').fill('moon, grove')
  await expect(note).toHaveCount(0)
  await corpora.click()
  await custom.click()
  await expect(custom).toBeChecked()
  await lab.click()
  await expect(note).toBeVisible()
  await page.getByText('Export', { exact: true }).click()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export results and settings' }).click()
  const download = await pending
  const batch = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(batch).toMatchObject({ settings: { method: 'wordplay' }, wordplayMode: 'compound' })
  expect(batch.custom).toBeUndefined()
  expect(batch.weights.custom).toBeUndefined()
})

test('stops a pending run without resubmitting either form', async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker
    window.Worker = class extends NativeWorker {
      postMessage(message: { settings?: { words?: string } }) {
        if (message.settings?.words !== 'hold for cancellation') super.postMessage(message)
      }
    }
  })
  await page.goto('/')
  await openNameBrief(page)
  await expect(page.locator('.name-card').first()).toBeVisible()
  await page.getByLabel('Inspiration words').fill('hold for cancellation')
  const stop = page.getByRole('button', { name: 'Stop generation', exact: true })
  for (const [tab, label] of [['Studio', 'Generate names'], ['Wordplay Lab', 'Generate wordplay']]) {
    await page.getByRole('button', { name: tab, exact: true }).click()
    const generate = page.getByRole('button', { name: label, exact: true })
    await generate.click()
    await stop.click()
    await expect(generate).toBeEnabled()
    await expect(page.locator('.status-message')).toHaveText('Generation canceled.')
  }
})
