import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { openNameBrief } from './studio-helpers.ts'

const studio = (page: Page) => page.getByRole('button', { name: 'Studio', exact: true })
const corpora = (page: Page) => page.getByRole('button', { name: 'Corpora', exact: true })
const include = (page: Page, name: string) => page.getByRole('checkbox', { name: 'Include ' + name, exact: true })

async function saveCorpus(page: Page, name: string, training: string) {
  await page.getByLabel('Corpus name', { exact: true }).fill(name)
  await page.getByLabel('Training words', { exact: true }).fill(training)
  await page.getByRole('button', { name: 'Use these words' }).click()
  await expect(include(page, name)).toBeChecked()
}

test('loads multiple private corpora and their saved weights and join method offline', async ({ page, context }) => {
  await page.goto('/')
  await openNameBrief(page)
  await expect(page.getByText('Offline ready', { exact: true })).toBeVisible()
  await context.setOffline(true)
  await corpora(page).click()
  await page.getByRole('button', { name: 'Disable all' }).click()
  await saveCorpus(page, 'Private given names', 'Mira, Noli, Tavi, Elena')
  const editor = page.getByLabel('Corpus to edit')
  await page.getByLabel('Training words').fill('Mira, Noli, Tavi, Elena, Unapplied')
  await page.getByRole('slider', { name: 'Private given names weight' }).press('ArrowRight')
  await expect(page.getByRole('slider', { name: 'Private given names weight' })).toHaveValue('36')
  await editor.selectOption('')
  await saveCorpus(page, 'Private surnames', 'Voss, Ross, Mora, Verne')
  await editor.selectOption({ label: 'Private given names' })
  await expect(page.getByLabel('Training words')).toHaveValue('Mira, Noli, Tavi, Elena, Unapplied')
  await page.getByLabel('Mix method').selectOption('join')
  await page.getByLabel('Combination name').fill('Paired names')
  await page.getByRole('button', { name: 'Save combination' }).click()
  await expect(page.getByLabel('Saved combination').locator('option')).toHaveText(['Choose a combination', 'Paired names'])
  await page.getByRole('button', { name: 'Disable all' }).click()
  await expect(include(page, 'Private given names')).not.toBeChecked()
  await page.getByLabel('Mix method').selectOption('weighted')
  await expect(page.getByLabel('Mix method')).toHaveValue('weighted')
  await page.reload()
  await corpora(page).click()
  await expect(include(page, 'Private given names')).not.toBeChecked()
  await page.getByLabel('Saved combination').selectOption({ label: 'Paired names' })
  await page.getByRole('button', { name: 'Load combination' }).click()
  await expect(page.getByLabel('Mix method')).toHaveValue('join')
  await expect(include(page, 'Private given names')).toBeChecked()
  await expect(include(page, 'Private surnames')).toBeChecked()
  await expect(page.getByRole('checkbox', { name: /^Include / }).and(page.locator(':checked'))).toHaveCount(2)

  await studio(page).click()
  await page.getByLabel('Method', { exact: true }).selectOption('markov')
  await page.getByRole('button', { name: 'Generate names', exact: true }).click()
  await expect(page.locator('.name-card').first().getByText('Markov', { exact: true })).toBeVisible()
  await page.getByText('Export', { exact: true }).click()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export results and settings' }).click()
  const batch = JSON.parse(await readFile(await (await pending).path(), 'utf8'))
  expect(batch.settings.mix).toBe('join')
  expect(batch.customCorpora.map((corpus: { name: string }) => corpus.name)).toEqual(['Private given names', 'Private surnames'])
  expect(Object.values(batch.weights)).toEqual([36, 35])
  expect(batch.customCorpora[0].words).not.toContain('unapplied')
  await page.getByText('Export', { exact: true }).click()
  await page.getByRole('button', { name: 'Share configuration' }).click()
  const link = await page.getByLabel('Share link').inputValue()
  const share = JSON.parse(new URLSearchParams(new URL(link).hash.slice(1)).get('config')!)
  expect(share.weights).toEqual({})
  expect(decodeURIComponent(link)).not.toMatch(/Private|Voss|custom:/i)
})

test('migrates a single saved corpus and its unapplied draft without changing its weight', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.name-card').first()).toBeVisible()
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('nonameclature', 1)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('workspace', 'readwrite')
      tx.objectStore('workspace').put({ revision: 22, state: {
        weights: { custom: 63 }, weightOverrides: { custom: 63 },
        custom: { id: 'custom', name: 'Custom corpus', language: 'und', source: 'local.txt', license: 'User-provided', words: ['lucent', 'harbor'] },
        corpusDraft: 'lucent\nharbor\nnext draft',
      } }, 'studio-v2')
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => reject(tx.error)
    }
    request.onerror = () => reject(request.error)
  }))
  await page.reload()
  await corpora(page).click()
  await expect(include(page, 'Custom corpus')).toBeChecked()
  await expect(page.getByRole('slider', { name: 'Custom corpus weight' })).toHaveValue('63')
  await expect(page.getByLabel('Training words')).toHaveValue('lucent\nharbor\nnext draft')
  await expect(page.getByText('local.txt · und')).toBeVisible()
})
