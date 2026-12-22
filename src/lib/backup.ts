import { getDb } from '../db/indexedDb'
import { refresh, notify } from '../hooks/useIndexedDb'
import type { Track, Playlist } from '../types'
export async function exportLibrary() {
  const db = await getDb()
  const [tracks, playlists] = await Promise.all([db.getAll('tracks'), db.getAll('playlists')])
  const json = JSON.stringify({ format: 'sonora', version: 1, tracks, playlists }, null, 2)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  link.download = 'sonora-' + new Date().toISOString().slice(0, 10) + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
function validId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id)
}
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object'
}
function validTrack(t: unknown): t is Track {
  return (
    record(t) &&
    validId(t.id) &&
    /^(?:[0-9a-f]{64}|demo-\d+)$/.test(t.id) &&
    [t.title, t.artist, t.album].every((s) => typeof s === 'string') &&
    typeof t.duration === 'number' &&
    Number.isFinite(t.duration) &&
    t.duration > 0 &&
    [t.createdAt, t.updatedAt].every(Number.isFinite) &&
    (t.genre === undefined || typeof t.genre === 'string') &&
    (t.year === undefined || Number.isFinite(t.year)) &&
    (t.liked === undefined || typeof t.liked === 'boolean')
  )
}
function validPlaylist(p: unknown): p is Playlist {
  return (
    record(p) &&
    validId(p.id) &&
    typeof p.name === 'string' &&
    !!p.name.trim() &&
    Array.isArray(p.trackIds) &&
    p.trackIds.every(validId) &&
    [p.createdAt, p.updatedAt].every(Number.isFinite)
  )
}
export function parseBackup(json: string): { tracks: Track[]; playlists: Playlist[] } {
  const data: unknown = JSON.parse(json)
  if (
    !record(data) ||
    data.format !== 'sonora' ||
    data.version !== 1 ||
    !Array.isArray(data.tracks) ||
    !Array.isArray(data.playlists) ||
    !data.tracks.every(validTrack) ||
    !data.playlists.every(validPlaylist)
  )
    throw Error('Choose a valid Sonora v1 backup.')
  return { tracks: data.tracks, playlists: data.playlists }
}
export async function restoreLibrary(file: File) {
  const { tracks, playlists } = parseBackup(await file.text())
  const db = await getDb()
  const tx = db.transaction(['tracks', 'blobs', 'playlists'], 'readwrite')
  const songs = tx.objectStore('tracks'),
    mixes = tx.objectStore('playlists')
  const [existing, blobs, names] = await Promise.all([
    songs.getAllKeys(),
    tx.objectStore('blobs').getAllKeys(),
    mixes.getAllKeys(),
  ])
  const known = new Set(existing),
    available = new Set(blobs),
    saved = new Set(names)
  let missing = 0
  const writes: Promise<string>[] = []
  for (const t of tracks) {
    if (known.has(t.id)) continue
    const absent = !available.has(t.id)
    if (absent) missing++
    known.add(t.id)
    writes.push(
      songs.put({
        ...t,
        missing: absent,
        artworkBlobId: available.has('art-' + t.id) ? 'art-' + t.id : undefined,
      }),
    )
  }
  for (const p of playlists) {
    if (saved.has(p.id)) continue
    saved.add(p.id)
    writes.push(
      mixes.put({ ...p, trackIds: [...new Set(p.trackIds.filter((id) => known.has(id)))] }),
    )
  }
  await Promise.all([...writes, tx.done])
  await refresh()
  notify(
    missing
      ? 'Restored. Upload ' + missing + ' original files to relink audio.'
      : 'Backup merged with library',
  )
}
