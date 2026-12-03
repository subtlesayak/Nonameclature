import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const open = (page: Page) => page.getByRole('button', { name: 'Workspace backup' }).click()
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Workspace backup' })
const brief = (page: Page) => page.getByLabel('Describe it (optional)', { exact: true })

async function backup(page: Page) {
  await open(page)
  const pending = page.waitForEvent('download')
  await dialog(page).getByRole('button', { name: 'Download backup' }).click()
  const download = await pending
  const file = { name: download.suggestedFilename(), mimeType: 'application/json', buffer: await readFile(await download.path()) }
  await dialog(page).getByRole('button', { name: 'Close dialog' }).click()
  return file
}

test('previews a backup and restores drafts, collections, history, and named corpora offline', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')
  await expect(page.getByText('Offline ready', { exact: true })).toBeVisible()
  await context.setOffline(true)
  await brief(page).fill('An archive of coastal plants')
  await page.getByLabel('Inspiration words').fill('fern, beach, meadow')
  await page.getByRole('button', { name: 'Generate names', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Suggested names' })).toHaveAttribute('aria-busy', 'false')
  const first = page.locator('.name-card').first()
  await first.getByRole('button', { name: /^Favorite / }).click()
  const favorite = await first.locator('h3').innerText()
  await page.getByRole('button', { name: 'Family Tree', exact: true }).click()
  await page.getByLabel('Family names').fill('Marta, Elena')
  await page.getByLabel('Method', { exact: true }).selectOption('dna')
  await page.getByLabel('Example names').fill('Milo, Nico, Luca')
  await page.getByLabel('Names to avoid (optional)').fill('Mica')
  await page.getByLabel('Style match').selectOption('close')
  await page.getByText('Naming profiles', { exact: true }).click()
  await page.getByLabel('Profile name').fill('Short names')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByText('Short names', { exact: true }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Corpora', exact: true }).click()
  await page.getByLabel('Corpus name').fill('Coastal plants')
  await page.getByLabel('Training words').fill('seaweed, alder, beachgrass')
  await page.getByRole('button', { name: 'Use these words' }).click()
  await expect(page.getByRole('checkbox', { name: 'Include Coastal plants' })).toBeChecked()
  await page.getByLabel('Mix method').selectOption('append')
  await page.getByLabel('Combination name').fill('Coastal mix')
  await page.getByRole('button', { name: 'Save combination' }).click()
  await expect(page.getByLabel('Saved combination').locator('option')).toContainText(['Coastal mix'])
  await page.getByLabel('Training words').fill('seaweed, alder, beachgrass, draftwort')
  const file = await backup(page)
  expect(file.name).toBe('nonameclature-workspace.json')
  const data = JSON.parse(file.buffer.toString())
  expect(data.workspace.history).toHaveLength(1)
  expect(data.workspace.customCorpora[0].words).not.toContain('draftwort')

  await page.getByRole('button', { name: 'Studio', exact: true }).click()
  await brief(page).fill('Keep this until I confirm a restore')
  await open(page)
  const input = dialog(page).getByLabel('Choose backup file')
  await input.setInputFiles({ ...file, buffer: Buffer.from('{ "format": "nonameclature-workspace", "version": 1, "workspace": {} }') })
  await expect(dialog(page).getByRole('alert')).toHaveText(/invalid workspace data/)
  await expect(brief(page)).toHaveValue('Keep this until I confirm a restore')
  await input.setInputFiles(file)
  await expect(dialog(page).getByText('1 custom corpus', { exact: true })).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: 'Replace workspace' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await expect(brief(page)).toHaveValue('Keep this until I confirm a restore')
  await dialog(page).getByRole('button', { name: 'Cancel restore' }).click()
  await expect(brief(page)).toHaveValue('Keep this until I confirm a restore')
  await input.setInputFiles(file)
  await dialog(page).getByRole('button', { name: 'Replace workspace' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(brief(page)).toHaveValue('An archive of coastal plants')
  await page.reload()
  await expect(page.getByLabel('Style match')).toHaveValue('close')
  await expect(page.getByLabel('Names to avoid (optional)')).toHaveValue('Mica')
  await page.getByRole('button', { name: 'Family Tree', exact: true }).click()
  await expect(page.getByLabel('Family names')).toHaveValue('Marta, Elena')
  await page.getByRole('button', { name: 'Saved names', exact: true }).click()
  await expect(page.locator('.name-card h3')).toHaveText(favorite)
  await page.getByRole('button', { name: 'Corpora', exact: true }).click()
  await expect(page.getByLabel('Training words')).toHaveValue(/draftwort/)
  await expect(page.getByLabel('Mix method')).toHaveValue('append')
  await expect(page.getByLabel('Saved combination').locator('option')).toContainText(['Coastal mix'])
})

test('keeps the current workspace when local storage rejects a restore', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Offline ready', { exact: true })).toBeVisible()
  await brief(page).fill('Brief from backup')
  const file = await backup(page)
  await brief(page).fill('Brief to keep')
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key) {
      const result = put.call(this, value, key)
      if (this.name === 'workspace' && key === 'studio-v2' && value.state.settings.brief === 'Brief from backup') {
        this.transaction.abort()
      }
      return result
    }
  })
  await open(page)
  await dialog(page).getByLabel('Choose backup file').setInputFiles(file)
  await dialog(page).getByRole('button', { name: 'Replace workspace' }).click()
  await expect(dialog(page).getByRole('alert')).toHaveText(/current workspace is still open/)
  await expect(brief(page)).toHaveValue('Brief to keep')
  await page.reload()
  await expect(brief(page)).toHaveValue('Brief to keep')
})
