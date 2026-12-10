import { useRef, type CSSProperties, type ReactNode } from 'react'
import { Bank, Coin, Danfo, Envelope, MiniReceipt } from './art'
import { Glyph } from './glyphs'
import { useCanvasLoop } from './hooks'

export type Step = 0 | 1 | 2 | 3 | 4

interface PieceProps {
  x: number
  y: number
  w: number
  /** Parallax depth */
  depth?: number
  /** Where the piece starts before the collage assembles (the exploded view) */
  from?: [number, number, number]
  delay?: number
  rotate?: number
  className?: string
  children?: ReactNode
}

function Piece({ x, y, w, depth = 4, from = [0, 0, 0], delay = 0, rotate = 0, className = '', children }: PieceProps) {
  const style = {
    left: `${x}%`,
    top: `${y}%`,
    width: `${w}%`,
    '--d': depth,
    '--fx': `${from[0]}cqw`,
    '--fy': `${from[1]}cqw`,
    '--fr': `${from[2]}deg`,
    '--r': `${rotate}deg`,
    '--delay': `${delay}ms`,
  } as CSSProperties
  return (
    <div className={`piece ${className}`} style={style}>
      <div className="piece-in">{children}</div>
    </div>
  )
}

interface Mote {
  /** Which route the mote travels */
  route: number
  /** Progress along it, 0..1 */
  p: number
  speed: number
  wobble: number
  size: number
}

type Point = [number, number]
/** Quadratic routes in 0..1 collage coordinates: start, control, end. */
const ROUTES: Array<{ points: [Point, Point, Point]; kind: 'charge' | 'change' }> = [
  // Small charges leave the commuter for the bank.
  { points: [[0.2, 0.78], [0.04, 0.5], [0.19, 0.27]], kind: 'charge' },
  // MyChange pulls them back through the coin...
  { points: [[0.22, 0.24], [0.36, 0.3], [0.5, 0.5]], kind: 'change' },
  // ...onto the ticket and into the letter.
  { points: [[0.5, 0.5], [0.66, 0.3], [0.82, 0.2]], kind: 'change' },
  { points: [[0.5, 0.5], [0.6, 0.72], [0.8, 0.8]], kind: 'change' },
]

function at(points: [Point, Point, Point], t: number): Point {
  const u = 1 - t
  return [
    u * u * points[0][0] + 2 * u * t * points[1][0] + t * t * points[2][0],
    u * u * points[0][1] + 2 * u * t * points[1][1] + t * t * points[2][1],
  ]
}

function makeMotes(): Mote[] {
  return Array.from({ length: 46 }, (_, i) => ({
    route: i % ROUTES.length,
    p: (i * 0.137) % 1,
    speed: 0.1 + ((i * 7) % 10) / 90,
    wobble: (i * 2.399) % 6.283,
    size: 0.75 + ((i * 3) % 5) / 8,
  }))
}

function CoinFlow() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const motes = useRef<Mote[] | null>(null)
  useCanvasLoop(canvas, (ctx, w, h, dt, t) => {
    ctx.clearRect(0, 0, w, h)
    const unit = w / 100
    const list = (motes.current ??= makeMotes())
    for (const m of list) {
      m.p += m.speed * dt
      if (m.p > 1) m.p -= 1
      const route = ROUTES[m.route]
      const [x, y] = at(route.points, m.p)
      const drift = Math.sin(t * 1.4 + m.wobble) * unit * 0.9
      const px = x * w + drift
      const py = y * h + Math.cos(t * 1.1 + m.wobble) * unit * 0.9
      const fade = Math.min(1, m.p * 6, (1 - m.p) * 6)
      ctx.globalAlpha = Math.max(0, fade)
      if (route.kind === 'charge') {
        ctx.fillStyle = '#d9432a'
        ctx.beginPath()
        ctx.arc(px, py, unit * 0.55 * m.size, 0, Math.PI * 2)
        ctx.fill()
      } else {
        const r = unit * 1.05 * m.size
        ctx.fillStyle = '#ffc72c'
        ctx.strokeStyle = '#171512'
        ctx.lineWidth = Math.max(1, unit * 0.22)
        ctx.beginPath()
        ctx.arc(px, py, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
  })
  return <canvas ref={canvas} className="art-canvas" aria-hidden="true" />
}

const LABELS: Array<{ step: Step; text: string; x: number; y: number; hint: string }> = [
  { step: 0, text: 'statement', x: 6, y: 43, hint: 'How your statement is read' },
  { step: 2, text: 'rules', x: 52, y: 17, hint: 'How each charge meets the rule' },
  { step: 3, text: 'verdict', x: 71, y: 47, hint: 'How the verdict is reached' },
  { step: 4, text: 'letter', x: 39, y: 77, hint: 'How the complaint letter is written' },
]

/**
 * The hero collage. Every labelled strip is a button: it jumps to the matching step
 * of the "how it works" section, so the artwork doubles as the map of the app.
 */
export function HeroArt({ onStep }: { onStep: (step: Step) => void }) {
  const root = useRef<HTMLDivElement>(null)

  function parallax(e: React.PointerEvent) {
    if (e.pointerType !== 'mouse' || !root.current) return
    const r = root.current.getBoundingClientRect()
    root.current.style.setProperty('--px', String(((e.clientX - r.left) / r.width - 0.5) * 2))
    root.current.style.setProperty('--py', String(((e.clientY - r.top) / r.height - 0.5) * 2))
  }

  return (
    <div
      className="art"
      ref={root}
      onPointerMove={parallax}
      onPointerLeave={() => {
        root.current?.style.setProperty('--px', '0')
        root.current?.style.setProperty('--py', '0')
      }}
    >
      {/* network: who the money moves between */}
      <svg className="art-net" viewBox="0 0 100 100" aria-hidden="true">
        <circle className="orbit" cx="50" cy="50" r="29" />
        <circle className="orbit orbit-slow" cx="50" cy="50" r="39" />
        <g className="net-lines">
          <path d="M19 26 50 50 82 20M18 78 50 50 80 80M19 26 18 78M82 20 80 80M19 26 58 20M18 78 46 80M82 20 76 49M50 50 12 46" />
        </g>
        {[
          [19, 26],
          [82, 20],
          [18, 78],
          [80, 80],
          [58, 20],
          [46, 80],
          [76, 49],
          [12, 46],
          [50, 50],
        ].map(([cx, cy], i) => (
          <circle key={i} className="net-node" cx={cx} cy={cy} r={i === 8 ? 1.6 : 1.1} />
        ))}
      </svg>

      <Piece x={2} y={2} w={24} depth={2} from={[-30, -24, -20]} className="block block-grid">
        <svg viewBox="0 0 100 60" preserveAspectRatio="none">
          <rect width="100" height="60" fill="#171512" />
          <rect width="100" height="60" fill="url(#grid)" />
        </svg>
      </Piece>
      <Piece x={10} y={10} w={21} depth={3} from={[-26, -30, 14]} delay={60} className="block block-red">
        <span className="block-icon">{Glyph.file}</span>
      </Piece>
      <Piece x={64} y={4} w={15} depth={3} from={[20, -30, 30]} delay={90} className="disc disc-red" />
      <Piece x={24} y={84} w={17} depth={3} from={[-10, 34, -18]} delay={120} className="block block-red">
        <span className="block-icon">{Glyph.check}</span>
      </Piece>
      <Piece x={78} y={66} w={18} depth={2} from={[32, 22, 24]} delay={150} className="block block-red block-plain" />
      <Piece x={84} y={38} w={13} depth={2} from={[36, 0, 0]} delay={180} className="block block-dots">
        <svg viewBox="0 0 60 60">
          <rect width="60" height="60" fill="url(#ht)" opacity="0.55" />
        </svg>
      </Piece>

      <Piece x={5} y={11} w={30} depth={7} from={[-34, -18, -12]} delay={140} rotate={-3}>
        <Bank title="A bank" />
      </Piece>
      <Piece x={1} y={64} w={38} depth={8} from={[-40, 18, 10]} delay={200} rotate={2}>
        <Danfo title="A yellow danfo bus" />
      </Piece>
      <Piece x={70} y={5} w={22} depth={7} from={[34, -26, 22]} delay={240} rotate={7}>
        <MiniReceipt title="A receipt stamped change due" />
      </Piece>
      <Piece x={63} y={68} w={30} depth={8} from={[30, 30, -16]} delay={280} rotate={-5}>
        <Envelope title="A letter in an envelope" />
      </Piece>

      <Piece x={31} y={31} w={38} depth={5} from={[0, -50, -90]} delay={320} className="coin-piece">
        <span className="coin-halo" />
        <Coin className="coin-spin" title="A naira coin" />
      </Piece>

      <CoinFlow />

      {LABELS.map((label, i) => (
        <button
          key={label.text}
          className="strip"
          style={{ left: `${label.x}%`, top: `${label.y}%`, '--delay': `${520 + i * 90}ms` } as CSSProperties}
          onClick={() => onStep(label.step)}
          title={label.hint}
        >
          <span className="strip-n">{i + 1}</span>
          {label.text}
        </button>
      ))}

      <p className="art-note art-note-a">small charges, checked line by line against the rule in force that day.</p>
      <p className="art-note art-note-b">&ldquo;conductor, where my change?&rdquo;</p>
    </div>
  )
}
