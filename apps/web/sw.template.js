const prefix = 'nonameclature:' + new URL(self.registration.scope).pathname + ':'
const cacheName = prefix + '__BUILD_ID__'
const assets = __ASSETS__.map(path => new URL(path, self.registration.scope).href)
const precached = new Set(assets)

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return
  const navigation = event.request.mode === 'navigate'
  if (!navigation && !precached.has(url.href)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const key = navigation ? new URL('./index.html', self.registration.scope).href : url.href
    // Build artifacts are identical across origins and request modes.
    return await cache.match(key, { ignoreVary: true }) ?? fetch(event.request)
  })())
})
