import { ChevronLeft, Pencil, Trash2 } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useIndexedDb } from '../hooks/useIndexedDb'
import { SongList } from '../components/SongList'
import { useDialog } from '../components/dialogs'
export function PlaylistDetail() {
  const { id } = useParams(),
    [params] = useSearchParams()
  const { playlists, byId } = useIndexedDb()
  const open = useDialog()
  const playlist = playlists.find((p) => p.id === id)
  if (!playlist) return <Link to="/playlists">Playlist unavailable. Back to playlists</Link>
  const tracks = playlist.trackIds.flatMap((key) => byId.get(key) ?? [])
  return (
    <>
      <div className="flex gap-2 items-center pb-4">
        <Link className="flex items-center mr-auto" to="/playlists">
          <ChevronLeft size={18} />
          Playlists
        </Link>
        <button
          className="tool"
          aria-label="Rename playlist"
          onClick={() => open({ kind: 'rename', playlist })}
        >
          <Pencil />
          <span>Rename</span>
        </button>
        <button
          className="tool"
          aria-label="Delete playlist"
          onClick={() => open({ kind: 'delete', playlist })}
        >
          <Trash2 />
          <span>Delete</span>
        </button>
      </div>
      <SongList
        key={id}
        title={playlist.name}
        tracks={tracks}
        query={params.get('q') ?? ''}
        playlist={playlist}
      />
    </>
  )
}
