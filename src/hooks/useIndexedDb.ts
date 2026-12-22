import { useSyncExternalStore } from 'react'
import { getDb } from '../db/indexedDb'
import { explain } from '../lib/audio'
import type { Track, Playlist } from '../types'
function observable<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  const subscribe = (fn: () => void) => {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  }
  const read = () => value
  return {
    read,
    set(next: T) {
      value = next
      listeners.forEach((fn) => fn())
    },
    useValue: () => useSyncExternalStore(subscribe, read),
  }
}
const library = observable({
  tracks: [] as Track[],
  byId: new Map<string, Track>(),
  playlists: [] as Playlist[],
})
export const useIndexedDb = library.useValue
export const readLibrary = library.read
const toast = observable('')
export const useToast = toast.useValue
let timer: number
export function notify(message: string) {
  toast.set(message)
  window.clearTimeout(timer)
  timer = window.setTimeout(() => toast.set(''), 3600)
}
export function report(error: unknown) {
  notify(explain(error))
}
export async function refresh() {
  const db = await getDb()
  const [tracks, playlists] = await Promise.all([
    db.getAllFromIndex('tracks', 'createdAt'),
    db.getAll('playlists'),
  ])
  tracks.reverse()
  library.set({
    tracks,
    byId: new Map(tracks.map((track) => [track.id, track])),
    playlists: playlists.sort((a, b) => b.createdAt - a.createdAt),
  })
}
export async function like(track: Track) {
  try {
    await (await getDb()).put('tracks', { ...track, liked: !track.liked, updatedAt: Date.now() })
    await refresh()
  } catch (e) {
    report(e)
  }
}
export async function savePlaylist(playlist: Playlist, message?: string) {
  await (
    await getDb()
  ).put('playlists', {
    ...playlist,
    trackIds: [...new Set(playlist.trackIds)],
    updatedAt: Date.now(),
  })
  await refresh()
  if (message) notify(message)
}
export async function deletePlaylist(id: string) {
  await (await getDb()).delete('playlists', id)
  await refresh()
  notify('Playlist deleted')
}
