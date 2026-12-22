import { Link } from 'react-router-dom'
import { usePlayer } from '../hooks/usePlayer'
import { Artwork } from '../components/Artwork'
import { Controls, Timeline, QueueButton } from '../components/PlayerBar'
import { Like } from '../components/SongList'
import { useDialog } from '../components/dialogs'
import { ListPlus } from 'lucide-react'
export function NowPlaying() {
  const { current } = usePlayer()
  const open = useDialog()
  return (
    <section className="now">
      <h1>Now Playing</h1>
      <Artwork track={current} large />
      {current ? (
        <>
          <div className="flex items-center gap-3 w-full justify-between">
            <div className="min-w-0">
              <h2 className="truncate">{current.title}</h2>
              <p className="truncate">
                {current.artist} · {current.album}
              </p>
            </div>
            <Like track={current} />
          </div>
          <Timeline />
          <Controls />
          <div className="flex gap-2">
            <button className="secondary" onClick={() => open({ kind: 'pick', ids: [current.id] })}>
              <ListPlus />
              Add to playlist
            </button>
            <QueueButton full />
          </div>
        </>
      ) : (
        <>
          <p>Choose a song to start listening.</p>
          <Link className="primary" to="/songs">
            All Songs
          </Link>
          <QueueButton full />
        </>
      )}
    </section>
  )
}
