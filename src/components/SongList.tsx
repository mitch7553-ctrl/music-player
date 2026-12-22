import { useMemo, useState } from 'react'
import {
  CheckSquare,
  ChevronDown,
  Clock3,
  Heart,
  ListEnd,
  ListMusic,
  ListPlus,
  Play,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
  ArrowDownWideNarrow,
  AudioLines,
  Pause,
  Shuffle,
} from 'lucide-react'
import type { Track, Playlist } from '../types'
import { like, report, savePlaylist } from '../hooks/useIndexedDb'
import { usePlayer } from '../hooks/usePlayer'
import { useDialog } from './dialogs'
import { matches } from '../lib/filter'
import { time, totalDuration } from '../lib/audio'
import { move } from '../lib/queue'
import { Artwork } from './Artwork'
import { Menu } from './Menu'
import { Sortable, SortableRow } from './Sortable'
export function Like({ track }: { track: Track }) {
  return (
    <button
      aria-label={'Like ' + track.title}
      aria-pressed={!!track.liked}
      className="icon like"
      onClick={() => like(track)}
    >
      <Heart size={17} fill={track.liked ? 'currentColor' : 'none'} />
    </button>
  )
}
const sorts = ['Recently added', 'Title', 'Artist', 'Album', 'Duration']
export function SongList({
  title,
  tracks,
  query,
  playlist,
}: {
  title: string
  tracks: Track[]
  query: string
  playlist?: Playlist
}) {
  const { actions, current, playing } = usePlayer()
  const open = useDialog()
  const [sort, setSort] = useState(playlist ? 'Playlist order' : sorts[0])
  const [genre, setGenre] = useState('')
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const genres = useMemo(
    () => [...new Set(tracks.map((t) => t.genre ?? 'Unknown genre'))].sort(),
    [tracks],
  )
  const visible = useMemo(() => {
    const result = tracks.filter(
      (t) => matches(t, query) && (!genre || (t.genre ?? 'Unknown genre') === genre),
    )
    if (sort === 'Recently added') result.sort((a, b) => b.createdAt - a.createdAt)
    if (sort === 'Duration') result.sort((a, b) => a.duration - b.duration)
    if (sort === 'Title' || sort === 'Artist' || sort === 'Album') {
      const key = sort.toLowerCase() as 'title' | 'artist' | 'album'
      result.sort((a, b) => a[key].localeCompare(b[key], undefined, { numeric: true }))
    }
    return result
  }, [query, genre, sort, tracks])
  const ids = visible.map((t) => t.id)
  const canDrag = playlist && sort === 'Playlist order' && !query && !genre && !selecting
  function reset() {
    setSelecting(false)
    setSelected([])
  }
  function toggle(id: string) {
    setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  }
  const rows = visible.map((track, i) => {
    const active = track.id === current?.id
    const row = (
      <div
        key={track.id}
        className={
          'song row-grid' +
          (active ? ' current' : '') +
          (selected.includes(track.id) ? ' picked' : '')
        }
      >
        {selecting ? (
          <input
            type="checkbox"
            checked={selected.includes(track.id)}
            onChange={() => toggle(track.id)}
            aria-label={'Select ' + track.title}
          />
        ) : (
          <button
            className="number"
            aria-label={(active && playing ? 'Pause ' : 'Play ') + track.title}
            onClick={() => (active ? actions.toggle() : actions.start(ids, i))}
          >
            <span>{active ? <AudioLines size={18} /> : i + 1}</span>
            {active && playing ? <Pause /> : <Play />}
          </button>
        )}
        <button
          className="song-main"
          onClick={() =>
            selecting ? toggle(track.id) : active ? actions.toggle() : actions.start(ids, i)
          }
        >
          <Artwork track={track} />
          <span className="track-info">
            {track.title}
            <small>
              {track.missing ? 'Relink original MP3 · ' : ''}
              {track.artist}
            </small>
          </span>
        </button>
        <span className="album truncate">{track.album}</span>
        <span className="genre truncate">{track.genre || '—'}</span>
        <Like track={track} />
        <span className="duration">{time(track.duration)}</span>
        <Menu label={'Options for ' + track.title}>
          <button onClick={() => actions.add([track.id], true)}>
            <ListMusic />
            Play next
          </button>
          <button onClick={() => actions.add([track.id])}>
            <ListEnd />
            Add to queue
          </button>
          <button onClick={() => open({ kind: 'pick', ids: [track.id] })}>
            <ListPlus />
            Add to playlist
          </button>
          <button
            onClick={() => {
              setSelecting(true)
              toggle(track.id)
            }}
          >
            <CheckSquare />
            {selected.includes(track.id) ? 'Deselect' : 'Select'}
          </button>
          {playlist && (
            <button
              onClick={() =>
                savePlaylist(
                  { ...playlist, trackIds: playlist.trackIds.filter((id) => id !== track.id) },
                  'Removed from playlist',
                ).catch(report)
              }
            >
              <Trash2 />
              Remove from playlist
            </button>
          )}
        </Menu>
      </div>
    )
    return canDrag ? (
      <SortableRow key={track.id} id={track.id} label={track.title}>
        {row}
      </SortableRow>
    ) : (
      row
    )
  })
  return (
    <>
      <section className="hero">
        <h1>{title}</h1>
        <div className="summary">
          {tracks.length} {tracks.length === 1 ? 'song' : 'songs'} <span>•</span>{' '}
          {totalDuration(tracks)}
        </div>
        <div className="flex gap-3">
          <button className="primary" disabled={!visible.length} onClick={() => actions.start(ids)}>
            <Play fill="currentColor" />
            Play all
          </button>
          <button
            className="glass"
            disabled={!visible.length}
            onClick={() => actions.start(ids, 0, true)}
          >
            <Shuffle />
            Shuffle
          </button>
          {playlist && (
            <button
              aria-label="Add to queue"
              className="glass"
              disabled={!visible.length}
              onClick={() => actions.add(ids)}
            >
              <ListEnd />
              <span className="hidden sm:block">Add to queue</span>
            </button>
          )}
        </div>
      </section>
      <div className="toolbar">
        {selecting ? (
          <>
            <strong>{selected.length} selected</strong>
            <div className="flex-1" />
            <button
              className="secondary"
              disabled={!selected.length}
              aria-label="Add selected to playlist"
              onClick={() => {
                open({ kind: 'pick', ids: selected })
                reset()
              }}
            >
              <ListPlus />
              <span>Add to playlist</span>
            </button>
            <button
              className="secondary"
              disabled={!selected.length}
              aria-label="Add selected to queue"
              onClick={() => {
                actions.add(selected)
                reset()
              }}
            >
              <ListEnd />
              <span>Add to queue</span>
            </button>
            <button className="icon" aria-label="Cancel selection" onClick={reset}>
              <X />
            </button>
          </>
        ) : (
          <>
            <h2>Tracks</h2>
            <span className="count">{visible.length}</span>
            <div className="flex-1" />
            {playlist && (
              <button
                className="secondary"
                aria-label="Add songs"
                onClick={() => open({ kind: 'tracks', playlist })}
              >
                <Plus />
                <span>Add songs</span>
              </button>
            )}
            <button className="tool" aria-label="Select songs" onClick={() => setSelecting(true)}>
              <CheckSquare />
              <span>Select</span>
            </button>
            <label className={'tool' + (genre ? ' chosen' : '')}>
              <SlidersHorizontal />
              <span>{genre || 'Filter'}</span>
              <select
                aria-label="Filter by genre"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
              >
                <option value="">All genres</option>
                {genres.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            <label className="tool">
              <ArrowDownWideNarrow />
              <span>{sort}</span>
              <ChevronDown size={14} />
              <select
                value={sort}
                aria-label="Sort songs"
                onChange={(e) => setSort(e.target.value)}
              >
                {(playlist ? ['Playlist order', ...sorts] : sorts).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>
      {visible.length ? (
        <div className={canDrag ? 'with-grips' : ''}>
          <div className="table-head row-grid">
            {selecting ? (
              <input
                aria-label="Select all visible songs"
                type="checkbox"
                checked={ids.every((id) => selected.includes(id))}
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...new Set([...selected, ...ids])]
                      : selected.filter((id) => !ids.includes(id)),
                  )
                }
              />
            ) : (
              <span>#</span>
            )}
            <span>Title</span>
            <span className="album">Album</span>
            <span className="genre">Genre</span>
            <span />
            <span className="duration" aria-label="Duration">
              <Clock3 size={15} />
            </span>
            <span />
          </div>
          {canDrag ? (
            <Sortable
              items={ids}
              onMove={(from, to) =>
                savePlaylist({ ...playlist, trackIds: move(ids, from, to) }).catch(report)
              }
            >
              {rows}
            </Sortable>
          ) : (
            rows
          )}
        </div>
      ) : (
        <div className="empty">
          <ListMusic />
          <h2>{tracks.length ? 'No matching tracks' : 'No songs yet'}</h2>
          <p>
            {tracks.length
              ? 'Try a different search or genre.'
              : playlist
                ? 'Add songs from your library to start this playlist.'
                : 'Tap the heart on any track to save it here.'}
          </p>
        </div>
      )}
    </>
  )
}
