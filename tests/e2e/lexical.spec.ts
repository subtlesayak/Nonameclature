import { expect, test } from '@playwright/test'

test('downloads packs only on request and uses their lexical evidence after going offline', async ({ page, context }) => {
  const downloads: string[] = []
  context.on('request', request => {
    if (request.url().endsWith('/pack.bin')) downloads.push(request.url())
  })

  await page.goto('/')
  await expect(page.getByRole('banner').getByText('Offline ready', { exact: true })).toBeVisible()
  await expect(page.locator('.name-card').first()).toBeVisible()
  expect(downloads).toEqual([])

  await page.getByRole('button', { name: 'Corpora', exact: true }).click()
  const section = page.getByRole('region', { name: 'Lexical packs' })
  await section.getByRole('button', { name: 'Download pack Open English WordNet', exact: true }).click()
  await expect(section.getByText(/Installed v2025\.1/)).toBeVisible({ timeout: 15000 })
  await section.getByRole('button', { name: 'Download pack CMU Pronouncing Dictionary', exact: true }).click()
  await expect(section.getByText(/Installed v7479086\.1/)).toBeVisible({ timeout: 15000 })
  expect(downloads).toHaveLength(2)

  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Corpora', exact: true }).click()
  await expect(section.getByText(/Installed v2025\.1/)).toBeVisible()
  await expect(section.getByText(/Installed v7479086\.1/)).toBeVisible()
  const license = section.getByRole('link', { name: 'Carnegie Mellon University dictionary license' })
  const notice = await context.newPage()
  await notice.goto(await license.getAttribute('href') as string)
  await expect(notice.getByText(/Copyright \(C\) 1993-2015 Carnegie Mellon University/)).toBeVisible()
  await notice.close()
  await page.getByRole('button', { name: 'Studio', exact: true }).click()
  await page.getByLabel('Describe it').fill('')
  await page.getByLabel('Inspiration words').fill('mend')
  await page.getByLabel('Method', { exact: true }).selectOption('wordplay')
  await page.getByRole('button', { name: 'Generate names', exact: true }).click()
  await expect(page.locator('.name-card').first().getByText('Wordplay', { exact: true })).toBeVisible()
  await page.locator('.name-card').first().getByRole('button', { name: /^View details for / }).click()
  await expect(page.getByRole('dialog').getByText('Lexical evidence from Open English WordNet', { exact: false })).toBeVisible()
  expect(downloads).toHaveLength(2)
})
