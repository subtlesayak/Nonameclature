import { expect, test } from '@playwright/test'
import { openNameBrief } from './studio-helpers.ts'

test('downloads packs only on request and uses their lexical evidence after going offline', async ({ page, context }) => {
  const downloads: string[] = []
  context.on('request', request => {
    if (request.url().endsWith('/pack.bin')) downloads.push(request.url())
  })

  await page.goto('/')
  await openNameBrief(page)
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
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Wordplay Lab', exact: true }).click()
  await page.getByLabel('Technique').selectOption('phonetic')
  await page.getByLabel('Inspiration words').fill('night, watch')
  await page.getByLabel('Minimum novelty (%)').fill('0')
  await page.getByRole('button', { name: 'Generate wordplay' }).click()
  await page.getByRole('button', { name: 'View details for Knight Watch', exact: true }).click()
  await expect(page.getByRole('dialog').getByText(/Dictionary homophone in CMU Pronouncing Dictionary/)).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByLabel('Technique').selectOption('double')
  await page.getByLabel('Inspiration words').fill('note')
  await page.getByLabel('Describe it').fill('A written record and a musical sound')
  await page.getByRole('button', { name: 'Generate wordplay' }).click()
  await page.getByRole('button', { name: 'View details for Note', exact: true }).click()
  const details = page.getByRole('dialog')
  await expect(details.getByText(/written record/)).toBeVisible()
  await expect(details.getByText(/pitch and duration of a musical sound/)).toBeVisible()
  await expect(details.getByText('Open English WordNet', { exact: true })).toHaveCount(2)
  await page.keyboard.press('Escape')

  await page.getByLabel('Inspiration words').fill('canal')
  await page.getByLabel('Describe it').fill('A passage for water and a television station')
  await page.getByRole('button', { name: 'Generate wordplay' }).click()
  await page.getByRole('button', { name: 'View details for Channel', exact: true }).click()
  await expect(details.getByText(/a passage for water/)).toBeVisible()
  await expect(details.getByText(/a television station and its programs/)).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByLabel('Technique').selectOption('rhyme')
  await page.getByLabel('Inspiration words').fill('night, light')
  await page.getByRole('button', { name: 'Generate wordplay' }).click()
  await page.getByRole('button', { name: 'View details for Night Light', exact: true }).click()
  await expect(details.getByText(/Dictionary rhyme in CMU Pronouncing Dictionary/)).toBeVisible()
  expect(downloads).toHaveLength(2)

  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('nonameclature-lexical-packs', 1)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('payloads', 'readwrite')
      tx.objectStore('payloads').put(new ArrayBuffer(4), 'oewn')
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => reject(tx.error)
    }
    request.onerror = () => reject(request.error)
  }))
  await page.reload()
  await page.getByRole('button', { name: 'Wordplay Lab', exact: true }).click()
  await page.getByLabel('Technique').selectOption('phonetic')
  await page.getByLabel('Inspiration words').fill('night, watch')
  await page.getByRole('button', { name: 'Generate wordplay' }).click()
  await page.getByRole('button', { name: 'View details for Knight Watch', exact: true }).click()
  await expect(details.getByText(/Dictionary homophone in CMU Pronouncing Dictionary/)).toBeVisible()
})
