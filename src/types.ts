export type Track = {
  id: string
  title: string
  artist: string
  album: string
  duration: number
  year?: number
  genre?: string
  artworkBlobId?: string
  createdAt: number
  updatedAt: number
  liked?: boolean
  missing?: boolean
}
export type BlobDoc = { id: string; type: 'audio' | 'artwork'; blob: Blob }
export type Playlist = {
  id: string
  name: string
  trackIds: string[]
  createdAt: number
  updatedAt: number
}
export type Queue = { ids: string[]; index: number }
export type AppSettings = {
  theme: 'dark' | 'light'
  repeat: 'off' | 'all' | 'one'
  shuffle: boolean
  lastQueue: Queue
  lastTrackId?: string
  lastPosition: number
  volume: number
}
export const defaults: AppSettings = {
  theme: 'dark',
  repeat: 'off',
  shuffle: false,
  lastQueue: { ids: [], index: -1 },
  lastPosition: 0,
  volume: 0.8,
}
