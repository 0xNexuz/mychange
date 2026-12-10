import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { audit } from './core/audit'
import { CATEGORY_LABEL } from './core/classify'
import { buildLetter, CBN_COMPLAINT_EMAIL } from './core/letter'
import { buildReport } from './core/report'
import { maskNarration, statementLabel } from './core/mask'
import { formatDate, formatNaira } from './core/money'
import { SOURCE_LINKS } from './core/rules'
import type { AuditResult, Finding, InstitutionType, Txn, Verdict } from './core/types'
import { parseFile, parseText, PdfPasswordError, type ParseResult } from './parse'
import { SAMPLE_CSV, SAMPLE_NAME } from './sample'
import { ArtDefs, CalendarPage, CoinStack, Danfo, Pin, RuleBook } from './ui/art'
import { Exploded } from './ui/Exploded'
import { HeroArt, type Step } from './ui/HeroArt'
import { useCanvasLoop, useReveal } from './ui/hooks'
import { StringLine } from './ui/StringLine'

type Filter = 'flagged' | 'ask' | 'ok' | 'tax' | 'all'

const VERDICT_LABEL: Record<Verdict, string> = {
  over: 'Above the cap',
  not_allowed: 'Should be free',
  ask: 'Ask your bank',
  ok: 'Within the rule',
  tax: 'Government tax',
  unchecked: 'Not checked',
}

const isFlagged = (f: Finding) => f.verdict === 'over' || f.verdict === 'not_allowed'

function matches(f: Finding, filter: Filter): boolean {
  if (filter === 'all') return true
  if (filter === 'flagged') return isFlagged(f)
  if (filter === 'ask') return f.verdict === 'ask'
  if (filter === 'tax') return f.verdict === 'tax'
  return f.verdict === 'ok' || f.verdict === 'unchecked'
}

function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Counts a figure up from zero once; jumps straight to the value when motion is reduced. */
function useCountUp(target: number): number {
  const [value, setValue] = useState(0)
  const reduced = useMemo(
    () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  useEffect(() => {
    if (reduced) return
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 900)
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, reduced])
  return reduced ? target : value
}

const Icon = {
  lock: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  ),
  upload: (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 16V4m0 0-4 4m4-4 4 4" />
      <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </svg>
  ),
  chevron: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  ),
  arrow: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14m0 0-6-6m6 6-6 6" />
    </svg>
  ),
}

interface Loaded {
  name: string
  parsed: ParseResult
  txns: Txn[]
}

function go(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function App() {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [institution, setInstitution] = useState<InstitutionType>('bank')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [pendingPdf, setPendingPdf] = useState<{ file: File; wrong: boolean } | null>(null)

  const result = useMemo(() => (loaded ? audit(loaded.txns, { institution }) : null), [loaded, institution])

  function accept(name: string, parsed: ParseResult | null) {
    if (!parsed) {
      setError(
        "MyChange couldn't find transactions in that. It needs a statement with a date, a description and an amount on each row. Try the PDF or CSV your bank app exports.",
      )
      go('start')
      return
    }
    setError(null)
    setLoaded({ name, parsed, txns: parsed.txns })
    window.scrollTo({ top: 0 })
  }

  async function openFile(file: File, password?: string) {
    setBusy(true)
    setError(null)
    try {
      accept(file.name, await parseFile(file, password))
      setPendingPdf(null)
    } catch (err) {
      if (err instanceof PdfPasswordError) setPendingPdf({ file, wrong: err.wrong })
      else setError("That file couldn't be opened. If it is a PDF, check it isn't damaged, or try your bank's CSV export.")
    } finally {
      setBusy(false)
    }
  }

  const onResult = Boolean(result && loaded)
  const home = () => {
    setLoaded(null)
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="page">
      <ArtDefs />
      <header className="top">
        <button className="logo" onClick={onResult ? home : () => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="MyChange, back to the start">
          <span className="logo-coin" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
              <path d="M8 18V6l8 12V6M5 10.5h14M5 13.5h14" strokeWidth="2" />
            </svg>
          </span>
          MyChange
        </button>
        {onResult ? (
          <nav className="nav" aria-label="Sections">
            <button onClick={() => go('charges')}>Charges</button>
            <button onClick={() => go('letter')}>Letter</button>
            <button className="nav-cta" onClick={home}>
              New check
            </button>
          </nav>
        ) : (
          <nav className="nav" aria-label="Sections">
            <button className="nav-wide" onClick={() => go('why')}>
              Why
            </button>
            <button className="nav-wide" onClick={() => go('how')}>
              How
            </button>
            <button className="nav-wide" onClick={() => go('rules')}>
              Rules
            </button>
            <button className="nav-cta" onClick={() => go('start')}>
              Check statement
            </button>
          </nav>
        )}
      </header>

      {result && loaded ? (
        <Result result={result} loaded={loaded} institution={institution} setInstitution={setInstitution} reset={home} />
      ) : (
        <Home
          busy={busy}
          error={error}
          pendingPdf={pendingPdf}
          cancelPdf={() => setPendingPdf(null)}
          openFile={openFile}
          openSample={() => accept(SAMPLE_NAME, parseText(SAMPLE_CSV))}
          openText={(text) => accept('Pasted text', parseText(text))}
        />
      )}

      <footer className="foot">
        <p>
          MyChange compares the charges on a statement with published rules. A flag means a charge appears to be above the rule, going only by what the
          statement shows. It is not legal or financial advice, and your bank may have an explanation.
        </p>
        <p className="foot-sources">
          Rules from:{' '}
          {SOURCE_LINKS.map((s, i) => (
            <span key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer">
                {s.label}
              </a>
              {i < SOURCE_LINKS.length - 1 ? '; ' : '.'}
            </span>
          ))}{' '}
          Stamp duty rule from the Nigeria Tax Act 2025 as notified by banks. Refund figure from the{' '}
          <a href="https://www.cbn.gov.ng/Out/2016/CCD/CBN_Press_Statement_Bank-charges.pdf" target="_blank" rel="noreferrer">
            CBN press statement of February 2016
          </a>
          . Checks cover charges dated 1 January 2026 onward. Illustrations are original drawings.
        </p>
        <p>Built by Magnus for Zura Hack: Beta Edition.</p>
      </footer>
    </div>
  )
}

function Home(props: {
  busy: boolean
  error: string | null
  pendingPdf: { file: File; wrong: boolean } | null
  cancelPdf: () => void
  openFile: (file: File, password?: string) => void
  openSample: () => void
  openText: (text: string) => void
}) {
  const [dragging, setDragging] = useState(false)
  const [pasting, setPasting] = useState(false)
  const [text, setText] = useState('')
  const [password, setPassword] = useState('')
  const [step, setStep] = useState<Step>(0)
  const input = useRef<HTMLInputElement>(null)
  const board = useReveal<HTMLElement>()

  return (
    <main className="home" ref={board}>
      <StringLine container={board} />

      <section className="hero">
        <div className="hero-copy">
          <p className="kicker">A charge check for Nigerian bank accounts</p>
          <h1>
            Bank, where
            <br />
            my <span className="h1-mark">change?</span>
          </h1>
          <p className="lede">
            Drop in your statement. MyChange checks every fee on it against the Central Bank&rsquo;s 2026 charge rules and shows which ones look too high, with
            the rule beside each.
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary" onClick={() => go('start')}>
              Check my statement {Icon.arrow}
            </button>
            <button className="btn" onClick={props.openSample}>
              Try the sample
            </button>
          </div>
          <p className="hero-hint">Tap a numbered strip on the board to see that part of the check.</p>
        </div>
        <HeroArt
          onStep={(s) => {
            setStep(s)
            go('how')
          }}
        />
      </section>

      <section className="chapter" id="start">
        <header className="chapter-head reveal">
          <span className="chapter-n">01</span>
          <h2>Pin your statement here</h2>
        </header>
        <div className="note drop-card reveal" style={{ '--r': '-0.6deg' } as CSSProperties}>
          <Pin color="red" />
          <div
            className={`drop${dragging ? ' is-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const file = e.dataTransfer.files[0]
              if (file) props.openFile(file)
            }}
          >
            <span className="drop-icon">{Icon.upload}</span>
            <p className="drop-title">{props.busy ? 'Reading your statement…' : 'Drop your statement here'}</p>
            <p className="drop-sub">PDF or CSV from your bank app.</p>
            <div className="drop-actions">
              <button className="btn btn-primary" onClick={() => input.current?.click()} disabled={props.busy}>
                Choose a file
              </button>
              <button className="btn" onClick={props.openSample} disabled={props.busy}>
                Try a sample statement
              </button>
            </div>
            <p className="drop-sample">
              Want to try the drop itself?{' '}
              <a href="/sample-statement.pdf" download="mychange-sample-statement.pdf">
                Download the made-up sample PDF
              </a>
              .
            </p>
            <p className="private">
              {Icon.lock}
              Read in this browser. Your statement is never uploaded.
            </p>
            <input
              ref={input}
              type="file"
              accept=".pdf,.csv,.tsv,.txt,application/pdf,text/csv,text/plain"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) props.openFile(file)
                e.target.value = ''
              }}
            />
          </div>

          {props.pendingPdf && (
            <form
              className="notice"
              onSubmit={(e) => {
                e.preventDefault()
                props.openFile(props.pendingPdf!.file, password)
              }}
            >
              <label htmlFor="pdf-password">
                {props.pendingPdf.wrong ? 'That password did not open it. Try again.' : 'This PDF is locked. Enter the password your bank gave you.'}
              </label>
              <div className="row">
                <input id="pdf-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
                <button className="btn btn-primary" type="submit">
                  Open
                </button>
                <button className="btn" type="button" onClick={props.cancelPdf}>
                  Cancel
                </button>
              </div>
              <p className="hint">The password is used in this browser only to open the file.</p>
            </form>
          )}

          {props.error && (
            <p className="notice notice-error" role="alert">
              {props.error}
            </p>
          )}

          <button className="link" onClick={() => setPasting((v) => !v)} aria-expanded={pasting}>
            {pasting ? 'Hide paste box' : 'No file? Paste your bank alerts or CSV text instead'}
          </button>
          {pasting && (
            <div className="paste">
              <label htmlFor="paste-box" className="sr-only">
                Bank alerts or CSV text
              </label>
              <textarea
                id="paste-box"
                rows={6}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={'Acct: ****1234 Amt: NGN20,000.00 DR Desc: NIP TRANSFER TO ADA Date: 02-Jun-2026\n\nAcct: ****1234 Amt: NGN26.88 DR Desc: NIP CHARGE + VAT Date: 02-Jun-2026'}
              />
              <button className="btn btn-primary" onClick={() => props.openText(text)} disabled={!text.trim()}>
                Check these
              </button>
              <p className="hint">Alert reading is experimental. A statement file gives a fuller check.</p>
            </div>
          )}
        </div>
      </section>

      <section className="chapter" id="why">
        <header className="chapter-head reveal">
          <span className="chapter-n">02</span>
          <h2>Why check at all</h2>
        </header>
        <div className="pairs">
          <div className="pair reveal">
            <figure className="photo" style={{ '--r': '-3deg' } as CSSProperties}>
              <Pin />
              <div className="photo-in">
                <Danfo title="A yellow danfo bus" />
              </div>
            </figure>
            <div className="note pair-text" style={{ '--r': '1.2deg' } as CSSProperties}>
              <Pin />
              <h3>The small money adds up</h3>
              <p>₦10 here, ₦53.75 there. Nobody reads a statement line by line, so it stays gone. You would not let a conductor keep your change.</p>
            </div>
          </div>
          <div className="pair pair-flip reveal">
            <figure className="photo" style={{ '--r': '2.4deg' } as CSSProperties}>
              <Pin />
              <div className="photo-in photo-teal">
                <CalendarPage title="A calendar page showing 1 May 2026" />
              </div>
            </figure>
            <div className="note pair-text" style={{ '--r': '-1.4deg' } as CSSProperties}>
              <Pin />
              <h3>1 May 2026</h3>
              <p>The Central Bank cut what banks may charge. Your statement shows whether the charges on your account followed.</p>
            </div>
          </div>
          <div className="pair reveal">
            <figure className="photo" style={{ '--r': '-2deg' } as CSSProperties}>
              <Pin />
              <div className="photo-in">
                <CoinStack title="Stacks of coins" />
              </div>
            </figure>
            <div className="note pair-text" style={{ '--r': '1deg' } as CSSProperties}>
              <Pin />
              <h3>Ask, and banks refund</h3>
              <p>In 2015 alone, complaints to the CBN made banks refund over ₦6.2 billion. A complaint that names the rule is harder to wave away.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="chapter" id="how">
        <header className="chapter-head reveal">
          <span className="chapter-n">03</span>
          <h2>How it reads your statement</h2>
        </header>
        <div className="note how-card reveal">
          <Pin color="red" />
          <Exploded step={step} setStep={setStep} />
        </div>
      </section>

      <section className="chapter" id="rules">
        <header className="chapter-head reveal">
          <span className="chapter-n">04</span>
          <h2>Three rules that changed</h2>
        </header>
        <div className="torn-row">
          <article className="torn reveal" style={{ '--r': '-2.2deg' } as CSSProperties}>
            <span className="torn-tab">
              <Pin color="red" />1 May 2026
            </span>
            <strong>₦0</strong>
            <p>to send ₦5,000 or less to another bank.</p>
            <cite>CBN Guide 2026, 7.2.2</cite>
          </article>
          <article className="torn reveal" style={{ '--r': '1.6deg' } as CSSProperties}>
            <span className="torn-tab">
              <Pin color="red" />1 May 2026
            </span>
            <strong>₦0</strong>
            <p>card maintenance on naira cards.</p>
            <cite>CBN Guide 2026, 8.2.2</cite>
          </article>
          <article className="torn reveal" style={{ '--r': '-1deg' } as CSSProperties}>
            <span className="torn-tab">
              <Pin color="red" />1 Jan 2026
            </span>
            <strong>₦50</strong>
            <p>stamp duty is paid by the sender, and only from ₦10,000.</p>
            <cite>Nigeria Tax Act 2025</cite>
          </article>
          <figure className="torn-book reveal" aria-hidden="true">
            <RuleBook />
          </figure>
        </div>
        <div className="closing reveal">
          <p>That is the whole case. Now check yours.</p>
          <button className="btn btn-primary" onClick={() => go('start')}>
            Check my statement {Icon.arrow}
          </button>
        </div>
      </section>
    </main>
  )
}

/** Coins fly into the total the first time the ticket shows. */
function CoinBurst({ count }: { count: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const coins = useRef(
    Array.from({ length: Math.min(40, 10 + count * 4) }, (_, i) => ({
      angle: (i * 2.399) % (Math.PI * 2),
      distance: 0.55 + ((i * 7) % 10) / 22,
      delay: ((i * 3) % 10) / 22,
      size: 3 + ((i * 5) % 4),
    })),
  )
  useCanvasLoop(canvas, (ctx, w, h, _dt, t) => {
    ctx.clearRect(0, 0, w, h)
    if (t === 0 || t > 1.9) return
    const cx = w * 0.36
    const cy = h * 0.35
    for (const c of coins.current) {
      const k = Math.max(0, Math.min(1, (t - c.delay) / 0.95))
      if (k <= 0 || k >= 1) continue
      const ease = 1 - Math.pow(1 - k, 3)
      const reach = Math.max(w, h) * c.distance * (1 - ease)
      const x = cx + Math.cos(c.angle) * reach
      const y = cy + Math.sin(c.angle) * reach * 0.7
      ctx.globalAlpha = Math.min(1, (1 - k) * 3)
      ctx.fillStyle = '#ffc72c'
      ctx.strokeStyle = '#171512'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(x, y, c.size, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  })
  return <canvas ref={canvas} className="burst" aria-hidden="true" />
}

function Result(props: {
  result: AuditResult
  loaded: Loaded
  institution: InstitutionType
  setInstitution: (i: InstitutionType) => void
  reset: () => void
}) {
  const { result, loaded } = props
  const s = result.summary
  const counts = useMemo(
    () => ({
      flagged: result.findings.filter((f) => matches(f, 'flagged')).length,
      ask: result.findings.filter((f) => matches(f, 'ask')).length,
      ok: result.findings.filter((f) => matches(f, 'ok')).length,
      tax: result.findings.filter((f) => matches(f, 'tax')).length,
      all: result.findings.length,
    }),
    [result],
  )
  const [filter, setFilter] = useState<Filter>(counts.flagged > 0 ? 'flagged' : counts.ask > 0 ? 'ask' : 'all')
  const [open, setOpen] = useState<number | null>(null)
  const [showLetter, setShowLetter] = useState(false)
  const [hide, setHide] = useState(false)
  const show = (text: string) => (hide ? maskNarration(text) : text)
  const figure = useCountUp(s.flagged)
  const shown = result.findings.filter((f) => matches(f, filter))
  const letterRef = useRef<HTMLDivElement>(null)
  const clean = s.flaggedCount === 0

  return (
    <main className="result">
      <aside className="ticket-col">
        <article className="ticket" aria-label="Charge check summary">
          <Pin color="red" />
          {!clean && <CoinBurst count={s.flaggedCount} />}
          <header className="ticket-head">
            <span>MyChange charge check</span>
            <span>{formatDate(todayIso())}</span>
          </header>
          <p className="ticket-file">{statementLabel(loaded.name, loaded.parsed.format)}</p>
          <p className="ticket-period">
            {s.from && s.to ? `${formatDate(s.from)} to ${formatDate(s.to)}` : ''} · {s.txnCount} transactions read
          </p>

          <div className={`ticket-figure${clean ? ' is-clean' : ''}`}>
            <span className="stamp" aria-hidden="true">
              {clean ? 'All clear' : 'Change due'}
            </span>
            <p className="figure" aria-live="polite">
              {formatNaira(figure, { decimals: true })}
            </p>
            <p className="figure-label">
              {clean
                ? 'No charge on this statement is above the rules MyChange checks.'
                : `appears overcharged across ${s.flaggedCount} ${s.flaggedCount === 1 ? 'charge' : 'charges'}`}
            </p>
          </div>

          <dl className="ticket-rows">
            <div>
              <dt>Bank charges paid</dt>
              <dd>{formatNaira(s.totalCharges, { decimals: true })}</dd>
            </div>
            <div>
              <dt>Government taxes (stamp duty, VAT)</dt>
              <dd>{formatNaira(s.totalTax, { decimals: true })}</dd>
            </div>
            <div>
              <dt>Worth asking your bank about</dt>
              <dd>{formatNaira(s.toAsk, { decimals: true })}</dd>
            </div>
            <div>
              <dt>Avoidable with a different habit</dt>
              <dd>{formatNaira(s.avoidable, { decimals: true })}</dd>
            </div>
          </dl>

          <div className="perforation" aria-hidden="true" />

          <div className="ticket-actions">
            {(s.flaggedCount > 0 || s.askCount > 0) && (
              <button
                className="btn btn-primary btn-wide"
                onClick={() => {
                  setShowLetter(true)
                  requestAnimationFrame(() => letterRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
                }}
              >
                Write my complaint letter {Icon.arrow}
              </button>
            )}
            <button className="btn btn-wide" onClick={props.reset}>
              Check another statement
            </button>
          </div>
          {loaded.parsed.skipped > 0 && (
            <p className="hint">
              {loaded.parsed.skipped} {loaded.parsed.skipped === 1 ? 'row' : 'rows'} could not be read and {loaded.parsed.skipped === 1 ? 'was' : 'were'} left out, so
              a flag may be missing its matching payment.
            </p>
          )}
          <button
            className="link report-link"
            onClick={() => {
              const text = buildReport(loaded.txns, result, loaded.parsed.skipped, loaded.parsed.format, loaded.parsed.report)
              const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
              const a = document.createElement('a')
              a.href = url
              a.download = 'mychange-reader-report.txt'
              a.click()
              URL.revokeObjectURL(url)
            }}
          >
            Result looks wrong? Download a reader report (names hidden)
          </button>
        </article>

        <label className="mfb">
          <input type="checkbox" checked={props.institution === 'mfb'} onChange={(e) => props.setInstitution(e.target.checked ? 'mfb' : 'bank')} />
          <span>
            This account is with a microfinance bank
            <small>They may add 10% to the transfer fee (CBN Guide 2026, 7.2.2).</small>
          </span>
        </label>
        <label className="mfb">
          <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} />
          <span>
            Hide names and numbers
            <small>For sharing your screen. The check still runs on the real statement.</small>
          </span>
        </label>
      </aside>

      <section className="list-col" id="charges" aria-label="Charges found">
        <div className="chips" role="tablist" aria-label="Filter charges">
          {(
            [
              ['flagged', 'Flagged'],
              ['ask', 'To ask'],
              ['ok', 'Fine'],
              ['tax', 'Tax'],
              ['all', 'All'],
            ] as Array<[Filter, string]>
          ).map(([key, label]) => (
            <button key={key} role="tab" aria-selected={filter === key} className={`chip${filter === key ? ' is-on' : ''}`} onClick={() => setFilter(key)}>
              {label} <span>{counts[key]}</span>
            </button>
          ))}
        </div>

        {result.findings.length === 0 ? (
          <p className="empty">
            No bank charges were found among the {s.txnCount} transactions read. If your statement does have charges, the descriptions may be worded in a way
            MyChange does not recognise yet.
          </p>
        ) : shown.length === 0 ? (
          <p className="empty">Nothing in this group.</p>
        ) : (
          <ul className="findings">
            {shown.map((f) => {
              const isOpen = open === f.txn.id
              return (
                <li key={f.txn.id} className={`finding v-${f.verdict}`}>
                  <button className="finding-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : f.txn.id)}>
                    <span className="finding-main">
                      <span className="finding-top">
                        <span className={`pill v-${f.verdict}`}>{VERDICT_LABEL[f.verdict]}</span>
                        <span className="finding-date">{formatDate(f.txn.date)}</span>
                      </span>
                      <span className="finding-narration">{show(f.txn.narration) || CATEGORY_LABEL[f.category]}</span>
                      <span className="finding-reason">{f.reason}</span>
                    </span>
                    <span className="finding-money">
                      <span className="finding-amount">{formatNaira(f.txn.amount, { decimals: true })}</span>
                      {f.excess > 0 && <span className="finding-excess">{formatNaira(f.excess, { decimals: true })} over</span>}
                    </span>
                    <span className={`chev${isOpen ? ' is-open' : ''}`}>{Icon.chevron}</span>
                  </button>
                  {isOpen && (
                    <div className="finding-body">
                      <dl>
                        <div>
                          <dt>Type</dt>
                          <dd>{CATEGORY_LABEL[f.category]}</dd>
                        </div>
                        {f.parent && (
                          <div>
                            <dt>Matched to</dt>
                            <dd>
                              {show(f.parent.narration)} · {formatNaira(f.parent.amount, { decimals: true })}
                            </dd>
                          </div>
                        )}
                        {f.allowed !== undefined && (
                          <div>
                            <dt>Most the rule allows</dt>
                            <dd>
                              {formatNaira(f.allowed, { decimals: true })}
                              {f.category === 'stamp_duty' ? '' : ' including VAT'}
                            </dd>
                          </div>
                        )}
                        {f.rule && (
                          <div>
                            <dt>Rule</dt>
                            <dd>
                              <strong>
                                {f.rule.source}
                                {f.rule.section ? `, ${/^\d/.test(f.rule.section) ? 'section ' : ''}${f.rule.section}` : ''}
                              </strong>
                              <br />
                              {f.rule.text}
                            </dd>
                          </div>
                        )}
                        {f.tip && (
                          <div>
                            <dt>To avoid it</dt>
                            <dd>{f.tip}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <div ref={letterRef} id="letter">
          {showLetter ? (
            <Letter result={result} hide={hide} />
          ) : (
            (s.flaggedCount > 0 || s.askCount > 0) && (
              <button className="letter-tease" onClick={() => setShowLetter(true)}>
                <Pin />
                <strong>Next: the complaint letter</strong>
                <span>Drafted from the charges above, with the rule cited for each.</span>
              </button>
            )
          )}
        </div>
      </section>
    </main>
  )
}

function Letter({ result, hide }: { result: AuditResult; hide: boolean }) {
  const [name, setName] = useState('')
  const [bank, setBank] = useState('')
  const [accountLast4, setAccountLast4] = useState('')
  const [copied, setCopied] = useState(false)
  const letter = useMemo(() => buildLetter(result, { name, bank, accountLast4 }, todayIso()), [result, name, bank, accountLast4])

  async function copy() {
    try {
      await navigator.clipboard.writeText(letter.body)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([letter.body], { type: 'text/plain' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'bank-charges-complaint.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="note letter" aria-label="Complaint letter">
      <Pin />
      <h2>Your complaint letter</h2>
      <p className="letter-steps">
        Send it to your bank first and ask for a tracking number. If the bank does not resolve it, forward the same letter and the tracking number to the
        CBN Consumer Protection Department at <a href={`mailto:${CBN_COMPLAINT_EMAIL}`}>{CBN_COMPLAINT_EMAIL}</a>.
      </p>
      <div className="letter-fields">
        <label>
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </label>
        <label>
          Bank
          <input value={bank} onChange={(e) => setBank(e.target.value)} />
        </label>
        <label>
          Last 4 digits of account
          <input value={accountLast4} onChange={(e) => setAccountLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" />
        </label>
      </div>
      {hide && <p className="hint">Names are hidden on screen only. Copy, download and email use the real letter.</p>}
      <pre className="letter-body" tabIndex={0}>
        {hide ? letter.body.replace(/"([^"\n]+)"/g, (_, n: string) => `"${maskNarration(n)}"`) : letter.body}
      </pre>
      <div className="letter-actions">
        <button className="btn btn-primary" onClick={copy}>
          {copied ? 'Copied' : 'Copy letter'}
        </button>
        <button className="btn" onClick={download}>
          Download .txt
        </button>
        <a className="btn" href={`mailto:?subject=${encodeURIComponent(letter.subject)}&body=${encodeURIComponent(letter.body)}`}>
          Open in email
        </a>
      </div>
    </section>
  )
}
