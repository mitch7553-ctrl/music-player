export function time(seconds: number) {
  const s = Number.isFinite(seconds) ? Math.floor(Math.max(0, seconds)) : 0
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
export function totalDuration(tracks: { duration: number }[]) {
  const minutes = Math.round(tracks.reduce((sum, t) => sum + t.duration, 0) / 60)
  return minutes >= 60
    ? Math.floor(minutes / 60) + ' hr ' + (minutes % 60) + ' min'
    : minutes
      ? minutes + ' min'
      : time(tracks.reduce((s, t) => s + t.duration, 0))
}
export function placeholder(id: string) {
  const hue = Array.from(id).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 0)
  return 'linear-gradient(145deg,hsl(' + hue + ' 58% 54%),hsl(' + (hue + 65) + ' 55% 21%))'
}
export function objectSource(blob: Blob) {
  const url = URL.createObjectURL(blob)
  return { url, revoke: () => URL.revokeObjectURL(url) }
}
export function explain(error: unknown) {
  if (error instanceof DOMException && ['QuotaExceededError', 'AbortError'].includes(error.name))
    return 'Storage may be full. Free space on this device and try again.'
  return error instanceof Error
    ? error.message
    : 'Local storage failed. Check browser permissions and free space.'
}
