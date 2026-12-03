const scope = new URL(self.registration.scope)
const shell = new URL('./index.html', scope)
const prefix = 'nonameclature:' + scope.pathname + ':'
const cacheName = prefix + '__BUILD_ID__'
const assetPath = new URL('./assets/', scope).pathname
const assets = __ASSETS__.map(path => new URL(path, scope).href)
const precached = new Set(assets)
const pages = new Map()
for (const asset of assets) {
  const path = new URL(asset).pathname
  if (!path.endsWith('/index.html')) continue
  pages.set(path, asset)
  pages.set(path.slice(0, -'index.html'.length), asset)
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(assets.map(url => new Request(url, { cache: 'reload' })))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const older = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== cacheName).reverse()
    let previous
    for (const name of older) {
      if (await caches.match(shell.href, { cacheName: name, ignoreVary: true })) {
        previous = name
        break
      }
    }
    await Promise.all(older.filter(name => name !== previous).map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return
  const navigation = event.request.mode === 'navigate' ? pages.get(url.pathname) : undefined
  const versionedAsset = url.pathname.startsWith(assetPath)
  if (!navigation && !precached.has(url.href) && !versionedAsset) return
  event.respondWith((async () => {
    if (navigation) {
      try {
        const online = await fetch(event.request, { cache: 'reload', signal: AbortSignal.timeout(2500) })
        if (online.ok && online.headers.get('content-type')?.startsWith('text/html')) return online
      } catch {
        // An offline or slow connection can use the last complete build.
      }
    }
    const key = navigation ?? url.href
    const current = await caches.match(key, { cacheName, ignoreVary: true })
    if (current) return current
    // An open tab can still request a content-hashed worker or font from the preceding build.
    if (!navigation && versionedAsset) {
      const names = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== cacheName)
      for (const name of names) {
        const previous = await caches.match(key, { cacheName: name, ignoreVary: true })
        if (previous) return previous
      }
    }
    return fetch(event.request)
  })())
})
