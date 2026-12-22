import { useEffect, useRef } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { usePlayer } from '../hooks/usePlayer'
import { useIndexedDb } from '../hooks/useIndexedDb'
import { Artwork } from './Artwork'
import { Sortable, SortableRow } from './Sortable'
import { time } from '../lib/audio'

export function QueueDrawer() {
  const { current, queue, drawer, actions } = usePlayer()
  const { byId } = useIndexedDb()
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!drawer) return
    const trigger = document.activeElement
    close.current?.focus()
    function escape(e: KeyboardEvent) {
      if (
        e.key === 'Escape' &&
        !e.defaultPrevented &&
        !document.querySelector('dialog[open],.dragging')
      )
        actions.drawer()
    }
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('keydown', escape)
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true })
    }
  }, [drawer, actions])
  const offset = queue.index + 1
  const upcoming = queue.ids.slice(offset)
  const occurrences = new Map<string, number>()
  const keys = upcoming.map((id) => {
    const count = (occurrences.get(id) ?? 0) + 1
    occurrences.set(id, count)
    return id + ':' + count
  })
  return (
    <aside id="queue" hidden={!drawer} className="drawer" aria-label="Play queue">
      {drawer && (
        <>
          <header>
            <h2>Queue</h2>
            <button className="tool ml-auto" disabled={!current} onClick={actions.clear}>
              Clear queue
            </button>
            <button
              ref={close}
              aria-label="Collapse queue"
              className="icon"
              onClick={actions.drawer}
            >
              <ChevronDown />
            </button>
          </header>
          {current && (
            <>
              <h3>Now playing</h3>
              <div className="choice text-accent">
                <Artwork track={current} />
                <span className="track-info flex-1">
                  {current.title}
                  <small>{current.artist}</small>
                </span>
                <span>{time(current.duration)}</span>
              </div>
            </>
          )}
          <h3>Up next · {upcoming.length}</h3>
          {!upcoming.length ? (
            <p>Add songs from your library or a playlist.</p>
          ) : (
            <Sortable items={keys} onMove={(from, to) => actions.move(from + offset, to + offset)}>
              {upcoming.map((id, i) => {
                const track = byId.get(id)!
                return (
                  <SortableRow key={keys[i]} id={keys[i]} label={track.title}>
                    <button className="song-main flex-1" onClick={() => actions.select(offset + i)}>
                      <Artwork track={track} />
                      <span className="track-info">
                        {track.title}
                        <small>{track.artist}</small>
                      </span>
                    </button>
                    <button
                      aria-label={'Remove ' + track.title}
                      className="icon"
                      onClick={() => actions.remove(offset + i)}
                    >
                      <X size={16} />
                    </button>
                  </SortableRow>
                )
              })}
            </Sortable>
          )}
        </>
      )}
    </aside>
  )
}
