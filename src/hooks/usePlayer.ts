import { useSyncExternalStore } from 'react'
import { defaults, type AppSettings, type Queue } from '../types'
import { getDb } from '../db/indexedDb'
import { dequeue, enqueue, reorder, shuffled } from '../lib/queue'
import { notify, readLibrary, report, useIndexedDb } from './useIndexedDb'
import { objectSource } from '../lib/audio'

const audio = new Audio()
audio.preload = 'metadata'
let state = { ...defaults, playing: false, drawer: false }
const read = () => state
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
function patch(changes: Partial<typeof state>) {
  state = { ...state, ...changes }
  listeners.forEach((listener) => listener())
}
let source: ReturnType<typeof objectSource> | undefined
let cover: ReturnType<typeof objectSource> | undefined
// A slow blob read or play() promise can finish after a skip. Only the newest
// generation may set a source or report playback errors.
let generation = 0
let requested = false
let lastSaved = 0
let unshuffled: string[] | undefined
let seekTimer: number

function persist() {
  const { lastQueue, lastTrackId, volume, theme, repeat, shuffle } = state
  const lastPosition = position()
  lastSaved = Date.now()
  getDb()
    .then((db) =>
      db.put(
        'app',
        { lastQueue, lastTrackId, volume, theme, repeat, shuffle, lastPosition },
        'settings',
      ),
    )
    .catch(report)
}
function position() {
  return source && audio.readyState ? audio.currentTime : state.lastPosition
}
function release() {
  generation++
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  source?.revoke()
  cover?.revoke()
  source = cover = undefined
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null
}
function mediaPosition() {
  if (!('mediaSession' in navigator) || !Number.isFinite(audio.duration) || audio.duration <= 0)
    return
  navigator.mediaSession.setPositionState?.({
    duration: audio.duration,
    position: Math.min(audio.currentTime, audio.duration),
    playbackRate: 1,
  })
}
async function play() {
  if (!state.lastTrackId) return
  requested = true
  if (!source) {
    await loadCurrent(true)
    return
  }
  const version = generation
  try {
    await audio.play()
  } catch (e) {
    if (version !== generation || !requested) return
    requested = false
    patch({ playing: false })
    notify(
      e instanceof DOMException && e.name === 'NotAllowedError'
        ? 'Press play to resume audio.'
        : 'Cannot play this file. Check the original MP3 or try another copy.',
    )
  }
}
function pause() {
  requested = false
  audio.pause()
  patch({ playing: false })
  persist()
}
async function loadCurrent(autoplay: boolean) {
  release()
  requested = autoplay
  patch({ playing: false })
  const track = readLibrary().byId.get(state.lastTrackId ?? '')
  if (!track) return
  const version = generation
  try {
    const db = await getDb()
    const [data, art] = await Promise.all([
      db.get('blobs', track.id),
      track.artworkBlobId ? db.get('blobs', track.artworkBlobId) : undefined,
    ])
    if (version !== generation) return
    if (!data?.blob.size || data.type !== 'audio') {
      requested = false
      notify('Audio missing. Upload the original MP3 to relink it.')
      return
    }
    let blob = data.blob
    if (import.meta.env.DEV && track.id.startsWith('demo-')) {
      const { expandDemo } = await import('../lib/demo')
      if (version !== generation) return
      blob = expandDemo(blob, track.duration)
    }
    source = objectSource(blob)
    audio.src = source.url
    if (state.lastPosition > 0) audio.currentTime = state.lastPosition
    if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
      try {
        if (art) cover = objectSource(art.blob)
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artist,
          album: track.album,
          artwork: [
            { src: cover?.url ?? '/icons/icon-512.png', type: art?.blob.type ?? 'image/png' },
          ],
        })
      } catch {
        // Unsupported lock-screen artwork must not interrupt local playback.
      }
    }
    if (requested) await play()
  } catch (e) {
    if (version === generation) {
      requested = false
      report(e)
    }
  }
}
function setQueue(lastQueue: Queue, autoplay?: boolean) {
  const lastTrackId = lastQueue.ids[lastQueue.index]
  const change = autoplay !== undefined || lastTrackId !== state.lastTrackId
  patch({ lastQueue, lastTrackId, ...(change ? { lastPosition: 0 } : {}) })
  if (change) void loadCurrent(autoplay ?? false)
  persist()
}
function select(index: number) {
  if (state.lastQueue.ids[index]) setQueue({ ...state.lastQueue, index }, true)
}
function seek(seconds: number) {
  if (!state.lastTrackId || !Number.isFinite(seconds)) return
  const value = Math.max(
    0,
    Math.min(seconds, readLibrary().byId.get(state.lastTrackId)?.duration ?? 0),
  )
  if (source) audio.currentTime = value
  patch({ lastPosition: value })
  mediaPosition()
  window.clearTimeout(seekTimer)
  seekTimer = window.setTimeout(persist, 200)
}
function next(ended = false) {
  const { index, ids } = state.lastQueue
  if (!ids.length) return
  if (ended && state.repeat === 'one') {
    seek(0)
    void play()
  } else if (index + 1 < ids.length) select(index + 1)
  else if (state.repeat === 'all' || !ended) select(0)
  else {
    pause()
    seek(0)
  }
}
function previous() {
  const { index, ids } = state.lastQueue
  if (position() > 3 || (!index && state.repeat !== 'all')) seek(0)
  else select(index - 1 < 0 ? ids.length - 1 : index - 1)
}
function playable(ids: string[]) {
  const { byId } = readLibrary()
  return ids.filter((id) => {
    const track = byId.get(id)
    return track && !track.missing
  })
}
function start(ids: string[], index?: number, shuffle = false) {
  const valid = playable(ids)
  if (!valid.length || (index !== undefined && !shuffle && !valid.includes(ids[index]))) {
    notify('Upload the original MP3s to play these songs.')
    return
  }
  unshuffled = undefined
  patch({ shuffle })
  setQueue(
    {
      ids: shuffle ? shuffled(valid) : valid,
      index: shuffle || index === undefined ? 0 : valid.indexOf(ids[index]),
    },
    true,
  )
}
function add(ids: string[], next = false) {
  const valid = playable(ids)
  if (!valid.length) {
    notify('Upload the original MP3s to queue these songs.')
    return
  }
  unshuffled = undefined
  setQueue(enqueue(state.lastQueue, valid, next))
  notify(next ? 'Playing next' : valid.length + ' added to queue')
}
function shuffle() {
  const { ids, index } = state.lastQueue
  const future = ids.slice(index + 1)
  const ordered = state.shuffle ? (unshuffled ?? future) : shuffled(future)
  unshuffled = state.shuffle ? undefined : future
  patch({ shuffle: !state.shuffle })
  setQueue({ ids: [...ids.slice(0, index + 1), ...ordered], index })
}
function settings(changes: Partial<Pick<AppSettings, 'volume' | 'theme' | 'repeat'>>) {
  patch(changes)
  audio.volume = state.volume
  persist()
}
const actions = {
  play,
  pause,
  seek,
  position,
  previous,
  next: () => next(),
  toggle: () => (state.playing ? pause() : void play()),
  select,
  start,
  add,
  shuffle,
  repeat: () =>
    settings({ repeat: state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off' }),
  volume: (volume: number) => settings({ volume }),
  theme: () => settings({ theme: state.theme === 'dark' ? 'light' : 'dark' }),
  drawer: () => patch({ drawer: !state.drawer }),
  move: (from: number, to: number) => {
    unshuffled = undefined
    setQueue(reorder(state.lastQueue, from, to))
  },
  remove: (index: number) => {
    unshuffled = undefined
    setQueue(
      dequeue(state.lastQueue, index),
      index === state.lastQueue.index ? state.playing : undefined,
    )
  },
  clear: () => {
    unshuffled = undefined
    setQueue({ ids: [], index: -1 })
    notify('Queue cleared')
  },
}
export function usePlayer() {
  const value = useSyncExternalStore(subscribe, read)
  const { byId } = useIndexedDb()
  return {
    ...value,
    queue: value.lastQueue,
    current: byId.get(value.lastTrackId ?? ''),
    actions,
  }
}
function bindSession() {
  if (!('mediaSession' in navigator)) return
  const handlers: Partial<Record<MediaSessionAction, MediaSessionActionHandler>> = {
    play,
    pause,
    previoustrack: previous,
    nexttrack: actions.next,
    seekto: (d) => seek(d.seekTime ?? position()),
    seekbackward: (d) => seek(position() - (d.seekOffset ?? 10)),
    seekforward: (d) => seek(position() + (d.seekOffset ?? 10)),
  }
  for (const [action, handler] of Object.entries(handlers)) {
    try {
      navigator.mediaSession.setActionHandler(action as MediaSessionAction, handler)
    } catch {
      /* Optional hardware actions vary by browser. */
    }
  }
}
function status(playing: boolean) {
  patch({ playing })
  if ('mediaSession' in navigator)
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'
  mediaPosition()
}
function saveHidden() {
  if (document.hidden) persist()
}
export function initializePlayer(saved: AppSettings = defaults) {
  const ids = playable(saved.lastQueue.ids)
  const index =
    ids[saved.lastQueue.index] === saved.lastTrackId
      ? saved.lastQueue.index
      : ids.indexOf(saved.lastTrackId ?? '')
  const queue = { ids, index: ids.length ? Math.max(0, index) : -1 }
  patch({
    ...saved,
    lastQueue: queue,
    lastTrackId: ids[queue.index],
    lastPosition: index >= 0 ? saved.lastPosition : 0,
  })
  audio.volume = state.volume
  audio.onplaying = () => status(true)
  audio.onpause = () => {
    if (audio.paused) status(false)
  }
  audio.onended = () => next(true)
  audio.onerror = () => {
    if (source) {
      requested = false
      status(false)
      notify('Could not decode audio. Try an intact MP3 file.')
    }
  }
  audio.onloadedmetadata = mediaPosition
  audio.ontimeupdate = () => {
    if (!audio.paused && Date.now() - lastSaved > 3000) persist()
  }
  bindSession()
  document.addEventListener('visibilitychange', saveHidden)
  window.addEventListener('pagehide', persist)
  void loadCurrent(false)
  return () => {
    window.clearTimeout(seekTimer)
    document.removeEventListener('visibilitychange', saveHidden)
    window.removeEventListener('pagehide', persist)
    release()
  }
}
