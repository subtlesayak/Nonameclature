import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { expect, test } from '@playwright/test'

const scope = '/Nonameclature/'
const dist = new URL('../../dist/', import.meta.url)
const types: Record<string, string> = { js: 'text/javascript', html: 'text/html', css: 'text/css', woff2: 'font/woff2' }
const legacyPage = '<h1>Legacy Studio</h1><script>navigator.serviceWorker.register("./sw.js")</script>'
const legacyWorker = `
  const name = 'nonameclature:/Nonameclature/:legacy'
  self.addEventListener('install', event => {
    event.waitUntil(caches.open(name).then(cache => cache.addAll(['./index.html', './assets/legacy.js'])))
  })
  self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
  self.addEventListener('fetch', event => {
    if (event.request.mode === 'navigate') {
      event.respondWith(caches.match(new URL('./index.html', self.registration.scope).href))
    }
  })
`

test('upgrades a cached Studio with tabs open and serves Help offline', async ({ page, context }) => {
  let version: 'legacy' | 'incomplete' | 'help' | 'fresh-html' | 'next' = 'legacy'
  const worker = await readFile(new URL('sw.js', dist), 'utf8')
  const freshShell = (await readFile(new URL('index.html', dist), 'utf8'))
    .replace('</head>', '<meta name="test-build" content="fresh"></head>')
  const nextWorker = worker.replace(/(const cacheName = prefix \+ ')[\da-f]{12}/, '$1next-build')
  expect(nextWorker).not.toBe(worker)
  const server = createServer(async (request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    const file = path.slice(scope.length) || 'index.html'
    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('Content-Type', types[file.split('.').at(-1) ?? ''] ?? 'application/octet-stream')
    if (!path.startsWith(scope)) { response.writeHead(404).end(); return }
    if (version === 'legacy') {
      if (file === 'sw.js') response.end(legacyWorker)
      else if (file === 'assets/legacy.js') response.end('legacy asset')
      else response.end(legacyPage)
      return
    }
    if (version === 'incomplete' && file === 'index.html') { response.writeHead(503).end(); return }
    if (version === 'fresh-html' && file === 'index.html') { response.end(freshShell); return }
    if (file === 'sw.js') {
      response.end(version === 'next' ? nextWorker : worker)
      return
    }
    try { response.end(await readFile(new URL(file, dist))) }
    catch { response.writeHead(404).end() }
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  try {
    const address = server.address()
    if (typeof address !== 'object' || !address) throw Error('Preview server has no port.')
    const origin = `http://127.0.0.1:${address.port}${scope}`
    await page.goto(origin)
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    const other = await context.newPage()
    await other.goto(origin)
    await expect(other.getByRole('heading', { name: 'Legacy Studio' })).toBeVisible()

    version = 'incomplete'
    const failed = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      await registration.update()
      const installing = registration.installing
      if (!installing) return false
      await new Promise<void>(resolve => {
        if (installing.state === 'redundant') resolve()
        else installing.addEventListener('statechange', () => { if (installing.state === 'redundant') resolve() })
      })
      return true
    })
    expect(failed).toBe(true)
    await other.reload()
    await expect(other.getByRole('heading', { name: 'Legacy Studio' })).toBeVisible()

    version = 'help'
    await page.evaluate(async () => {
      const controller = navigator.serviceWorker.controller
      const changed = new Promise<void>(resolve => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }))
      await (await navigator.serviceWorker.ready).update()
      if (controller === navigator.serviceWorker.controller) await changed
    })
    await context.setOffline(true)
    expect(await other.evaluate(async () => (await fetch('./assets/legacy.js')).text())).toBe('legacy asset')
    await page.reload()
    await page.getByRole('banner').getByRole('link', { name: 'Help', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'How to use Nonameclature' })).toBeVisible()

    await context.setOffline(false)
    version = 'fresh-html'
    await page.reload()
    await expect(page.locator('meta[name="test-build"]')).toHaveAttribute('content', 'fresh')
    await context.setOffline(true)
    await page.reload()
    await expect(page.locator('meta[name="test-build"]')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'How to use Nonameclature' })).toBeVisible()

    await context.setOffline(false)
    version = 'next'
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update() })
    const reload = page.getByRole('button', { name: 'Reload to update' })
    await expect(reload).toBeVisible()
    await reload.click()
    await expect(page.getByRole('heading', { name: 'How to use Nonameclature' })).toBeVisible()
    await expect(reload).toHaveCount(0)
  } finally {
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
})
