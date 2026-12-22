import { useSearchParams, Link } from 'react-router-dom'
import { CloudUpload } from 'lucide-react'
import { useIndexedDb } from '../hooks/useIndexedDb'
import { SongList } from '../components/SongList'
export function Songs({ liked = false }: { liked?: boolean }) {
  const { tracks } = useIndexedDb()
  const [params] = useSearchParams()
  if (!tracks.length && !liked)
    return (
      <>
        <section className="hero">
          <h1>All Songs</h1>
          <p>Your music, stored on this device.</p>
          <Link className="primary" to="/upload">
            <CloudUpload />
            Import MP3s
          </Link>
        </section>
        <div className="empty">
          <h2>Your library is empty</h2>
          <p>
            {navigator.onLine
              ? 'Upload your first MP3s to listen offline.'
              : 'You’re offline. You can still import MP3s from this device.'}
          </p>
        </div>
      </>
    )
  return (
    <SongList
      key={String(liked)}
      title={liked ? 'Liked Songs' : 'All Songs'}
      tracks={liked ? tracks.filter((t) => t.liked) : tracks}
      query={params.get('q') ?? ''}
    />
  )
}
