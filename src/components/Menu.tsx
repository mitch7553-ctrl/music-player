import { useRef, useState, useLayoutEffect, type ReactNode } from 'react'
import { Ellipsis } from 'lucide-react'
import { createPortal } from 'react-dom'
export function Menu({ label, children }: { label: string; children: ReactNode }) {
  const [show, setShow] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null),
    menu = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!show) return
    const box = anchor.current!.getBoundingClientRect()
    const el = menu.current!
    el.style.right = Math.max(8, window.innerWidth - box.right) + 'px'
    el.style.top =
      (box.bottom + el.offsetHeight + 8 > window.innerHeight
        ? box.top - el.offsetHeight - 4
        : box.bottom + 4) + 'px'
    el.querySelector('button')?.focus({ preventScroll: true })
    function outside(e: Event) {
      if (e.target instanceof Node && !el.contains(e.target) && !anchor.current?.contains(e.target))
        setShow(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setShow(false)
        anchor.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', outside, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', outside, true)
    }
  }, [show])
  return (
    <>
      <button
        className="icon"
        ref={anchor}
        aria-expanded={show}
        aria-label={label}
        onClick={() => setShow(!show)}
      >
        <Ellipsis size={19} />
      </button>
      {show &&
        createPortal(
          <div
            className="menu"
            ref={menu}
            onClick={() => {
              setShow(false)
              anchor.current?.focus()
            }}
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  )
}
