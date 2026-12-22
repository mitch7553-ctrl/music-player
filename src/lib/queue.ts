import type { Queue } from '../types'
export function shuffled(ids: string[]) {
  const copy = ids.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
export function enqueue(q: Queue, add: string[], next = false): Queue {
  const ids = q.ids.slice()
  ids.splice(next ? q.index + 1 : ids.length, 0, ...add)
  return { ids, index: q.index < 0 && ids.length ? 0 : q.index }
}
export function move<T>(items: T[], from: number, to: number) {
  const copy = items.slice()
  copy.splice(to, 0, ...copy.splice(from, 1))
  return copy
}
export function reorder(q: Queue, from: number, to: number): Queue {
  // Track occurrences by position, since a queue can contain the same song twice.
  const indices = move(
    q.ids.map((_, i) => i),
    from,
    to,
  )
  return { ids: indices.map((i) => q.ids[i]), index: indices.indexOf(q.index) }
}
export function dequeue(q: Queue, at: number): Queue {
  const ids = q.ids.filter((_, i) => i !== at)
  return { ids, index: Math.min(q.index - Number(at < q.index), ids.length - 1) }
}
