import { type Page } from '@playwright/test'

export async function openNameBrief(page: Page, customize = true) {
  const brief = page.getByRole('button', { name: 'Name brief', exact: true })
  if (await brief.getAttribute('aria-pressed') !== 'true') await brief.click()
  if (customize) await openCustomization(page)
}

export async function openCustomization(page: Page) {
  const disclosure = page.locator('details.studio-customize')
  if (await disclosure.getAttribute('open') === null) await disclosure.locator('summary').first().click()
}
