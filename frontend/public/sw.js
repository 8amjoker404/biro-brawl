// Vite replaces this marker with a fingerprint of the deployed shell and artwork.
const CACHE = 'biro-brawl-shell-__BUILD_ID__'
const CORE = /* game-files */ []
const ROOT = new URL('/', self.location.origin).href

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.add(new Request(ROOT, { cache: 'reload' }))
    // The first page loaded before this worker took control. Reuse the HTTP
    // cache for fingerprinted bundles and revalidate public art on new builds.
    await cache.addAll(CORE.map(path => new Request(path, {
      cache: path.startsWith('/assets/') ? 'force-cache' : 'no-cache',
    })))
    await self.skipWaiting()
  }))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(key => key.startsWith('biro-brawl-shell-') && key !== CACHE)
      .map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

async function serve(request, navigation) {
  const key = navigation ? ROOT : request
  const cache = await caches.open(CACHE).catch(() => null)
  const hit = await cache?.match(key, { ignoreVary: !navigation }).catch(() => null)
  if (hit) return hit
  const response = await fetch(request)
  // Storage pressure or private browsing should never block a successful load.
  if (cache && response.status === 200 && !response.redirected &&
      !response.headers.get('content-type')?.includes('text/html')) {
    await cache.put(key, response.clone()).catch(() => {})
  }
  return response
}

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('range')) return
  const navigation = request.mode === 'navigate' && url.pathname === '/'
  const asset = /^\/(assets|art|materials|faces|story|icons)\//.test(url.pathname) && !url.search
  if (navigation || asset) event.respondWith(serve(request, navigation))
})
