import { useEffect, useRef, useState } from 'react'
import { Download, Plus, Sun, Upload, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { deletePlaylist, report, savePlaylist, useIndexedDb } from '../hooks/useIndexedDb'
import { usePlayer } from '../hooks/usePlayer'
import { exportLibrary, restoreLibrary } from '../lib/backup'
import { matches } from '../lib/filter'
import type { Playlist } from '../types'
import { Artwork } from './Artwork'
import { SearchBar } from './SearchBar'
import { useDialog, type DialogState } from './dialogs'
const titles = {
  settings: 'Settings',
  pick: 'Add to playlist',
  create: 'New playlist',
  rename: 'Rename playlist',
  delete: 'Delete playlist?',
  tracks: 'Add songs',
}
export function DialogHost({ dialog, close }: { dialog: DialogState; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const open = useDialog()
  const { theme, actions } = usePlayer()
  const navigate = useNavigate()
  const { tracks, playlists } = useIndexedDb()
  const p = 'playlist' in dialog ? dialog.playlist : undefined
  const [name, setName] = useState(p?.name ?? '')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    el.querySelector<HTMLInputElement>('input[type=text]')?.focus()
    return () => el.close()
  }, [])
  async function run(operation: () => Promise<void>) {
    setBusy(true)
    try {
      await operation()
      close()
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? 'Invalid JSON. Choose a Sonora backup.'
          : e instanceof Error
            ? e.message
            : 'Please try again.',
      )
      setBusy(false)
    }
  }
  function append(target: Playlist, ids: string[]) {
    return run(() =>
      savePlaylist(
        { ...target, trackIds: [...target.trackIds, ...ids] },
        'Saved to ' + target.name,
      ),
    )
  }
  const options = tracks.filter((t) => !p?.trackIds.includes(t.id) && matches(t, query))
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal">
        <header>
          <h2 id="dialog-title">{titles[dialog.kind]}</h2>
          <button className="icon" onClick={close} aria-label="Close dialog">
            <X />
          </button>
        </header>
        {dialog.kind === 'settings' && (
          <>
            <button className="secondary" onClick={actions.theme}>
              <Sun />
              Use {theme === 'dark' ? 'light' : 'dark'} theme
            </button>
            <h3>Library backup</h3>
            <p>
              Export songs, likes and playlists as JSON. Audio and artwork stay on this device.
              Restore merges new entries and keeps existing ones. Upload the original MP3s to
              reconnect missing songs.
            </p>
            <button className="secondary" onClick={() => exportLibrary().catch(report)}>
              <Download />
              Export metadata
            </button>
            <label className="secondary relative cursor-pointer focus-within:ring-2">
              <Upload />
              Restore backup
              <input
                type="file"
                accept=".json,application/json"
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void run(() => restoreLibrary(file))
                  e.target.value = ''
                }}
              />
            </label>
          </>
        )}
        {dialog.kind === 'pick' && (
          <>
            <button className="secondary" onClick={() => open({ kind: 'create', ids: dialog.ids })}>
              <Plus />
              New playlist
            </button>
            {playlists.map((item) => (
              <button
                className="choice"
                disabled={busy || dialog.ids.every((id) => item.trackIds.includes(id))}
                key={item.id}
                onClick={() => append(item, dialog.ids)}
              >
                <Artwork track={tracks.find((t) => t.id === item.trackIds[0])} />
                <span className="truncate">{item.name}</span>
                {dialog.ids.every((id) => item.trackIds.includes(id)) && (
                  <small>Already added</small>
                )}
              </button>
            ))}
          </>
        )}
        {(dialog.kind === 'create' || dialog.kind === 'rename') && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!name.trim()) return
              const now = Date.now()
              const playlist = {
                ...(p ?? {
                  id: crypto.randomUUID(),
                  trackIds: 'ids' in dialog ? dialog.ids : [],
                  createdAt: now,
                  updatedAt: now,
                }),
                name: name.trim(),
              }
              void run(async () => {
                await savePlaylist(playlist, p ? 'Playlist renamed' : 'Playlist created')
                if (!p && !playlist.trackIds.length) navigate('/playlists/' + playlist.id)
              })
            }}
          >
            <label>
              Playlist name
              <input
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
            <button disabled={busy || !name.trim()} className="primary">
              {p ? 'Save changes' : 'Create playlist'}
            </button>
          </form>
        )}
        {p && dialog.kind === 'delete' && (
          <>
            <p>Remove “{p.name}”? Your songs will stay in the library.</p>
            <button
              className="danger"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await deletePlaylist(p.id)
                  navigate('/playlists')
                })
              }
            >
              Delete playlist
            </button>
          </>
        )}
        {p && dialog.kind === 'tracks' && (
          <>
            <SearchBar value={query} onChange={setQuery} />
            <div className="overflow-auto max-h-[42dvh]">
              {options.length ? (
                options.map((t) => (
                  <label className="choice" key={t.id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(t.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, t.id]
                            : selected.filter((id) => id !== t.id),
                        )
                      }
                    />
                    <Artwork track={t} />
                    <span className="track-info">
                      {t.title}
                      <small>{t.artist}</small>
                    </span>
                  </label>
                ))
              ) : (
                <p>{query ? 'No results.' : 'No more songs to add. Upload more MP3s first.'}</p>
              )}
            </div>
            <button
              className="primary"
              disabled={busy || !selected.length}
              onClick={() => append(p, selected)}
            >
              Add {selected.length} songs
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </dialog>
  )
}
