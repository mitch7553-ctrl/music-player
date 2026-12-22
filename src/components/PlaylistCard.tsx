import { NavLink } from 'react-router-dom'
import type { Playlist } from '../types'
import { useIndexedDb } from '../hooks/useIndexedDb'
import { Artwork } from './Artwork'
export function PlaylistCard({
  playlist,
  compact = false,
}: {
  playlist: Playlist
  compact?: boolean
}) {
  const { byId } = useIndexedDb()
  return (
    <NavLink
      className={compact ? 'playlist-link' : 'playlist-card'}
      to={'/playlists/' + playlist.id}
    >
      <Artwork track={byId.get(playlist.trackIds[0])} large={!compact} />
      <span className="track-info">
        {playlist.name}
        {!compact && <small>{playlist.trackIds.length} songs</small>}
      </span>
    </NavLink>
  )
}
