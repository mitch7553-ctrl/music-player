import { Plus } from 'lucide-react'
import { useIndexedDb } from '../hooks/useIndexedDb'
import { PlaylistCard } from '../components/PlaylistCard'
import { useDialog } from '../components/dialogs'
export function Playlists() {
  const { playlists } = useIndexedDb()
  const open = useDialog()
  return (
    <>
      <header className="page-heading">
        <h1>Playlists</h1>
        <button className="primary" onClick={() => open({ kind: 'create', ids: [] })}>
          <Plus />
          New playlist
        </button>
      </header>
      {playlists.length ? (
        <div className="cards">
          {playlists.map((p) => (
            <PlaylistCard key={p.id} playlist={p} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <h2>No playlists yet</h2>
          <p>Create a playlist to organize your favorite songs.</p>
        </div>
      )}
    </>
  )
}
