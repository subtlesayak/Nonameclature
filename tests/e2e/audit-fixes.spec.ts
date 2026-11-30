import { expect, test } from '@playwright/test'

test('migrates saved work and merges simultaneous edits from two open tabs', async ({ page, context }) => {
  await page.goto('/')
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
