/**
 * Reads pasted bank SMS or email alerts. Experimental: alert wording differs by bank and
 * these patterns have not yet been checked against a wide set of real alerts.
 *
 * Understands the common shape:
 *   Acct: ****1234 Amt: NGN5,000.00 DR Desc: NIP TRANSFER TO ADA Avail Bal: NGN12,000.00 Date: 10-Nov-2026
 * and "Debit"/"Credit" worded alerts with Amt/Amount, Desc/Narration/Remarks and Date fields.
 */
import type { Direction, Txn } from '../core/types'
import { parseDate, parseMoney } from '../core/money'
import type { ParseResult } from './csv'

const AMOUNT = /(?:amt|amount)\s*[:=]?\s*((?:NGN|N|₦)?\s?[\d,]+\.\d{2})\s*(DR|CR|debit|credit)?/i
const DESC = /(?:desc(?:ription)?|narration|remarks?|details)\s*[:=]\s*(.+?)(?=\s+(?:avail(?:able)?\.?\s*bal|bal(?:ance)?|date|time|acct|a\/c)\b|$)/i
const DATE = /(?:date|time)\s*[:=]\s*([0-9A-Za-z/\- ,.]+?\d{2,4})\b/i

export function parseAlerts(text: string): ParseResult | null {
  // One alert per paragraph, or per line when each line carries its own amount.
  let blocks = text.split(/\n\s*\n/).map((b) => b.replace(/\s+/g, ' ').trim()).filter(Boolean)
  if (blocks.length === 1) {
    const perLine = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => AMOUNT.test(l))
    if (perLine.length > 1) blocks = perLine
  }
  const txns: Txn[] = []
  let skipped = 0
  for (const block of blocks) {
    const amount = block.match(AMOUNT)
    if (!amount) continue
    const value = parseMoney(amount[1])
    const date = parseDate(block.match(DATE)?.[1])
    let direction: Direction | null = null
    const marker = amount[2] ?? ''
    if (/^(dr|debit)/i.test(marker) || /\bdebit(ed)?\b/i.test(block)) direction = 'debit'
    else if (/^(cr|credit)/i.test(marker) || /\bcredit(ed)?\b/i.test(block)) direction = 'credit'
    if (value === null || !date || !direction) {
      skipped++
      continue
    }
    const narration = block.match(DESC)?.[1]?.trim() ?? ''
    txns.push({ id: txns.length, date, narration, amount: Math.abs(value), direction })
  }
  if (txns.length === 0) return null
  txns.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id))
  txns.forEach((t, i) => (t.id = i))
  return { txns, skipped, format: 'Pasted alerts' }
}
