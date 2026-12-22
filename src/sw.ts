import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'
import { getDb } from './db/indexedDb'
declare let self: ServiceWorkerGlobalScope
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
registerRoute(
  ({ request }) => request.mode === 'navigate',
  async ({ url }) => {
    const known = /^\/(songs|liked|upload|now-playing|playlists(\/[\w-]+)?)?\/?$/.test(url.pathname)
    const shell = await matchPrecache('/index.html')
    if (known && shell) return shell
    if (self.navigator.onLine) {
      try {
        return await fetch(url.href)
      } catch {
        /* Fall through when connectivity drops. */
      }
    }
    return (await matchPrecache('/offline.html')) ?? Response.error()
  },
)
// Private, content-addressed thumbnails. Never send a local ID to the network.
const maxThumbnails = 160
registerRoute(
  ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/_art/'),
  async ({ request, url }) => {
    const cached = await caches.open('sonora-thumbnails-v1')
    const hit = await cached.match(request)
    if (hit) return hit
    const key = url.pathname.slice(6)
    const art = await (await getDb()).get('blobs', key)
    if (!art || art.type !== 'artwork') return new Response(null, { status: 404 })
    let image = art.blob
    if (typeof OffscreenCanvas !== 'undefined') {
      try {
        const bitmap = await createImageBitmap(image)
        const canvas = new OffscreenCanvas(144, 144)
        const size = Math.min(bitmap.width, bitmap.height)
        canvas
          .getContext('2d')!
          .drawImage(
            bitmap,
            (bitmap.width - size) / 2,
            (bitmap.height - size) / 2,
            size,
            size,
            0,
            0,
            144,
            144,
          )
        bitmap.close()
        image = await canvas.convertToBlob({ type: 'image/webp', quality: 0.86 })
      } catch {
        /* Use the original image on older platforms. */
      }
    }
    const response = new Response(image)
    try {
      await cached.put(request, response.clone())
      const keys = await cached.keys()
      await Promise.all(
        keys.slice(0, Math.max(0, keys.length - maxThumbnails)).map((k) => cached.delete(k)),
      )
    } catch {
      /* A full thumbnail cache must not prevent rendering local artwork. */
    }
    return response
  },
)
