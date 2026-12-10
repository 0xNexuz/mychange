/**
 * Original cut-out illustrations for the board: drawn here as SVG, shaded with a
 * halftone dot pattern. No photographs or third-party artwork.
 */
import type { CSSProperties, ReactNode } from 'react'

const INK = '#171512'

/** Shared patterns and gradients. Rendered once near the root. */
export function ArtDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <pattern id="ht" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
          <circle cx="1.6" cy="1.6" r="0.85" fill={INK} />
        </pattern>
        <pattern id="ht-light" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
          <circle cx="1.6" cy="1.6" r="0.55" fill={INK} />
        </pattern>
        <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0H0V10" fill="none" stroke="#f7f3ea" strokeWidth="0.6" opacity="0.7" />
        </pattern>
        <radialGradient id="coin-face" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#ffe58a" />
          <stop offset="0.6" stopColor="#ffc72c" />
          <stop offset="1" stopColor="#c99700" />
        </radialGradient>
        <linearGradient id="shade" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </linearGradient>
      </defs>
    </svg>
  )
}

interface ArtProps {
  className?: string
  style?: CSSProperties
  title?: string
}

function Svg({ viewBox, children, className, style, title }: ArtProps & { viewBox: string; children: ReactNode }) {
  return (
    <svg viewBox={viewBox} className={className} style={style} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {children}
    </svg>
  )
}

export function Bank(props: ArtProps) {
  const columns = [20, 38, 56, 74, 92]
  return (
    <Svg viewBox="0 0 120 100" {...props}>
      <polygon points="6,32 60,5 114,32" fill="#d6d0c1" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="6,32 60,5 114,32" fill="url(#ht-light)" opacity="0.35" />
      <circle cx="60" cy="21" r="6.5" fill="#f7f3ea" stroke={INK} strokeWidth="1.2" />
      <path d="M57 24.5v-7l6 7v-7M55.5 20h9M55.5 22h9" fill="none" stroke={INK} strokeWidth="1" />
      <rect x="10" y="32" width="100" height="8" fill="#2b2822" />
      <text x="60" y="38.4" textAnchor="middle" fontFamily="Anton, sans-serif" fontSize="6" letterSpacing="2.4" fill="#f7f3ea">
        BANK
      </text>
      {columns.map((x) => (
        <g key={x}>
          <rect x={x - 5} y="40" width="10" height="40" fill="#e7e1d3" stroke={INK} strokeWidth="1.2" />
          <rect x={x} y="40" width="5" height="40" fill="url(#ht)" opacity="0.35" />
          <path d={`M${x - 2.5} 43v34M${x + 2.5} 43v34`} stroke={INK} strokeWidth="0.5" opacity="0.5" />
        </g>
      ))}
      <rect x="10" y="80" width="100" height="6" fill="#4b463c" />
      <rect x="4" y="86" width="112" height="8" fill="#2b2822" />
    </Svg>
  )
}

export function Danfo(props: ArtProps) {
  const body = 'M8 70V36q0-13 14-15h96q15 0 26 15l8 15v19Z'
  return (
    <Svg viewBox="0 0 160 92" {...props}>
      <ellipse cx="80" cy="84" rx="70" ry="4" fill={INK} opacity="0.18" />
      <clipPath id="danfo-body">
        <path d={body} />
      </clipPath>
      <path d={body} fill="#ffc72c" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <g clipPath="url(#danfo-body)">
        <rect x="0" y="51" width="160" height="4.5" fill={INK} />
        <rect x="0" y="59" width="160" height="4.5" fill={INK} />
        <rect x="0" y="20" width="160" height="50" fill="url(#ht-light)" opacity="0.28" />
        <rect x="100" y="20" width="60" height="50" fill="url(#shade)" />
      </g>
      {[20, 48, 76].map((x) => (
        <rect key={x} x={x} y="27" width="23" height="17" rx="2.5" fill="#2b2822" stroke={INK} strokeWidth="1" />
      ))}
      <path d="M106 27h17q7 0 12 7l7 10h-36Z" fill="#2b2822" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <path d="M26 30l10 10M54 30l10 10M82 30l10 10M112 30l10 10" stroke="#f7f3ea" strokeWidth="1" opacity="0.35" />
      <path d="M73 46v24" stroke={INK} strokeWidth="1" />
      <rect x="146" y="56" width="7" height="5" rx="1" fill="#f7f3ea" stroke={INK} strokeWidth="0.8" />
      {[38, 122].map((x) => (
        <g key={x}>
          <circle cx={x} cy="72" r="11.5" fill={INK} />
          <circle cx={x} cy="72" r="5" fill="#bdb6a6" />
          <circle cx={x} cy="72" r="1.6" fill={INK} />
        </g>
      ))}
      <path d="M14 20h100" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <path d="M30 19v-5h44v5M40 14v5M52 14v5M64 14v5" fill="none" stroke={INK} strokeWidth="1.4" />
    </Svg>
  )
}

/** The naira coin: the "change". */
export function Coin(props: ArtProps) {
  const ticks = Array.from({ length: 48 }, (_, i) => i * 7.5)
  return (
    <Svg viewBox="0 0 100 100" {...props}>
      <circle cx="50" cy="50" r="49" fill={INK} />
      <circle cx="50" cy="50" r="45" fill="url(#coin-face)" />
      <circle cx="50" cy="50" r="45" fill="url(#ht-light)" opacity="0.3" />
      <path d="M50 5a45 45 0 0 1 0 90a58 58 0 0 0 0-90Z" fill={INK} opacity="0.16" />
      {ticks.map((a) => (
        <path key={a} d="M50 6.5v3.4" stroke={INK} strokeWidth="1" transform={`rotate(${a} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="33" fill="none" stroke={INK} strokeWidth="1.3" />
      <path d="M38 67V33l24 34V33" fill="none" stroke={INK} strokeWidth="6.4" strokeLinejoin="miter" />
      <path d="M30 46h40M30 54.5h40" stroke={INK} strokeWidth="3.6" />
    </Svg>
  )
}

export function MiniReceipt(props: ArtProps) {
  const teeth = Array.from({ length: 9 }, (_, k) => `${63.5 - k * 7},96 ${60 - k * 7},90`).join(' ')
  const rows = [22, 30, 38, 46, 62, 70]
  return (
    <Svg viewBox="0 0 74 100" {...props}>
      <polygon points={`4,4 67,4 67,90 ${teeth}`} fill="#f7f3ea" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <rect x="10" y="10" width="34" height="4" fill={INK} />
      {rows.map((y, i) => (
        <g key={y}>
          <rect x="10" y={y} width={i % 2 ? 26 : 32} height="2.4" fill="#8f897b" />
          <rect x="50" y={y} width="11" height="2.4" fill={i === 1 || i === 4 ? '#d9432a' : '#8f897b'} />
        </g>
      ))}
      <path d="M10 54h51" stroke={INK} strokeWidth="1" strokeDasharray="2.5 2" />
      <g transform="rotate(-9 38 80)">
        <rect x="17" y="74" width="42" height="11" rx="2" fill="none" stroke="#d9432a" strokeWidth="1.6" />
        <text x="38" y="82.2" textAnchor="middle" fontFamily="'IBM Plex Mono', monospace" fontWeight="600" fontSize="5.6" letterSpacing="0.6" fill="#d9432a">
          CHANGE DUE
        </text>
      </g>
    </Svg>
  )
}

export function Envelope(props: ArtProps) {
  return (
    <Svg viewBox="0 0 110 84" {...props}>
      <g transform="rotate(-4 55 30)">
        <rect x="24" y="2" width="62" height="54" fill="#f7f3ea" stroke={INK} strokeWidth="1.3" />
        <rect x="31" y="10" width="26" height="3" fill={INK} />
        {[20, 26, 32, 38].map((y, i) => (
          <rect key={y} x="31" y={y} width={i === 3 ? 30 : 48} height="2" fill="#8f897b" />
        ))}
      </g>
      <path d="M5 30h100v50H5Z" fill="#ddd7c8" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M5 30h100v50H5Z" fill="url(#ht-light)" opacity="0.3" />
      <path d="M5 30l50 30l50-30M5 80l36-28M105 80L69 52" fill="none" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="55" cy="60" r="6" fill="#d9432a" stroke={INK} strokeWidth="1" />
    </Svg>
  )
}

export function RuleBook(props: ArtProps) {
  return (
    <Svg viewBox="0 0 92 112" {...props}>
      <path d="M14 8h68v98H14Z" fill="#f7f3ea" stroke={INK} strokeWidth="1.2" transform="translate(4 2)" />
      <path d="M10 4h68v102H10Z" fill="#0f5257" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M10 4h10v102H10Z" fill="#093b3f" />
      <path d="M20 4h58v102H20Z" fill="url(#ht-light)" opacity="0.3" />
      <rect x="27" y="16" width="44" height="1.6" fill="#f7f3ea" />
      <text x="49" y="36" textAnchor="middle" fontFamily="Anton, sans-serif" fontSize="11" letterSpacing="0.6" fill="#f7f3ea">
        GUIDE TO
      </text>
      <text x="49" y="50" textAnchor="middle" fontFamily="Anton, sans-serif" fontSize="11" letterSpacing="0.6" fill="#f7f3ea">
        CHARGES
      </text>
      <text x="49" y="80" textAnchor="middle" fontFamily="Anton, sans-serif" fontSize="22" fill="#ffc72c">
        2026
      </text>
      <rect x="27" y="90" width="44" height="1.6" fill="#f7f3ea" />
    </Svg>
  )
}

export function CalendarPage(props: ArtProps) {
  return (
    <Svg viewBox="0 0 92 104" {...props}>
      <rect x="8" y="12" width="76" height="86" fill={INK} opacity="0.18" transform="translate(3 3)" />
      <rect x="8" y="12" width="76" height="86" fill="#f7f3ea" stroke={INK} strokeWidth="1.6" />
      <rect x="8" y="12" width="76" height="22" fill="#d9432a" stroke={INK} strokeWidth="1.6" />
      <text x="46" y="29" textAnchor="middle" fontFamily="Anton, sans-serif" fontSize="14" letterSpacing="3" fill="#f7f3ea">
        MAY
      </text>
      <text x="46" y="80" textAnchor="middle" fontFamily="Anton, sans-serif" fontSize="48" fill={INK}>
        1
      </text>
      <text x="46" y="93" textAnchor="middle" fontFamily="'IBM Plex Mono', monospace" fontSize="7" fill="#514b3f">
        2026
      </text>
      {[26, 66].map((x) => (
        <g key={x}>
          <rect x={x - 2} y="5" width="4" height="13" rx="2" fill={INK} />
        </g>
      ))}
    </Svg>
  )
}

/** A stack of coins beside a small bank: refunds. */
export function CoinStack(props: ArtProps) {
  const coin = (x: number, y: number, key: string) => (
    <g key={key}>
      <ellipse cx={x} cy={y + 3.5} rx="15" ry="5" fill={INK} />
      <rect x={x - 15} y={y} width="30" height="3.5" fill="#c99700" stroke={INK} strokeWidth="0.8" />
      <ellipse cx={x} cy={y} rx="15" ry="5" fill="#ffc72c" stroke={INK} strokeWidth="1" />
    </g>
  )
  return (
    <Svg viewBox="0 0 120 90" {...props}>
      <ellipse cx="60" cy="82" rx="52" ry="4" fill={INK} opacity="0.16" />
      {[0, 1, 2, 3, 4, 5].map((i) => coin(34, 76 - i * 7, `a${i}`))}
      {[0, 1, 2].map((i) => coin(70, 76 - i * 7, `b${i}`))}
      {[0, 1, 2, 3].map((i) => coin(98, 76 - i * 7, `c${i}`))}
      <g transform="translate(58 22) rotate(18)">
        <circle r="13" fill="#ffc72c" stroke={INK} strokeWidth="1.4" />
        <circle r="13" fill="url(#ht-light)" opacity="0.3" />
        <path d="M-4 6v-12l8 12v-12M-7-1.6h14M-7 1.6h14" fill="none" stroke={INK} strokeWidth="1.8" />
      </g>
      <path d="M84 10q10 4 12 16M90 6q12 6 14 20" fill="none" stroke={INK} strokeWidth="1" strokeDasharray="2 2.5" />
    </Svg>
  )
}

export function Pin({ color = 'teal', className = '' }: { color?: 'teal' | 'red'; className?: string }) {
  return <span className={`pin pin-${color} ${className}`} data-pin aria-hidden="true" />
}

export const Glyph = {
  file: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 3h7l4 4v14H7Z" />
      <path d="M14 3v4h4M10 12h5M10 16h5" />
    </svg>
  ),
  book: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2Z" />
      <path d="M5 18a2 2 0 0 1 2-2h12M9 8h6" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 3 3 5-6" />
    </svg>
  ),
  mail: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="6" width="18" height="13" rx="1.5" />
      <path d="m3 7 9 7 9-7" />
    </svg>
  ),
}
