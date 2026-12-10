/**
 * Turns positioned text lines (from a PDF) into transactions.
 *
 * Works on the layout most statements share: a header row naming the columns, then one
 * row per transaction that starts with a date and ends with money figures. Debit and
 * credit are told apart by which header column a figure lines up under; if that fails,
 * by how the running balance moved.
 */
import type { Direction, Txn } from '../core/types'
import { leadingDate, looksLikeAmount, parseMoney } from '../core/money'
import type { ParseResult } from './csv'
import { maskNarration } from '../core/mask'

export interface Cell {
  /** Left edge */
  x: number
  /** Right edge */
  right: number
  text: string
}
export interface Line {
  page: number
  /** Baseline position on the page (PDF units, larger is higher), when known */
  y?: number
  cells: Cell[]
}

interface Columns {
  debit?: number
  credit?: number
  balance?: number
  amount?: number
}

const HEADER = {
  debit: /^(debits?|withdrawals?|money out|paid out|dr)$/i,
  credit: /^(credits?|deposits?|lodgements?|money in|paid in|cr)$/i,
  balance: /^(balance|bal|closing balance|running balance)/i,
  amount: /^(amount|amt)/i,
}

function findColumns(line: Line): Columns | null {
  const cols: Columns = {}
  for (const cell of line.cells) {
    const text = cell.text.replace(/\(.*?\)/g, '').trim()
    for (const key of Object.keys(HEADER) as Array<keyof Columns>) {
      if (cols[key] === undefined && HEADER[key].test(text)) cols[key] = cell.right
    }
  }
  const hasMoney = (cols.debit !== undefined && cols.credit !== undefined) || cols.amount !== undefined
  return hasMoney ? cols : null
}

function nearest(right: number, cols: Columns): keyof Columns | null {
  let best: keyof Columns | null = null
  let bestDistance = Infinity
  for (const key of Object.keys(cols) as Array<keyof Columns>) {
    const d = Math.abs((cols[key] as number) - right)
    if (d < bestDistance) {
      best = key
      bestDistance = d
    }
  }
  return bestDistance <= 60 ? best : null
}

/** One line of the page as the reader saw it: each cell's right edge and text, names and long numbers hidden. */
function describe(line: Line, index: number): string {
  const cells = line.cells.map((c) => {
    const text = looksLikeAmount(c.text) || leadingDate(c.text) ? c.text : maskNarration(c.text.replace(/\d{7,}/g, (m) => '#'.repeat(m.length)))
    return `${Math.round(c.right)}:${text}`
  })
  return `L${index} p${line.page} y${line.y === undefined ? '?' : Math.round(line.y)} | ${cells.join(' | ')}`
}

export function linesToTxns(lines: Line[]): ParseResult | null {
  const report: string[] = []
  const note = (index: number, tag: string) => {
    if (report.length > 700) return
    for (let j = Math.max(0, index - 2); j <= Math.min(lines.length - 1, index + 2); j++) {
      report.push(`${j === index ? tag : '      '} ${describe(lines[j], j)}`)
    }
    report.push('')
  }
  let sampled = 0
  let oddDuty = 0
  let cols: Columns | null = null
  const txns: Txn[] = []
  let skipped = 0
  let previousBalance: number | undefined
  let current: Txn | null = null

  // Descriptions that wrap are sometimes centred on their row, so part of the text sits
  // on a line above the dated line. A loose line belongs to whichever dated row is nearer.
  const isDated = lines.map((l) => !findColumns(l) && leadingDate(l.cells.map((c) => c.text).join(' ').replace(/\s+/g, ' ').trim()) !== null)
  const belongsToNext = (i: number): boolean => {
    const y = lines[i].y
    if (y === undefined) return false
    let next = -1
    for (let j = i + 1; j < lines.length && lines[j].page === lines[i].page; j++) {
      if (findColumns(lines[j])) break
      if (isDated[j]) {
        next = j
        break
      }
    }
    let prevOnPage = -1
    for (let j = i - 1; j >= 0 && lines[j].page === lines[i].page; j--) {
      if (findColumns(lines[j])) break
      if (isDated[j]) {
        prevOnPage = j
        break
      }
    }
    if (next < 0) {
      // Last loose line on a page. A line trailing its own row sits close under it; one
      // that sits a full row lower is the first line of a row that starts the next page.
      const nextLine = lines[i + 1]
      const startsNextPage = nextLine !== undefined && nextLine.page === lines[i].page + 1 && isDated[i + 1]
      const prevY = prevOnPage >= 0 ? lines[prevOnPage].y : undefined
      return startsNextPage && prevY !== undefined && Math.abs(y - prevY) > 16
    }
    if (lines[next].y === undefined) return false
    const toNext = Math.abs(y - (lines[next].y as number))
    if (toNext > 16) return false
    let prev = -1
    for (let j = i - 1; j >= 0 && lines[j].page === lines[i].page; j--) {
      if (findColumns(lines[j])) break
      if (isDated[j]) {
        prev = j
        break
      }
    }
    if (prev < 0 || lines[prev].y === undefined) return true
    return toNext < Math.abs(y - (lines[prev].y as number))
  }
  let prefix = ''

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    const header = findColumns(line)
    if (header) {
      if (!cols) report.push(`HEADER ${JSON.stringify(header)}`, `       ${describe(line, index)}`, '')
      cols = header
      current = null
      prefix = ''
      continue
    }
    const text = line.cells.map((c) => c.text).join(' ').replace(/\s+/g, ' ').trim()
    const dated = leadingDate(text)
    if (!dated) {
      // A line without a date continues the narration of the row above it.
      if (text && !/page \d+|opening balance|closing balance|total/i.test(text)) {
        const extra = line.cells
          .filter((c) => !looksLikeAmount(c.text) && !/^[\d\s-]+$/.test(c.text))
          .map((c) => c.text)
          .join(' ')
          .trim()
        if (extra && belongsToNext(index)) prefix = `${prefix} ${extra}`.trim()
        else if (extra && current) current.narration = `${current.narration} ${extra}`.trim()
      }
      continue
    }

    const money = line.cells.filter((c) => looksLikeAmount(c.text))
    if (money.length === 0) {
      current = null
      continue
    }
    let debit: number | null = null
    let credit: number | null = null
    let balance: number | undefined
    let loose: number | null = null
    let looseSigned: number | null = null
    // Statements that print a dash in an empty column give three slots in order:
    // debit, credit, balance. That is read directly; no guessing by position.
    const slots = line.cells.filter((c) => looksLikeAmount(c.text) || /^[-\u2013\u2014]{1,3}$/.test(c.text.trim()))
    const slotted = slots.length === 3 && slots.some((c) => !looksLikeAmount(c.text)) && looksLikeAmount(slots[2].text)
    if (slotted) {
      const value = (c: Cell) => (looksLikeAmount(c.text) ? parseMoney(c.text) : null)
      const d = value(slots[0])
      const c = value(slots[1])
      debit = d === null ? null : Math.abs(d)
      credit = c === null ? null : Math.abs(c)
      balance = value(slots[2]) ?? undefined
    }
    for (const cell of slotted ? [] : money) {
      const value = parseMoney(cell.text)
      if (value === null) continue
      const column = cols ? nearest(cell.right, cols) : null
      if (column === 'debit') debit = Math.abs(value)
      else if (column === 'credit') credit = Math.abs(value)
      else if (column === 'balance') balance = value
      else if (column === 'amount') {
        loose = Math.abs(value)
        looseSigned = value
      } else if (loose === null) {
        loose = Math.abs(value)
        looseSigned = value
      } else if (balance === undefined) balance = value
    }

    let amount: number | null = null
    let direction: Direction | null = null
    if (debit && !credit) [amount, direction] = [debit, 'debit']
    else if (credit && !debit) [amount, direction] = [credit, 'credit']
    else if (loose !== null) {
      amount = loose
      if (/\bDR\b|\bdebit\b/i.test(text)) direction = 'debit'
      else if (/\bCR\b|\bcredit\b/i.test(text)) direction = 'credit'
      else if (balance !== undefined && previousBalance !== undefined) direction = balance < previousBalance ? 'debit' : 'credit'
      else if (looseSigned !== null && looseSigned < 0) direction = 'debit'
    }
    if (balance !== undefined) previousBalance = balance
    if (amount === null || amount === 0 || direction === null) {
      skipped++
      if (skipped <= 60) note(index, 'SKIP  ')
      current = null
      continue
    }

    // Narration: the dated line minus its date, time, a second (value) date, the money
    // figures, empty-column dashes and long transaction references.
    let narration = dated.rest
    let time: string | undefined
    const clock = narration.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?\s*/i)
    if (clock) {
      let hour = Number(clock[1])
      if (clock[4] && /pm/i.test(clock[4]) && hour < 12) hour += 12
      if (clock[4] && /am/i.test(clock[4]) && hour === 12) hour = 0
      time = `${String(hour).padStart(2, '0')}:${clock[2]}:${clock[3] ?? '00'}`
      narration = narration.slice(clock[0].length)
    }
    const second = leadingDate(narration)
    if (second) narration = second.rest.replace(/^\d{1,2}:\d{2}(:\d{2})?\s*/, '')
    for (const cell of money) narration = narration.replace(cell.text, ' ')
    narration = narration
      .replace(/(^|\s)-{2,}(?=\s|$)/g, ' ')
      .replace(/\b\d{12,}\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    if (prefix) {
      narration = `${prefix} ${narration}`.trim()
      prefix = ''
    }
    if (sampled < 12) {
      sampled++
      note(index, 'OK    ')
    }
    if (/stamp\s*dut/i.test(narration) && amount !== 5000 && oddDuty < 25) {
      oddDuty++
      note(index, 'DUTY? ')
    }
    current = { id: txns.length, date: dated.date, time, narration, amount, direction, balance }
    txns.push(current)
  }
  if (txns.length === 0) return null
  return { txns, skipped, format: 'PDF statement', report }
}
