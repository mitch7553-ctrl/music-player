import { memo, useEffect, useRef, useState } from 'react'
import { Disc3 } from 'lucide-react'
import { getDb } from '../db/indexedDb'
import { objectSource, placeholder } from '../lib/audio'
import type { Track } from '../types'

export const Artwork = memo(function Artwork({
  track,
  large = false,
}: {
  track?: Track
  large?: boolean
}) {
  const id = track?.artworkBlobId
  const ref = useRef<HTMLSpanElement>(null)
  const [src, setSrc] = useState('')
  useEffect(() => {
    setSrc('')
    if (!id || !ref.current) return
    let active = true
    let source: ReturnType<typeof objectSource> | undefined
    async function load(key: string) {
      if (!large && navigator.serviceWorker?.controller) {
        setSrc('/_art/' + key)
        return
      }
      const doc = await (await getDb()).get('blobs', key)
      if (active && doc) {
        source = objectSource(doc.blob)
        setSrc(source.url)
      }
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect()
          void load(id).catch(() => {})
        }
      },
      { rootMargin: '250px' },
    )
    observer.observe(ref.current)
    return () => {
      active = false
      observer.disconnect()
      source?.revoke()
    }
  }, [id, large])
  return (
    <span
      className="art"
      aria-hidden="true"
      ref={ref}
      style={{ background: track ? placeholder(track.id) : undefined }}
    >
      {src ? (
        <img src={src} alt="" onError={() => setSrc('')} />
      ) : track ? (
        track.title
          .split(/\s+/)
          .slice(0, 2)
          .map((word) => word[0])
          .join('')
          .toUpperCase()
      ) : (
        <Disc3 />
      )}
    </span>
  )
})
