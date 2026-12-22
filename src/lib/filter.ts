import type { Track } from '../types'
export function matches(track: Track, query: string) {
  return [track.title, track.artist, track.album, track.genre].some((text) =>
    text?.toLowerCase().includes(query.trim().toLowerCase()),
  )
}
