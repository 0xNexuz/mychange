import { INTERNAL } from './audit'
import { classify } from './classify'
import { maskNarration } from './mask'
import { STAMP_DUTY_THRESHOLD } from './rules'
import type { AuditResult, Txn } from './types'

const money = (k: number) => (k / 100).toFixed(2)

/**
 * A plain-text report for debugging a statement the reader got wrong. Names, account
 * numbers and references are hidden; dates, times and amounts are kept.
 */
export function buildReport(txns: Txn[], result: AuditResult, skipped: number, format: string, parserNotes: string[] = []): string {
  const out: string[] = []
  const s = result.summary
  out.push('MyChange reader report (names and long numbers hidden)')
  out.push(`format: ${format}; transactions read: ${txns.length}; rows not read: ${skipped}`)
  out.push(`charges: ${s.chargeCount}; flagged: ${s.flaggedCount}; ask: ${s.askCount}; total charges: ${money(s.totalCharges)}; total tax: ${money(s.totalTax)}`)
  const amounts = new Map<string, number>()
  for (const f of result.findings) {
    const key = `${f.category} ${money(f.txn.amount)} ${f.verdict}`
    amounts.set(key, (amounts.get(key) ?? 0) + 1)
  }
  out.push('', 'CHARGE LINES BY TYPE, AMOUNT, VERDICT')
  for (const [key, n] of [...amounts].sort((a, b) => b[1] - a[1]).slice(0, 60)) out.push(`  ${n} x ${key}`)

  out.push('', 'FLAGGED LINES AND THEIR DAY')
  const flagged = result.findings.filter((f) => f.verdict === 'over' || f.verdict === 'not_allowed').slice(0, 40)
  for (const f of flagged) {
    out.push(`* ${f.txn.date} ${f.txn.time ?? ''} ${f.category} ${money(f.txn.amount)} :: ${f.reason}`)
    const day = txns.filter((t) => t.date === f.txn.date)
    const duties = day.filter((t) => classify(t) === 'stamp_duty').length
    const big = day.filter((t) => t.amount >= STAMP_DUTY_THRESHOLD && classify(t) === null)
    out.push(`    that day: ${day.length} rows, ${duties} stamp duties, ${big.filter((t) => t.direction === 'debit').length} debits and ${big.filter((t) => t.direction === 'credit').length} credits of 10,000+`)
    for (const t of big.slice(0, 12)) {
      out.push(`      ${t.time ?? ''} ${t.direction} ${money(t.amount)} ${INTERNAL.test(t.narration) ? '[own pocket] ' : ''}${maskNarration(t.narration)}`)
    }
  }
  out.push('', 'READER NOTES (OK = sample of rows read, SKIP = rows not read, DUTY? = stamp duty with an unusual amount)')
  out.push(...parserNotes)
  return out.join('\n')
}
