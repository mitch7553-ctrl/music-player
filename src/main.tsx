import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { getDb } from './db/indexedDb'
import { notify, refresh } from './hooks/useIndexedDb'
import type { AppSettings } from './types'
import { initializePlayer } from './hooks/usePlayer'
import { useEffect } from 'react'
import App from './App'
import './styles/tailwind.css'
const root = createRoot(document.getElementById('root')!)
function PlayerApp({ saved }: { saved?: AppSettings }) {
  useEffect(() => initializePlayer(saved), [saved])
  return (
    <BrowserRouter>
      <App />
    </BrowserRouter>
  )
}
async function boot() {
  if (import.meta.env.DEV && import.meta.env.VITE_SEED_DEMO === 'true') {
    await (await import('./lib/demo')).seedDemo()
  }
  await refresh()
  const saved = await (await getDb()).get('app', 'settings')
  root.render(<PlayerApp saved={saved} />)
}
boot().catch((error) => {
  console.error(error)
  root.render(
    <div className="empty">
      <h1>Library unavailable</h1>
      <p>Allow site storage, free up disk space and close older Sonora tabs. Then reload.</p>
      <button className="primary" onClick={() => location.reload()}>
        Reload
      </button>
    </div>,
  )
})
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/sw.js')
    .catch(() => notify('Offline setup failed. Reload while online to retry.'))
}
