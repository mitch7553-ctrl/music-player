import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ListMusic,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { usePlayer } from '../hooks/usePlayer'
import { Artwork } from './Artwork'
import { Like } from './SongList'
import { time } from '../lib/audio'
function fill(fraction: number) {
  return {
    background:
      'linear-gradient(to right,var(--accent) ' +
      100 * fraction +
      '%,var(--rail) ' +
      100 * fraction +
      '%)',
  }
}
export function Timeline() {
  const { current, actions, playing, lastPosition } = usePlayer()
  const [value, setValue] = useState(lastPosition)
  const duration = current?.duration ?? 0
  useEffect(() => {
    let frame: number
    function update() {
      setValue(actions.position())
      if (playing) frame = requestAnimationFrame(update)
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [playing, current, actions, lastPosition])
  return (
    <div className="timeline">
      <span>{time(value)}</span>
      <input
        type="range"
        min={0}
        max={duration}
        step=".1"
        value={value}
        disabled={!current}
        aria-label="Seek"
        aria-valuetext={time(value) + ' of ' + time(duration)}
        onChange={(e) => {
          const seconds = e.target.valueAsNumber
          setValue(seconds)
          actions.seek(seconds)
        }}
        style={fill(duration ? Math.min(1, value / duration) : 0)}
      />
      <span>{time(duration)}</span>
    </div>
  )
}
export function Controls() {
  const { actions, playing, current, repeat, shuffle } = usePlayer()
  return (
    <div className="controls">
      <button
        className="icon mode"
        aria-label="Shuffle queue"
        disabled={!current}
        aria-pressed={shuffle}
        onClick={actions.shuffle}
      >
        <Shuffle />
      </button>
      <button
        className="icon prev"
        aria-label="Previous"
        disabled={!current}
        onClick={actions.previous}
      >
        <SkipBack fill="currentColor" />
      </button>
      <button
        className="play"
        aria-label={playing ? 'Pause' : 'Play'}
        disabled={!current}
        onClick={actions.toggle}
      >
        {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </button>
      <button className="icon" aria-label="Next" disabled={!current} onClick={actions.next}>
        <SkipForward fill="currentColor" />
      </button>
      <button
        className="icon mode"
        aria-label={'Repeat: ' + repeat}
        disabled={!current}
        aria-pressed={repeat !== 'off'}
        onClick={actions.repeat}
      >
        {repeat === 'one' ? <Repeat1 /> : <Repeat />}
      </button>
    </div>
  )
}
export function QueueButton({ full = false }: { full?: boolean }) {
  const { drawer, actions } = usePlayer()
  return (
    <button
      className={full ? 'secondary' : 'icon'}
      aria-label="Queue"
      aria-expanded={drawer}
      aria-controls="queue"
      onClick={actions.drawer}
    >
      <ListMusic />
      {full && (drawer ? 'Hide queue' : 'Show queue')}
    </button>
  )
}
export function PlayerBar() {
  const { actions, current, volume } = usePlayer()
  const unmuted = useRef(0.8)
  return (
    <footer className="player" aria-label="Music player">
      <div className="player-song">
        <Link to="/now-playing" className="song-main">
          <Artwork track={current} />
          <span className="track-info">
            {current?.title ?? 'Nothing playing'}
            <small>{current?.artist ?? 'Choose a song'}</small>
          </span>
        </Link>
        {current && <Like track={current} />}
      </div>
      <div className="transport">
        <Controls />
        <Timeline />
      </div>
      <div className="player-tools">
        <QueueButton />
        <button
          className="icon volume"
          aria-label={volume ? 'Mute' : 'Unmute'}
          onClick={() => {
            if (volume) unmuted.current = volume
            actions.volume(volume ? 0 : unmuted.current)
          }}
        >
          {volume ? <Volume2 /> : <VolumeX />}
        </button>
        <input
          aria-label="Volume"
          className="volume"
          type="range"
          min="0"
          max="1"
          step=".01"
          value={volume}
          onChange={(e) => actions.volume(e.target.valueAsNumber)}
          style={fill(volume)}
        />
        <Link to="/now-playing" className="icon expand" aria-label="Open now playing">
          <Maximize2 />
        </Link>
      </div>
    </footer>
  )
}
