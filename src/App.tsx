import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, Navigate, useLocation } from 'react-router-dom'
import { AudioLines, Heart, LibraryBig, ListMusic, Plus, HardDrive, Disc3 } from 'lucide-react'
import { useIndexedDb, useToast } from './hooks/useIndexedDb'
import { usePlayer } from './hooks/usePlayer'
import { DialogContext, type DialogState, useDialog } from './components/dialogs'
import { DialogHost } from './components/DialogHost'
import { PlayerBar } from './components/PlayerBar'
import { PlaylistCard } from './components/PlaylistCard'
import { QueueDrawer } from './components/QueueDrawer'
import { TopBar } from './components/TopBar'
import { Songs } from './pages/Songs'
import { Playlists } from './pages/Playlists'
import { PlaylistDetail } from './pages/PlaylistDetail'
import { NowPlaying } from './pages/NowPlaying'
import { Upload } from './pages/Upload'

function Sidebar() {
  const { playlists, tracks } = useIndexedDb()
  const open = useDialog()
  const [usage, setUsage] = useState('')
  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then(({ usage }) => {
        if (usage)
          setUsage(
            usage > 1e9 ? (usage / 1e9).toFixed(1) + ' GB' : (usage / 1e6).toFixed(1) + ' MB',
          )
      })
      .catch(() => {})
  }, [tracks.length])
  return (
    <aside className="sidebar">
      <Link to="/songs" className="brand">
        <svg viewBox="0 0 38 38" aria-hidden="true">
          <path
            d="M3 16v6m8-13v20m8-26v32m8-24v16m8-12v8"
            stroke="currentColor"
            strokeWidth="4.8"
            strokeLinecap="round"
          />
        </svg>
        Sonora
      </Link>
      <div className="nav-label">Library</div>
      <nav aria-label="Library">
        <NavLink to="/songs">
          <LibraryBig />
          All Songs
        </NavLink>
        <NavLink to="/liked">
          <Heart />
          Liked Songs
        </NavLink>
        <NavLink to="/playlists">
          <ListMusic />
          Playlists
        </NavLink>
        <NavLink to="/now-playing">
          <Disc3 />
          Now Playing
        </NavLink>
      </nav>
      <section className="shortcuts">
        <div className="nav-label">
          My playlists
          <button
            className="icon"
            onClick={() => open({ kind: 'create', ids: [] })}
            aria-label="Create playlist"
          >
            <Plus />
          </button>
        </div>
        {playlists.map((p) => (
          <PlaylistCard key={p.id} playlist={p} compact />
        ))}
        {!playlists.length && (
          <button className="playlist-link" onClick={() => open({ kind: 'create', ids: [] })}>
            <Plus />
            New playlist
          </button>
        )}
      </section>
      <div className="device">
        <HardDrive />
        <span>
          Local storage<small>{usage ? usage + ' used' : 'On this device'}</small>
        </span>
      </div>
    </aside>
  )
}
export default function App() {
  const [dialog, setDialog] = useState<DialogState>()
  const { theme, drawer, actions } = usePlayer()
  const toast = useToast()
  const { pathname } = useLocation()
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <DialogContext.Provider value={setDialog}>
      <a className="skip" href="#content">
        Skip to music
      </a>
      <Sidebar />
      <div className="workspace">
        <TopBar />
        <main id="content" tabIndex={-1}>
          <Routes>
            <Route path="/songs" element={<Songs />} />
            <Route path="/liked" element={<Songs liked />} />
            <Route path="/upload" element={<Upload />} />
            <Route path="/playlists" element={<Playlists />} />
            <Route path="/playlists/:id" element={<PlaylistDetail />} />
            <Route path="/now-playing" element={<NowPlaying />} />
            <Route path="*" element={<Navigate to="/songs" replace />} />
          </Routes>
        </main>
      </div>
      {drawer && <button className="shade" aria-label="Dismiss queue" onClick={actions.drawer} />}
      <QueueDrawer />
      <PlayerBar />
      {dialog && (
        <DialogHost key={dialog.kind} dialog={dialog} close={() => setDialog(undefined)} />
      )}
      <div role="status" className="toast">
        {toast && (
          <>
            <AudioLines size={18} />
            {toast}
          </>
        )}
      </div>
    </DialogContext.Provider>
  )
}
