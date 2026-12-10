import { useEffect, useRef, type RefObject } from 'react'
import { prefersReducedMotion } from './hooks'

/**
 * The red string of the case board. It runs through every element marked data-pin
 * inside the container, top to bottom, and draws itself as the page scrolls.
 */
export function StringLine({ container }: { container: RefObject<HTMLElement | null> }) {
  const svg = useRef<SVGSVGElement>(null)
  const path = useRef<SVGPathElement>(null)

  useEffect(() => {
    const root = container.current
    const line = path.current
    const el = svg.current
    if (!root || !line || !el) return
    let length = 0
    let frame = 0
    const reduced = prefersReducedMotion()

    const progress = () => {
      frame = 0
      const rect = root.getBoundingClientRect()
      const seen = (window.innerHeight * 0.8 - rect.top) / Math.max(1, rect.height)
      const p = reduced ? 1 : Math.max(0, Math.min(1, seen))
      line.style.strokeDashoffset = String(length * (1 - p))
    }
    const layout = () => {
      const base = root.getBoundingClientRect()
      const pins = Array.from(root.querySelectorAll<HTMLElement>('[data-pin]'))
        .map((pin) => {
          const r = pin.getBoundingClientRect()
          return { x: r.left + r.width / 2 - base.left, y: r.top + r.height / 2 - base.top }
        })
        .filter((p) => p.x > 0 || p.y > 0)
        .sort((a, b) => a.y - b.y || a.x - b.x)
      el.setAttribute('viewBox', `0 0 ${base.width} ${base.height}`)
      if (pins.length < 2) {
        line.setAttribute('d', '')
        return
      }
      let d = `M${pins[0].x.toFixed(1)} ${pins[0].y.toFixed(1)}`
      for (let i = 1; i < pins.length; i++) {
        const a = pins[i - 1]
        const b = pins[i]
        // A hanging string: it sags below the straight line between two pins.
        const sag = Math.min(90, 24 + Math.abs(b.x - a.x) * 0.12 + Math.abs(b.y - a.y) * 0.08)
        const c1x = a.x + (b.x - a.x) * 0.3
        const c2x = a.x + (b.x - a.x) * 0.7
        const c1y = a.y + (b.y - a.y) * 0.3 + sag
        const c2y = a.y + (b.y - a.y) * 0.7 + sag
        d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
      }
      line.setAttribute('d', d)
      length = line.getTotalLength()
      line.style.strokeDasharray = `${length}`
      progress()
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(progress)
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(layout) : null
    ro?.observe(root)
    layout()
    const settle = window.setTimeout(layout, 900)
    document.fonts?.ready.then(layout).catch(() => undefined)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      ro?.disconnect()
      window.clearTimeout(settle)
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [container])

  return (
    <svg ref={svg} className="string" aria-hidden="true" preserveAspectRatio="none">
      <path ref={path} fill="none" stroke="#d9432a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
