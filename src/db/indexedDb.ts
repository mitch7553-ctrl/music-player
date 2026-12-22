import { openDB, type DBSchema } from 'idb'
import type { Track, Playlist, BlobDoc, AppSettings } from '../types'

interface Schema extends DBSchema {
  tracks: { key: string; value: Track; indexes: { createdAt: number } }
  blobs: { key: string; value: BlobDoc }
  playlists: { key: string; value: Playlist }
  app: { key: 'settings'; value: AppSettings }
}
function connect() {
  return openDB<Schema>('sonora', 2, {
    upgrade(db, version, _next, tx) {
      if (version < 1) {
        for (const name of ['tracks', 'blobs', 'playlists'] as const)
          db.createObjectStore(name, { keyPath: 'id' })
        db.createObjectStore('app')
      }
      if (version < 2) tx.objectStore('tracks').createIndex('createdAt', 'createdAt')
    },
    blocking() {
      void database?.then((db) => db.close())
      database = undefined
    },
    blocked() {
      console.warn('Close older Sonora tabs to finish upgrading your library.')
    },
  })
}
let database: ReturnType<typeof connect> | undefined
export function getDb() {
  return (database ??= connect())
}

export async function saveTrack(track: Track, audio: Blob, art?: Blob) {
  const db = await getDb()
  const tx = db.transaction(['tracks', 'blobs'], 'readwrite')
  const tracks = tx.objectStore('tracks'),
    blobs = tx.objectStore('blobs')
  const previous = await tracks.get(track.id)
  if (previous && !previous.missing && (await blobs.getKey(track.id))) {
    await tx.done
    return false
  }
  if (previous) track = { ...track, createdAt: previous.createdAt, liked: previous.liked }
  await Promise.all([
    tracks.put(track),
    blobs.put({ id: track.id, type: 'audio', blob: audio }),
    art && track.artworkBlobId
      ? blobs.put({ id: track.artworkBlobId, type: 'artwork', blob: art })
      : undefined,
    tx.done,
  ])
  return true
}
