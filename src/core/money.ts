import type { Kobo } from './types'

/** Parse "1,234.56", "NGN 1,234.56", "₦1,234.56", "(1,234.56)", "-50.00". Returns kobo or null. */
export function parseMoney(raw: string | undefined | null): Kobo | null {
  if (raw == null) return null
  let s = String(raw).trim()
  if (!s) return null
  let negative = false
  if (/^\(.*\)$/.test(s)) {
    negative = true
    s = s.slice(1, -1)
  }
  s = s.replace(/NGN|N(?=\s*\d)|₦|=N=|\s/gi, '')
  s = s.replace(/(DR|CR)$/i, '')
  if (s.startsWith('-')) {
    negative = true
    s = s.slice(1)
  } else if (s.startsWith('+')) {
    s = s.slice(1)
  }
  if (!/^\d{1,3}(,\d{3})*(\.\d{1,2})?$|^\d+(\.\d{1,2})?$/.test(s)) return null
  const n = Number(s.replace(/,/g, ''))
  if (!Number.isFinite(n)) return null
  const kobo = Math.round(n * 100)
  return negative ? -kobo : kobo
}

/** True for strings that look like a money figure with two decimals, e.g. "1,234.56". */
export function looksLikeAmount(raw: string): boolean {
  return /^\(?-?(NGN|₦)?\s?\d{1,3}(,\d{3})*\.\d{2}\)?$|^\(?-?(NGN|₦)?\s?\d+\.\d{2}\)?$/i.test(raw.trim())
}

export function naira(n: number): Kobo {
  return Math.round(n * 100)
}

export function formatNaira(kobo: Kobo, opts: { decimals?: boolean } = {}): string {
  const decimals = opts.decimals ?? kobo % 100 !== 0
  const value = Math.abs(kobo) / 100
  const text = value.toLocaleString('en-NG', {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  })
  return `${kobo < 0 ? '-' : ''}₦${text}`
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
}

function iso(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCMonth() !== m - 1) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/**
 * Parse the date formats Nigerian statements use. Day comes first for numeric dates.
 * Accepts: 2026-05-03, 03/05/2026, 03-05-26, 03-May-2026, 03 May 2026, 3 MAY 26, May 3, 2026.
 */
export function parseDate(raw: string | undefined | null): string | null {
  if (!raw) return null
  const s = String(raw).trim().replace(/,/g, ' ').replace(/\s+/g, ' ')
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (m) return iso(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/)
  if (m) return iso(+m[3], +m[2], +m[1])
  m = s.match(/^(\d{1,2})[-/ ]?([A-Za-z]{3,9})[-/ ]?(\d{2}|\d{4})\b/)
  if (m) {
    const mon = MONTHS[m[2].slice(0, 3).toLowerCase()]
    return mon ? iso(+m[3], mon, +m[1]) : null
  }
  m = s.match(/^([A-Za-z]{3,9}) (\d{1,2}) (\d{4})\b/)
  if (m) {
    const mon = MONTHS[m[1].slice(0, 3).toLowerCase()]
    return mon ? iso(+m[3], mon, +m[2]) : null
  }
  return null
}

/** Finds a date at the start of a line and returns it with the rest of the line. */
export function leadingDate(line: string): { date: string; rest: string } | null {
  const patterns = [
    /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2})\s*/,
    /^(\d{1,2}[-/.]\d{1,2}[-/.](?:\d{4}|\d{2}))\s*/,
    /^(\d{1,2}[-/ ]?[A-Za-z]{3,9}[-/ ,]{0,2}(?:\d{4}|\d{2}))\s*/,
    /^([A-Za-z]{3,9} \d{1,2},? \d{4})\s*/,
  ]
  for (const p of patterns) {
    const m = line.match(p)
    if (m) {
      const date = parseDate(m[1])
      if (date) return { date, rest: line.slice(m[0].length) }
    }
  }
  return null
}

export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${d} ${names[m - 1]} ${y}`
}
