import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { indicPack } from '../../packages/lexical/indic-catalog.ts'
import { multilingualModel } from '../../packages/lexical/multilingual-model-catalog.ts'
import { openNameBrief } from './studio-helpers.ts'

test('compares sourced spellings and uses the multilingual model offline after opt-in', async ({ page, context }) => {
  const requests: string[] = []
  context.on('request', request => {
    if (request.url().endsWith('/pack.bin')) requests.push(request.url())
  })
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')
  await openNameBrief(page)
  await expect(page.getByText('Offline ready', { exact: true })).toBeVisible()
  expect(requests).toEqual([])
  await page.getByRole('button', { name: 'Corpora', exact: true }).click()
  const packs = page.getByRole('region', { name: 'Lexical packs' })
  for (const name of ['Hindi and Malayalam Dictionary', 'English Semantic Model', 'Multilingual Semantic Model']) {
    await packs.getByRole('button', { name: 'Download pack ' + name, exact: true }).click()
    await expect(packs.getByRole('button', { name: 'Remove ' + name, exact: true })).toBeEnabled({ timeout: 15000 })
  }
  expect(requests).toHaveLength(3)
  await expect(packs.getByRole('combobox', { name: 'Vocabulary language' })).toHaveValue('en')
  const ranking = packs.getByRole('checkbox', { name: 'Use local semantic ranking' })
  await expect(ranking).not.toBeChecked()
  await ranking.check()
  await page.getByRole('button', { name: 'Studio', exact: true }).click()

  await page.getByLabel('Method', { exact: true }).selectOption('meaning')
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('ml')
  await page.getByRole('combobox', { name: 'Spelling', exact: true }).selectOption('native')
  await page.getByLabel('Describe it').fill('Rain falling from a cloud')
  await page.getByLabel('Inspiration words').fill('മഴ')
  await page.getByText('Advanced controls', { exact: true }).click()
  await page.getByLabel('Minimum length', { exact: true }).fill('1')
  await page.getByRole('checkbox', { name: 'Lock seed' }).check()
  await context.setOffline(true)
  await expect(page.getByRole('banner').getByText('Offline', { exact: true })).toBeVisible()
  const generate = page.getByRole('button', { name: 'Generate names', exact: true })
  await generate.click()
  const rain = page.getByRole('button', { name: 'View details for മഴ', exact: true })
  await rain.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(/Local semantic similarity/u)).toBeVisible()
  await expect(dialog.getByText(/mɐɻɐ/u).first()).toBeVisible()
  await expect(dialog.getByText('Pronunciation information is unavailable for this spelling.')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Semantic Explorer' }).click()
  await dialog.getByText('Compare meanings by language', { exact: true }).click()
  const comparison = dialog.locator('.language-check')
  await expect(comparison.getByText('Malayalam transliteration', { exact: true })).toBeVisible()
  const malayalam = comparison.getByRole('heading', { name: 'Malayalam', exact: true }).locator('..')
  await expect(malayalam.getByText(/rain; condensed water/u)).toBeVisible()
  await expect(malayalam.getByText('/mɐɻɐ/', { exact: true }).first()).toBeVisible()
  await expect(malayalam.getByRole('link', { name: 'Hindi and Malayalam Dictionary' }).first())
    .toHaveAttribute('href', /en\.wiktionary\.org\/wiki\/.*#Malayalam/u)
  const search = dialog.getByRole('searchbox', { name: 'Word to explore' })
  await search.fill('Sayak')
  await search.press('Enter')
  const hindi = comparison.getByRole('heading', { name: 'Hindi', exact: true }).locator('..')
  await expect(hindi.getByText('Exact recorded spelling', { exact: true })).toBeVisible()
  await expect(malayalam.getByText('Related spelling', { exact: true })).toBeVisible()
  await expect(comparison.getByText('No record in the local sources checked.').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  const { violations } = await new AxeBuilder({ page }).include('dialog').analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes.map(node => node.target)])).toEqual([])
  await page.keyboard.press('Escape')

  await page.getByText('Export', { exact: true }).click()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export results and settings' }).click()
  const file = await pending
  const exported = JSON.parse(await readFile((await file.path())!, 'utf-8'))
  expect(exported.semanticModel).toEqual({ id: multilingualModel.id, version: multilingualModel.version })
  expect(exported.lexicalPacks).toContainEqual({ id: indicPack.id, version: indicPack.version })
  await page.getByRole('button', { name: 'Workspace backup' }).click()
  const backupPending = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Download backup' }).click()
  const backup = await backupPending
  const backupData = JSON.parse(await readFile((await backup.path())!, 'utf-8'))
  for (const { id, version, sha256 } of [indicPack, multilingualModel]) {
    expect(backupData.lexicalPacks).toContainEqual({ id, version, sha256 })
  }
  await page.keyboard.press('Escape')
  const names = page.locator('.name-card h3')
  const before = await names.allTextContents()
  await page.reload()
  await expect(names).toHaveText(before)
  await rain.click()
  await expect(dialog.getByText(/Local semantic similarity/u)).toBeVisible()
  await page.keyboard.press('Escape')
  expect(requests).toHaveLength(3)
})
