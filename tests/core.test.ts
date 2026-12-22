import { expect, test } from 'vitest'
import { dequeue, enqueue, reorder, shuffled } from '../src/lib/queue'
import { filenameTags } from '../src/lib/id3'
import { parseBackup } from '../src/lib/backup'
import { time } from '../src/lib/audio'
test('queue changes keep the exact current occurrence', () => {
  const queue = { ids: ['a', 'b', 'a', 'c'], index: 2 }
  expect(reorder(queue, 0, 3)).toEqual({ ids: ['b', 'a', 'c', 'a'], index: 1 })
  expect(dequeue(queue, 0).index).toBe(1)
  expect(enqueue(queue, ['x', 'y'], true).ids).toEqual(['a', 'b', 'a', 'x', 'y', 'c'])
  expect(shuffled(queue.ids).sort()).toEqual(['a', 'a', 'b', 'c'])
  expect(dequeue({ ids: ['a'], index: 0 }, 0)).toEqual({ ids: [], index: -1 })
})
test('filename fallback and formatting', () => {
  expect(filenameTags('Band - My Song - Live.mp3')).toEqual({
    title: 'My Song - Live',
    artist: 'Band',
  })
  expect(time(159.8)).toBe('2:39')
})
test('backup validation rejects invalid records before writing', () => {
  expect(() =>
    parseBackup('{"format":"sonora","version":1,"tracks":[{}],"playlists":[]}'),
  ).toThrow()
})
