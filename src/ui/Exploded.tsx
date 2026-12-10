import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useCanvasLoop, useInView, prefersReducedMotion } from './hooks'
import type { Step } from './HeroArt'

const STEPS: Array<{ title: string; text: string }> = [
  { title: 'Your statement', text: 'Read on your device, row by row: date, description, amount. It is never uploaded.' },
  { title: 'The charge lines', text: 'Fees, stamp duty and VAT are lifted out from your ordinary payments.' },
  { title: 'The rule that day', text: 'Each charge meets the cap that was in force on its date, with the section number.' },
  { title: 'The verdict', text: 'Above the cap, should be free, ask your bank, or fine. Only the excess is counted.' },
  { title: 'The letter', text: 'One tap drafts the complaint, citing each rule, for your bank and then the CBN.' },
]

/** One row of the pretend statement: t = payment, c = charge that is fine, x = charge above the rule. */
const ROWS = ['t', 'c', 't', 'x', 't', 't', 'c', 'x', 't', 'c'] as const
const TAGS: Record<number, string> = { 1: '7.2.2', 3: '8.2.2', 6: 'NTA', 7: '7.2.2', 9: '10.14' }

function Layers({ step }: { step: Step }) {
  const gap = step === 4 ? 5 : 58
  const layer = (i: number): CSSProperties => ({
    transform: `translateZ(${i * gap}px)`,
    opacity: step === 4 || step === i ? 1 : step > i ? 0.6 : 0.42,
  })
  return (
    <div className="scene" aria-hidden="true">
      <div className="stack">
        <div className="layer layer-sheet" style={layer(0)}>
          <div className="sheet-head" />
          {ROWS.map((_, i) => (
            <div key={i} className="row">
              <i style={{ width: `${34 + ((i * 37) % 30)}%` }} />
              <b />
            </div>
          ))}
        </div>
        <div className="layer layer-glass" style={layer(1)}>
          <div className="sheet-head ghost" />
          {ROWS.map((kind, i) => (
            <div key={i} className={`row ${kind === 't' ? 'ghost' : 'is-charge'}`}>
              <i style={{ width: `${34 + ((i * 37) % 30)}%` }} />
              <b />
            </div>
          ))}
        </div>
        <div className="layer layer-glass" style={layer(2)}>
          <div className="sheet-head ghost" />
          {ROWS.map((kind, i) => (
            <div key={i} className={`row ${kind === 't' ? 'ghost' : 'is-rule'}`}>
              {kind !== 't' && <em>{TAGS[i]}</em>}
            </div>
          ))}
        </div>
        <div className="layer layer-glass" style={layer(3)}>
          <div className="sheet-head ghost" />
          {ROWS.map((kind, i) => (
            <div key={i} className={`row ${kind === 'x' ? 'is-over' : kind === 'c' ? 'is-ok' : 'ghost'}`}>
              {kind === 'x' && <u>over</u>}
              {kind === 'c' && <s />}
            </div>
          ))}
          <span className="layer-stamp">change due</span>
        </div>
      </div>
      <span className={`scene-letter${step === 4 ? ' is-on' : ''}`}>letter drafted</span>
    </div>
  )
}

interface Dot {
  x: number
  y: number
  lane: number
  kind: 0 | 1 | 2 | 3
  speed: number
  seed: number
}

/**
 * The same idea as a stream: every row of a statement is a dot. At the rule check the
 * charges take a colour; the ones above the rule drop out of the stream as change due.
 */
function Flow() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const dots = useRef<Dot[]>([])
  const spawn = (x: number, i: number): Dot => {
    const roll = (i * 0.618) % 1
    return {
      x,
      y: 0,
      lane: (i * 0.377) % 1,
      kind: roll < 0.62 ? 0 : roll < 0.8 ? 1 : roll < 0.9 ? 2 : 3,
      speed: 0.13 + ((i * 13) % 10) / 110,
      seed: i,
    }
  }
  const counter = useRef(70)

  useCanvasLoop(canvas, (ctx, w, h, dt, t) => {
    if (dots.current.length === 0) dots.current = Array.from({ length: 70 }, (_, i) => spawn((i * 0.0143) % 1, i))
    ctx.clearRect(0, 0, w, h)
    const gate = 0.44
    const top = h * 0.16
    const band = h * 0.46
    const bin = { x: w * 0.8, y: h * 0.86 }
    // the rule gate
    ctx.strokeStyle = '#0f5257'
    ctx.lineWidth = 2
    ctx.setLineDash([5, 6])
    ctx.beginPath()
    ctx.moveTo(w * gate, top - 12)
    ctx.lineTo(w * gate, top + band + 12)
    ctx.stroke()
    ctx.setLineDash([])
    const r = Math.max(3, Math.min(6, w / 110))
    for (let i = 0; i < dots.current.length; i++) {
      let d = dots.current[i]
      d.x += d.speed * dt
      if (d.x > 1.04) {
        d = dots.current[i] = spawn(-0.04, counter.current++)
      }
      const laneY = top + d.lane * band + Math.sin(t * 1.3 + d.seed) * 3
      let x = d.x * w
      let y = laneY
      const checked = d.x > gate
      if (checked && d.kind === 3) {
        // above the rule: leave the stream and fall into the "change due" tray
        const k = Math.min(1, (d.x - gate) / 0.3)
        const ease = k * k * (3 - 2 * k)
        x = w * gate + (bin.x - w * gate) * ease + Math.sin(d.seed) * 14 * ease
        y = laneY + (bin.y - laneY) * ease - Math.sin(ease * Math.PI) * 18
        if (k >= 1) {
          dots.current[i] = spawn(-0.04, counter.current++)
          continue
        }
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, d.x * 14, (1.04 - d.x) * 14))
      if (!checked || d.kind === 0) {
        ctx.fillStyle = checked ? '#b9b2a2' : '#8f897b'
        ctx.beginPath()
        ctx.arc(x, y, r * 0.8, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.fillStyle = d.kind === 1 ? '#0f5257' : d.kind === 2 ? '#e0a400' : '#d9432a'
        ctx.beginPath()
        ctx.arc(x, y, r * (d.kind === 3 ? 1.25 : 1), 0, Math.PI * 2)
        ctx.fill()
        if (d.kind === 3) {
          ctx.strokeStyle = '#171512'
          ctx.lineWidth = 1.2
          ctx.stroke()
        }
      }
    }
    ctx.globalAlpha = 1
  })

  return (
    <div className="flow" aria-hidden="true">
      <canvas ref={canvas} />
      <span className="flow-tag flow-in">every row</span>
      <span className="flow-tag flow-gate">rule check</span>
      <span className="flow-tag flow-out">fine</span>
      <span className="flow-tag flow-bin">change due</span>
      <ul className="flow-key">
        <li className="k-ok">within the rule</li>
        <li className="k-ask">ask your bank</li>
        <li className="k-over">above the rule</li>
      </ul>
    </div>
  )
}

export function Exploded({ step, setStep }: { step: Step; setStep: (s: Step) => void }) {
  const [view, setView] = useState<'layers' | 'flow'>('layers')
  const [touched, setTouched] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const inView = useInView(root, '-20% 0px')

  // Walk through the steps on its own until the reader takes over.
  useEffect(() => {
    if (touched || !inView || view !== 'layers' || prefersReducedMotion()) return
    const id = window.setInterval(() => setStep(((step + 1) % 5) as Step), 2800)
    return () => window.clearInterval(id)
  }, [touched, inView, view, step, setStep])

  return (
    <div className="exploded" ref={root}>
      <div className="exploded-view">
        <div className="seg" role="tablist" aria-label="Choose a view">
          <button role="tab" aria-selected={view === 'layers'} className={view === 'layers' ? 'is-on' : ''} onClick={() => setView('layers')}>
            Layers
          </button>
          <button role="tab" aria-selected={view === 'flow'} className={view === 'flow' ? 'is-on' : ''} onClick={() => setView('flow')}>
            Flow
          </button>
        </div>
        {view === 'layers' ? <Layers step={step} /> : <Flow />}
      </div>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <button
              className={`step${step === i ? ' is-on' : ''}`}
              aria-current={step === i ? 'step' : undefined}
              onClick={() => {
                setTouched(true)
                setView('layers')
                setStep(i as Step)
              }}
            >
              <span className="step-n">{i + 1}</span>
              <span>
                <strong>{s.title}</strong>
                <span className="step-text">{s.text}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
