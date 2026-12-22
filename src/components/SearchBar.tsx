import { Search, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
export function SearchBar({
  value,
  onChange,
  placeholder = 'Search songs, artists, albums...',
  shortcut = false,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  shortcut?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!shortcut) return
    function key(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !(e.target instanceof HTMLInputElement) &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [shortcut])
  return (
    <div className="search">
      <Search size={18} />
      <input
        ref={ref}
        type="text"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onChange('')
        }}
      />
      {value ? (
        <button
          aria-label="Clear search"
          onClick={() => {
            onChange('')
            ref.current?.focus()
          }}
        >
          <X size={17} />
        </button>
      ) : shortcut ? (
        <kbd>/</kbd>
      ) : null}
    </div>
  )
}
