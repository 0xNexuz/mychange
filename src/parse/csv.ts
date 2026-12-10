import type { Direction, Txn } from '../core/types'
import { parseDate, parseMoney } from '../core/money'

export interface ParseResult {
  txns: Txn[]
  /** Rows that looked like transactions but could not be read */
  skipped: number
  /** How the input was read, for display */
  format: string
  /** Layout notes for debugging the reader, with names and long numbers hidden */
  report?: string[]
}

function splitLine(line: string, delimiter: string): string[] {
  const cells: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === delimiter) {
      cells.push(cell.trim())
      cell = ''
    } else cell += ch
  }
  cells.push(cell.trim())
  return cells
}

function detectDelimiter(lines: string[]): string {
  const sample = lines.slice(0, 15)
  let best = ','
  let bestScore = 0
  for (const d of [',', '\t', ';', '|']) {
    const score = sample.reduce((s, l) => s + (l.split(d).length - 1), 0)
    if (score > bestScore) {
      best = d
      bestScore = score
    }
  }
  return best
}

const COLUMN_PATTERNS = {
  date: /^(trans(action)?\.?\s*)?date|^txn date|^posted|^post date|^value date|^time$|^date\/time/i,
  narration: /narration|description|details|remarks?|particulars|memo|transaction$/i,
  debit: /debit|withdrawals?|money out|paid out|^dr$|outflow/i,
  credit: /credit|deposits?|lodgements?|money in|paid in|^cr$|inflow/i,
  amount: /^amount|^amt/i,
  type: /^type$|^dr\/cr$|^cr\/dr$|direction|^trans(action)? type$/i,
  balance: /balance|^bal$/i,
}
type Column = keyof typeof COLUMN_PATTERNS

function mapHeader(cells: string[]): Partial<Record<Column, number>> | null {
  const map: Partial<Record<Column, number>> = {}
  cells.forEach((cell, i) => {
    const c = cell.replace(/\(.*?\)/g, '').trim()
    for (const key of Object.keys(COLUMN_PATTERNS) as Column[]) {
      if (map[key] === undefined && COLUMN_PATTERNS[key].test(c)) {
        map[key] = i
        break
      }
    }
  })
  const hasMoney = map.amount !== undefined || map.debit !== undefined || map.credit !== undefined
  return map.date !== undefined && hasMoney ? map : null
}

/** Read a CSV/TSV export with a header row naming date, narration and amount columns. */
export function parseCsv(text: string): ParseResult | null {
  const lines = text.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return null
  const delimiter = detectDelimiter(lines)
  let header: Partial<Record<Column, number>> | null = null
  let start = -1
  for (let i = 0; i < Math.min(lines.length, 40); i++) {
    header = mapHeader(splitLine(lines[i], delimiter))
    if (header) {
      start = i + 1
      break
    }
  }
  if (!header) return null

  const txns: Txn[] = []
  let skipped = 0
  for (let i = start; i < lines.length; i++) {
    const cells = splitLine(lines[i], delimiter)
    const date = parseDate(cells[header.date!])
    if (!date) continue
    const narration = header.narration !== undefined ? (cells[header.narration] ?? '') : ''
    let amount: number | null = null
    let direction: Direction | null = null
    const debit = header.debit !== undefined ? parseMoney(cells[header.debit]) : null
    const credit = header.credit !== undefined ? parseMoney(cells[header.credit]) : null
    if (debit && debit !== 0) {
      amount = Math.abs(debit)
      direction = 'debit'
    } else if (credit && credit !== 0) {
      amount = Math.abs(credit)
      direction = 'credit'
    } else if (header.amount !== undefined) {
      const raw = cells[header.amount] ?? ''
      const value = parseMoney(raw)
      if (value !== null && value !== 0) {
        amount = Math.abs(value)
        const type = header.type !== undefined ? (cells[header.type] ?? '') : ''
        if (/^(d|dr|debit|out)/i.test(type) || /DR$/i.test(raw.trim())) direction = 'debit'
        else if (/^(c|cr|credit|in)/i.test(type) || /CR$/i.test(raw.trim())) direction = 'credit'
        else direction = value < 0 ? 'debit' : 'credit'
      }
    }
    if (amount === null || direction === null) {
      skipped++
      continue
    }
    const balance = header.balance !== undefined ? parseMoney(cells[header.balance]) : null
    txns.push({ id: txns.length, date, narration, amount, direction, balance: balance ?? undefined })
  }
  if (txns.length === 0) return null
  return { txns, skipped, format: 'CSV export' }
}
