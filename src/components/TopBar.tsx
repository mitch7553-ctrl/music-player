import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Settings, Upload } from 'lucide-react'
import { SearchBar } from './SearchBar'
import { useDialog } from './dialogs'
export function TopBar() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const open = useDialog()
  const playlist = pathname.startsWith('/playlists/')
  const path = playlist || pathname === '/liked' ? pathname : '/songs'
  return (
    <header className="topbar">
      <SearchBar
        value={params.get('q') ?? ''}
        placeholder={playlist ? 'Search this playlist...' : undefined}
        shortcut
        onChange={(q) =>
          navigate(
            { pathname: path, search: q ? '?' + new URLSearchParams({ q }) : '' },
            { replace: true },
          )
        }
      />
      <Link className="primary ml-auto" aria-label="Upload" to="/upload">
        <Upload />
        <span>Upload</span>
      </Link>
      <button
        className="icon settings"
        aria-label="Settings"
        onClick={() => open({ kind: 'settings' })}
      >
        <Settings />
      </button>
    </header>
  )
}
