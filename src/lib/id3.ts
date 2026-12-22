import { objectSource } from './audio'
import type { Track } from '../types'
import { saveTrack, getDb } from '../db/indexedDb'
export function filenameTags(name: string) {
  const parts = name.replace(/\.mp3$/i, '').split(/\s+-\s+/)
  const artist = parts.length > 1 ? parts.shift() : 'Unknown artist'
  return {
    title: parts.join(' - ').trim() || 'Untitled',
    artist: artist?.trim() || 'Unknown artist',
  }
}
async function probe(file: File) {
  const source = objectSource(file),
    audio = new Audio()
  try {
    return await new Promise<number>((resolve, reject) => {
      const fail = () => reject(new Error('Cannot read MP3 audio. Try another copy of this file.'))
      const timeout = setTimeout(fail, 15000)
      audio.onloadedmetadata = () => {
        clearTimeout(timeout)
        if (Number.isFinite(audio.duration) && audio.duration > 0) resolve(audio.duration)
        else fail()
      }
      audio.onerror = () => {
        clearTimeout(timeout)
        fail()
      }
      audio.preload = 'metadata'
      audio.src = source.url
    })
  } finally {
    audio.removeAttribute('src')
    source.revoke()
  }
}
export async function importMp3(file: File) {
  if (!/\.mp3$/i.test(file.name) && file.type !== 'audio/mpeg')
    throw new Error('Choose an MP3 file.')
  if (!file.size) throw new Error('Empty file. Try another copy.')
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  const id = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
  const db = await getDb()
  const previous = await db.get('tracks', id)
  if (previous && !previous.missing && (await db.getKey('blobs', id))) return false
  const audio = file.slice(0, file.size, 'audio/mpeg')
  const { parseBlob } = await import('music-metadata')
  const [duration, metadata] = await Promise.all([probe(file), parseBlob(audio).catch(() => null)])
  const common = metadata?.common,
    fallback = filenameTags(file.name)
  const picture = common?.picture?.find((p) => /^image\/(png|jpe?g|webp|gif)$/i.test(p.format))
  const art = picture
    ? new Blob([new Uint8Array(picture.data)], { type: picture.format })
    : undefined
  const now = Date.now()
  const track: Track = {
    id,
    title: common?.title?.trim() || fallback.title,
    artist: common?.artist?.trim() || fallback.artist,
    album: common?.album?.trim() || 'Unknown album',
    genre: common?.genres?.[0],
    year: common?.year,
    duration,
    artworkBlobId: art ? 'art-' + id : undefined,
    createdAt: now,
    updatedAt: now,
  }
  return saveTrack(track, audio, art)
}
