import coverSheet from '../covers.webp'
import { getDb } from '../db/indexedDb'
import { defaults } from '../types'
const samples: [string, string, string, string, number][] = [
  ['Midnight Echoes', 'Nova Lane', 'After Hours', 'Electronic', 222],
  ['Ocean Eyes', 'Atlas Blue', 'Tidal Motion', 'Indie', 248],
  ['Golden Hour', 'Maya Sol', 'Sunlit', 'Pop', 196],
  ['Into the Night', 'Violet Skies', 'Lunar Drift', 'Ambient', 283],
  ['Slow Motion', 'Elliot Gray', 'Monochrome', 'R&B', 231],
  ['Bloom', 'The Wildlings', 'In Color', 'Indie', 207],
  ['Evergreen', 'North Pines', 'Still Water', 'Ambient', 272],
  ['Neon Lights', 'City Static', 'Night Drive', 'Electronic', 254],
  ['Open Air', 'Maison Bleu', 'Architecture', 'House', 237],
  ['Dandelions', 'June West', 'Yellow', 'Pop', 186],
  ['Refraction', 'Orbit', 'Prism', 'Electronic', 315],
  ['Somewhere Else', 'Atlas Blue', 'Tidal Motion', 'Indie', 242],
]
// Reuse a short synthesized phrase to give the demo a real, seekable WAV timeline.
function melody(index: number, seconds: number) {
  const rate = 8000,
    header = new DataView(new ArrayBuffer(44))
  for (const [pos, value] of [
    [0, 'RIFF'],
    [8, 'WAVEfmt '],
    [36, 'data'],
  ] as const) {
    Array.from(value).forEach((c, i) => header.setUint8(pos + i, c.charCodeAt(0)))
  }
  for (const [pos, value] of [
    [4, 36 + rate * seconds],
    [16, 16],
    [24, rate],
    [28, rate],
    [40, seconds * rate],
  ])
    header.setUint32(pos, value, true)
  for (const pos of [20, 22, 32]) header.setUint16(pos, 1, true)
  header.setUint16(34, 8, true)
  const phrase = new Uint8Array(rate * 8)
  for (let i = 0; i < phrase.length; i++) {
    const t = i / rate,
      note = [0, 7, 12, 16, 19, 16, 12, 7, 5, 9, 12, 17, 12, 9, 7, 4][Math.floor(t * 2)]
    const phase = (t % 0.5) * 2 * Math.PI * 146.83 * 2 ** ((note + index) / 12)
    phrase[i] =
      128 +
      Math.round(
        Math.sin((t % 0.5) * Math.PI * 2) ** 2 * (22 * Math.sin(phase) + 7 * Math.sin(phase / 2)),
      )
  }
  return new Blob([header, phrase], { type: 'application/x-sonora-phrase' })
}
export function expandDemo(blob: Blob, seconds: number) {
  if (blob.type !== 'application/x-sonora-phrase') return blob
  const chunk = blob.slice(44)
  return new Blob(
    [
      blob.slice(0, 44),
      ...Array<Blob>(Math.floor(seconds / 8)).fill(chunk),
      chunk.slice(0, (seconds % 8) * 8000),
    ],
    { type: 'audio/wav' },
  )
}
export async function seedDemo() {
  const db = await getDb()
  if ((await db.get('app', 'settings')) || (await db.count('tracks'))) return
  const sheet = new Image()
  sheet.src = coverSheet
  await sheet.decode()
  const now = Date.now()
  const items = await Promise.all(
    samples.map(async ([title, artist, album, genre, duration], i) => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 360
      canvas
        .getContext('2d')!
        .drawImage(sheet, 362 * (i % 4) + 1, 362 * Math.floor(i / 4) + 1, 360, 360, 0, 0, 360, 360)
      const art = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(Error('Demo artwork unavailable'))),
          'image/webp',
          0.9,
        ),
      )
      const id = 'demo-' + i
      return {
        track: {
          id,
          title,
          artist,
          album,
          genre,
          duration,
          liked: [0, 3, 6, 9].includes(i),
          artworkBlobId: 'art-' + id,
          createdAt: now - i,
          updatedAt: now,
        },
        art,
        audio: melody(i, duration),
      }
    }),
  )
  const tx = db.transaction(['tracks', 'blobs', 'playlists', 'app'], 'readwrite')
  const ids = items.map((x) => x.track.id)
  for (const { track, art, audio } of items) {
    void tx.objectStore('tracks').put(track)
    void tx.objectStore('blobs').put({ id: track.id, type: 'audio', blob: audio })
    void tx.objectStore('blobs').put({ id: track.artworkBlobId, type: 'artwork', blob: art })
  }
  for (const [i, [name, indices]] of (
    [
      ['Night Drive', [7, 0, 3, 10]],
      ['Deep Focus', [6, 1, 3, 8, 11]],
      ['Sunday Morning', [5, 2, 9, 4]],
    ] as const
  ).entries()) {
    void tx.objectStore('playlists').put({
      name,
      trackIds: indices.map((n) => ids[n]),
      id: 'mix-' + i,
      createdAt: now - i,
      updatedAt: now,
    })
  }
  void tx
    .objectStore('app')
    .put(
      { ...defaults, lastQueue: { ids, index: 0 }, lastTrackId: ids[0], lastPosition: 74 },
      'settings',
    )
  await tx.done
}
