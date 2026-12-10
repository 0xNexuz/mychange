import type { AuditOptions, AuditResult, Category, Finding, Kobo, Txn } from './types'
import { classify } from './classify'
import { formatNaira, naira } from './money'
import {
  BILLS_CAP,
  NOT_IN_GUIDE_RULE,
  SMS_RULE,
  STAMP_DUTY,
  STAMP_DUTY_RULE,
  STAMP_DUTY_THRESHOLD,
  VAT_RATE,
  STATEMENT_RULE,
  TOKEN_RULE,
  accountMaintenanceRate,
  atmFeeCap,
  cardIssuanceCap,
  cardMaintenanceCap,
  isCovered,
  isGuide2026,
  maxTransferFeeCap,
  transferFeeCap,
  withVat,
} from './rules'

/** How many rows away from a charge we look for the transaction it belongs to. */
const LINK_WINDOW = 6

/** Moves between the customer's own pockets (savings sweeps). Never a third-party transfer. */
export const INTERNAL = /owealth|auto\s?-?save|savings? (deposit|withdrawal|top\s?-?up)|fixed (deposit|savings)|safe\s?lock|target savings|spend\s?(&|and)\s?save|piggy/i
const NOT_A_TRANSFER = /\b(pos|atm|airtime|data|web purchase|card purchase|cash wd)\b|owealth|auto\s?-?save|savings? (deposit|withdrawal)|safe\s?lock/i
/** A payment that could be an electronic transfer: says so, or at least is not a card, ATM or airtime line. */
function looksLikeTransfer(narration: string): boolean {
  if (INTERNAL.test(narration)) return false
  return /\b(transfer|trf|tfr|nip)\b/i.test(narration) || !NOT_A_TRANSFER.test(narration)
}

const ATM_WITHDRAWAL = /\b(atm|cash wd|cash withdrawal|wdl|withdrawal)\b/i

interface Indexed {
  txn: Txn
  index: number
  category: Category | null
}

function monthOf(date: string): string {
  return date.slice(0, 7)
}

function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

/** Same-date ordinary transactions near `at`, closest first; earlier rows win ties. */
function neighbours(rows: Indexed[], at: number, want: (r: Indexed) => boolean): Indexed[] {
  const date = rows[at].txn.date
  const out: Array<{ r: Indexed; distance: number }> = []
  for (let d = 1; d <= LINK_WINDOW; d++) {
    for (const i of [at - d, at + d]) {
      const r = rows[i]
      if (r && r.txn.date === date && r.category === null && want(r)) out.push({ r, distance: d })
    }
  }
  return out.map((o) => o.r)
}

export function audit(txns: Txn[], options: AuditOptions = { institution: 'bank' }): AuditResult {
  const rows: Indexed[] = txns.map((txn, index) => ({ txn, index, category: classify(txn) }))
  const findings: Finding[] = []
  const claimed: Record<string, Set<number>> = { transfer_fee: new Set(), atm_fee: new Set() }

  // Ordinary debits per month: the base for the account maintenance cap.
  const debitsByMonth = new Map<string, Kobo>()
  for (const r of rows) {
    if (r.category === null && r.txn.direction === 'debit') {
      const m = monthOf(r.txn.date)
      debitsByMonth.set(m, (debitsByMonth.get(m) ?? 0) + r.txn.amount)
    }
  }
  const maintenanceByMonth = new Map<string, Indexed[]>()
  const clock = (t: Txn) => (t.time ? Number(t.time.slice(0, 2)) * 3600 + Number(t.time.slice(3, 5)) * 60 + Number(t.time.slice(6, 8)) : null)
  const duties: Indexed[] = []

  for (const r of rows) {
    if (!r.category) continue
    const { txn, category } = r

    if (!isCovered(txn.date)) {
      findings.push({
        txn,
        category,
        verdict: 'unchecked',
        excess: 0,
        reason: 'Dated before 1 January 2026, which is outside the period MyChange checks.',
      })
      continue
    }

    switch (category) {
      case 'transfer_fee': {
        const candidates = neighbours(
          rows,
          r.index,
          (c) => c.txn.direction === 'debit' && looksLikeTransfer(c.txn.narration) && !claimed.transfer_fee.has(c.index),
        )
        if (candidates.length === 0) {
          const { cap, rule } = maxTransferFeeCap(txn.date, options.institution)
          const allowed = withVat(cap)
          if (txn.amount > allowed) {
            findings.push({
              txn,
              category,
              verdict: 'over',
              allowed,
              excess: txn.amount - allowed,
              rule,
              reason: `${formatNaira(txn.amount)} is more than the highest transfer fee any transfer can attract (${formatNaira(cap)} plus VAT).`,
            })
          } else {
            findings.push({
              txn,
              category,
              verdict: 'unchecked',
              excess: 0,
              rule,
              reason: 'No transfer on the same day could be matched to this fee, so the band could not be checked.',
            })
          }
          break
        }
        // Benefit of the doubt: prefer a nearby transfer that makes the fee legitimate.
        const fits = candidates.find(
          (c) => txn.amount <= withVat(transferFeeCap(c.txn.amount, txn.date, options.institution).cap),
        )
        const parent = fits ?? candidates[0]
        claimed.transfer_fee.add(parent.index)
        const { cap, rule } = transferFeeCap(parent.txn.amount, txn.date, options.institution)
        const allowed = withVat(cap)
        if (txn.amount <= allowed) {
          findings.push({
            txn,
            category,
            verdict: 'ok',
            allowed,
            excess: 0,
            rule,
            parent: parent.txn,
            reason: `Within the cap for a ${formatNaira(parent.txn.amount)} transfer.`,
          })
        } else if (cap === 0) {
          findings.push({
            txn,
            category,
            verdict: 'not_allowed',
            allowed: 0,
            excess: txn.amount,
            rule,
            parent: parent.txn,
            reason: `A ${formatNaira(parent.txn.amount)} transfer should carry no fee from 1 May 2026.`,
          })
        } else {
          findings.push({
            txn,
            category,
            verdict: 'over',
            allowed,
            excess: txn.amount - allowed,
            rule,
            parent: parent.txn,
            reason: `The cap for a ${formatNaira(parent.txn.amount)} transfer is ${formatNaira(cap)} plus VAT (${formatNaira(allowed)}).`,
          })
        }
        break
      }

      case 'stamp_duty':
        duties.push(r)
        break

      case 'vat': {
        // "VAT on Transfer Fee" one or two seconds after a transfer shows a fee was charged
        // on that transfer, even when the fee itself is folded into the transfer amount.
        const at = clock(txn)
        if (at !== null && /transfer|nip|trf/i.test(txn.narration)) {
          const parent = neighbours(rows, r.index, (c) => {
            const t = clock(c.txn)
            return c.txn.direction === 'debit' && looksLikeTransfer(c.txn.narration) && t !== null && Math.abs(t - at) <= 3
          })[0]
          if (parent) {
            // VAT is 7.5% of the fee; fees are priced in 10-kobo steps.
            const fee = Math.round(txn.amount / VAT_RATE / 10) * 10
            // The fee is taken as charged only when the statement shows it: the transfer
            // amount carries the fee's odd kobo (e.g. 2,609.30 = 2,600 + 9.30).
            const embedded = fee % 100 !== 0 && parent.txn.amount % 100 === fee % 100
            const sent = parent.txn.amount - (embedded ? fee : 0)
            const { cap, rule } = transferFeeCap(sent, txn.date, options.institution)
            if (cap === 0) {
              findings.push({
                txn,
                category: 'transfer_fee',
                verdict: 'not_allowed',
                allowed: 0,
                excess: txn.amount + (embedded ? fee : 0),
                rule,
                parent: parent.txn,
                reason: embedded
                  ? `Your ${formatNaira(sent)} transfer went out as ${formatNaira(parent.txn.amount, { decimals: true })}: a ${formatNaira(fee, { decimals: true })} fee plus this VAT. A transfer of ₦5,000 or less should carry no fee from 1 May 2026.`
                  : `VAT on a transfer fee for a ${formatNaira(sent)} transfer. A transfer of ₦5,000 or less should carry no fee from 1 May 2026, so there should be no fee to tax.`,
              })
              break
            }
            if (embedded && fee > cap) {
              findings.push({
                txn,
                category: 'transfer_fee',
                verdict: 'over',
                allowed: withVat(cap),
                excess: fee + txn.amount - withVat(cap),
                rule,
                parent: parent.txn,
                reason: `VAT on a transfer fee for a ${formatNaira(sent)} transfer implies a fee of about ${formatNaira(fee, { decimals: true })}; the cap is ${formatNaira(cap)} plus VAT.`,
              })
              break
            }
          }
        }
        findings.push({
          txn,
          category,
          verdict: 'tax',
          excess: 0,
          reason: 'Value added tax (7.5%) that banks collect on their fees.',
        })
        break
      }

      case 'sms_alert':
        findings.push({
          txn,
          category,
          verdict: 'ask',
          excess: 0,
          rule: SMS_RULE,
          reason: 'No fixed cap: the bank may only recover its cost. Worth asking what one SMS costs it.',
          tip: 'Email alerts are free. Ask your bank about switching (it may ask you to sign an indemnity to stop SMS).',
        })
        break

      case 'card_maintenance': {
        const { cap, rule } = cardMaintenanceCap(txn.date)
        const allowed = withVat(cap)
        if (cap === 0) {
          findings.push({
            txn,
            category,
            verdict: 'not_allowed',
            allowed: 0,
            excess: txn.amount,
            rule,
            reason: 'Naira card maintenance fees were removed from 1 May 2026.',
          })
        } else if (txn.amount > allowed) {
          findings.push({
            txn,
            category,
            verdict: 'over',
            allowed,
            excess: txn.amount - allowed,
            rule,
            reason: `Above the ${formatNaira(cap)} a quarter (plus VAT) that applied before 1 May 2026.`,
          })
        } else {
          findings.push({ txn, category, verdict: 'ok', allowed, excess: 0, rule, reason: 'Within the cap that applied before 1 May 2026.' })
        }
        break
      }

      case 'card_issuance': {
        const { cap, rule } = cardIssuanceCap(txn.date)
        const allowed = withVat(cap)
        if (txn.amount > allowed) {
          findings.push({
            txn,
            category,
            verdict: 'ask',
            allowed,
            excess: 0,
            rule,
            reason: `Above the ${formatNaira(cap)} for a regular card. Fine if it is a premium card you agreed a price for; otherwise query it.`,
          })
        } else {
          findings.push({ txn, category, verdict: 'ok', allowed, excess: 0, rule, reason: 'Within the cap for a regular card.' })
        }
        break
      }

      case 'atm_fee': {
        const parent = neighbours(
          rows,
          r.index,
          (c) => c.txn.direction === 'debit' && ATM_WITHDRAWAL.test(c.txn.narration) && !claimed.atm_fee.has(c.index),
        )[0]
        const tip = "Withdrawals at your own bank's ATM are free."
        if (!parent) {
          const { cap, rule } = atmFeeCap(naira(20000))
          findings.push({
            txn,
            category,
            verdict: txn.amount > withVat(cap) ? 'ask' : 'unchecked',
            excess: 0,
            rule,
            reason: 'No ATM withdrawal on the same day could be matched to this fee.',
            tip,
          })
          break
        }
        claimed.atm_fee.add(parent.index)
        const { cap, rule } = atmFeeCap(parent.txn.amount)
        const allowed = withVat(cap)
        if (txn.amount > allowed) {
          findings.push({
            txn,
            category,
            verdict: 'over',
            allowed,
            excess: txn.amount - allowed,
            rule,
            parent: parent.txn,
            reason: `Even with the highest off-site surcharge, a ${formatNaira(parent.txn.amount)} withdrawal caps at ${formatNaira(cap)} plus VAT.`,
            tip,
          })
        } else {
          findings.push({
            txn,
            category,
            verdict: 'ok',
            allowed,
            excess: 0,
            rule,
            parent: parent.txn,
            reason: `Within the cap for a ${formatNaira(parent.txn.amount)} withdrawal at another bank's ATM.`,
            tip,
          })
        }
        break
      }

      case 'account_maintenance': {
        const m = monthOf(txn.date)
        maintenanceByMonth.set(m, [...(maintenanceByMonth.get(m) ?? []), r])
        break
      }

      case 'bills_fee': {
        const allowed = withVat(BILLS_CAP.cap)
        if (isGuide2026(txn.date) && txn.amount > allowed) {
          findings.push({
            txn,
            category,
            verdict: 'over',
            allowed,
            excess: txn.amount - allowed,
            rule: BILLS_CAP.rule,
            reason: `Bills payment fees cap at ${formatNaira(BILLS_CAP.cap)} plus VAT per transaction.`,
          })
        } else {
          findings.push({
            txn,
            category,
            verdict: isGuide2026(txn.date) ? 'ok' : 'unchecked',
            allowed: isGuide2026(txn.date) ? allowed : undefined,
            excess: 0,
            rule: BILLS_CAP.rule,
            reason: isGuide2026(txn.date) ? 'Within the cap.' : 'Dated before the 2026 Guide took effect; not checked.',
          })
        }
        break
      }

      case 'token':
        findings.push({ txn, category, verdict: 'ask', excess: 0, rule: TOKEN_RULE, reason: 'Token charges have no single cap; compare with the rule.' })
        break

      case 'statement_fee':
        findings.push({
          txn,
          category,
          verdict: 'ask',
          excess: 0,
          rule: STATEMENT_RULE,
          reason: 'Statements for your own use are free. Check what this one was for.',
        })
        break

      case 'ussd':
        findings.push({
          txn,
          category,
          verdict: 'ask',
          excess: 0,
          rule: NOT_IN_GUIDE_RULE,
          reason: 'The 2026 Guide lists no USSD fee. Ask the bank what approval covers it.',
        })
        break

      case 'other_charge':
        findings.push({
          txn,
          category,
          verdict: 'ask',
          excess: 0,
          rule: NOT_IN_GUIDE_RULE,
          reason: 'MyChange could not tell what this charge is for. The bank has to describe every charge.',
        })
        break
    }
  }

  // Account maintenance is capped on the month's customer-induced debits, so it is checked per month.
  for (const [month, lines] of maintenanceByMonth) {
    // Fees are often posted at month end or early the next month, so take the larger of the
    // two months' debits and the higher of the two months' rates: the bank gets the benefit of the doubt.
    const prev = previousMonth(month)
    const base = Math.max(debitsByMonth.get(month) ?? 0, debitsByMonth.get(prev) ?? 0)
    const here = accountMaintenanceRate(lines[0].txn.date)
    const before = accountMaintenanceRate(`${prev}-01`)
    const { rate, rule } = before.rate > here.rate && isCovered(`${prev}-01`) ? before : here
    const allowed = withVat(Math.ceil(base * rate))
    const charged = lines.reduce((sum, l) => sum + l.txn.amount, 0)
    lines.forEach((l, i) => {
      const last = i === lines.length - 1
      if (charged > allowed && last) {
        findings.push({
          txn: l.txn,
          category: 'account_maintenance',
          verdict: 'over',
          allowed,
          excess: charged - allowed,
          rule,
          reason: `${formatNaira(charged)} was charged against at most ${formatNaira(base, { decimals: false })} of debits. At ₦${rate * 1000} per ₦1,000 the cap is ${formatNaira(allowed)} including VAT. Savings accounts should not pay this fee at all.`,
        })
      } else {
        findings.push({
          txn: l.txn,
          category: 'account_maintenance',
          verdict: charged > allowed ? 'unchecked' : 'ok',
          allowed,
          excess: 0,
          rule,
          reason:
            charged > allowed
              ? 'Counted in the monthly total flagged on the last maintenance line of this month.'
              : 'Within the monthly cap for a current account. Savings accounts should not pay this fee at all.',
        })
      }
    })
  }

  // Stamp duty. A duty line does not say which transfer it belongs to, so the check is by
  // day, not by position: a duty is accepted when the same day (or, failing that, the day
  // either side) has a payment of ₦10,000 or more that no other duty has already used.
  // It is flagged only when no such payment exists.
  const seconds = clock
  const shiftDate = (date: string, days: number) => {
    const d = new Date(`${date}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + days)
    return d.toISOString().slice(0, 10)
  }
  const qualifyingByDate = new Map<string, Indexed[]>()
  for (const r of rows) {
    if (r.category === null && r.txn.direction === 'debit' && r.txn.amount >= STAMP_DUTY_THRESHOLD && !INTERNAL.test(r.txn.narration)) {
      qualifyingByDate.set(r.txn.date, [...(qualifyingByDate.get(r.txn.date) ?? []), r])
    }
  }
  const used = new Set<number>()
  const closest = (duty: Indexed, pool: Indexed[]): Indexed | undefined => {
    const free = pool.filter((c) => !used.has(c.index))
    const at = seconds(duty.txn)
    return free.sort((a, b) => {
      const sa = seconds(a.txn)
      const sb = seconds(b.txn)
      if (at !== null && sa !== null && sb !== null && a.txn.date === duty.txn.date && b.txn.date === duty.txn.date) {
        return Math.abs(sa - at) - Math.abs(sb - at)
      }
      return Math.abs(a.index - duty.index) - Math.abs(b.index - duty.index)
    })[0]
  }
  const single: Indexed[] = []
  for (const r of duties) {
    const { txn } = r
    if (txn.amount > STAMP_DUTY) {
      if (txn.amount % STAMP_DUTY === 0) {
        findings.push({
          txn,
          category: 'stamp_duty',
          verdict: 'unchecked',
          excess: 0,
          rule: STAMP_DUTY_RULE,
          reason: `Looks like ${txn.amount / STAMP_DUTY} duties collected in one line. Count your transfers of ₦10,000 and above for the period to confirm.`,
        })
      } else {
        findings.push({
          txn,
          category: 'stamp_duty',
          verdict: 'over',
          allowed: STAMP_DUTY,
          excess: txn.amount - STAMP_DUTY,
          rule: STAMP_DUTY_RULE,
          reason: `Stamp duty is a flat ${formatNaira(STAMP_DUTY)} per qualifying transfer.`,
        })
      }
    } else single.push(r)
  }
  const accept = (r: Indexed, parent: Indexed, sameDay: boolean) => {
    used.add(parent.index)
    findings.push({
      txn: r.txn,
      category: 'stamp_duty',
      verdict: 'tax',
      allowed: STAMP_DUTY,
      excess: 0,
      rule: STAMP_DUTY_RULE,
      parent: parent.txn,
      reason: sameDay
        ? `Government stamp duty. Matched to your ${formatNaira(parent.txn.amount)} payment the same day.`
        : `Government stamp duty. Matched to your ${formatNaira(parent.txn.amount)} payment on ${parent.txn.date}.`,
    })
  }
  // Pass 0: a duty normally posts within seconds of its transfer. Where the statement gives
  // times, a duty first claims the qualifying payment made just before it.
  const TIGHT = 120
  const waiting: Indexed[] = []
  for (const r of single) {
    const at = seconds(r.txn)
    const before =
      at === null
        ? undefined
        : (qualifyingByDate.get(r.txn.date) ?? [])
            .filter((c) => {
              const t = seconds(c.txn)
              return !used.has(c.index) && t !== null && at - t >= 0 && at - t <= TIGHT
            })
            .sort((a, b) => (seconds(b.txn) as number) - (seconds(a.txn) as number))[0]
    if (before) accept(r, before, true)
    else waiting.push(r)
  }
  const pending: Indexed[] = []
  for (const r of waiting) {
    const parent = closest(r, qualifyingByDate.get(r.txn.date) ?? [])
    if (parent) accept(r, parent, true)
    else pending.push(r)
  }
  for (const r of pending) {
    const { txn } = r
    const nearby = [...(qualifyingByDate.get(shiftDate(txn.date, -1)) ?? []), ...(qualifyingByDate.get(shiftDate(txn.date, 1)) ?? [])]
    const parent = closest(r, nearby)
    if (parent) {
      accept(r, parent, false)
      continue
    }
    const near = neighbours(rows, r.index, (c) => !INTERNAL.test(c.txn.narration))
    const credit = near.find((c) => c.txn.direction === 'credit' && c.txn.amount >= STAMP_DUTY_THRESHOLD)
    const debit = near.find((c) => c.txn.direction === 'debit')
    if (credit && !debit) {
      findings.push({
        txn,
        category: 'stamp_duty',
        verdict: 'ask',
        excess: 0,
        rule: STAMP_DUTY_RULE,
        parent: credit.txn,
        reason: `Appears to be charged on ${formatNaira(credit.txn.amount)} you received. Since 1 January 2026 the sender pays, not the receiver.`,
      })
      continue
    }
    // Flag only on direct evidence: the duty sits right behind a transfer that is under
    // ₦10,000. Anything else may be a late collection for an older transfer, so it is a question.
    const at = seconds(txn)
    const trigger = rows
      .slice(Math.max(0, r.index - LINK_WINDOW), r.index + LINK_WINDOW + 1)
      .filter((c) => c.category === null && c.txn.date === txn.date && c.txn.direction === 'debit' && looksLikeTransfer(c.txn.narration))
      .filter((c) => {
        const t = seconds(c.txn)
        if (at !== null && t !== null) return at - t >= 0 && at - t <= TIGHT
        return c.index < r.index && r.index - c.index <= 3
      })
      .sort((a, b) => Math.abs(a.index - r.index) - Math.abs(b.index - r.index))[0]
    if (trigger && trigger.txn.amount < STAMP_DUTY_THRESHOLD) {
      findings.push({
        txn,
        category: 'stamp_duty',
        verdict: 'not_allowed',
        allowed: 0,
        excess: txn.amount,
        rule: STAMP_DUTY_RULE,
        parent: trigger.txn,
        reason: `Charged right after a ${formatNaira(trigger.txn.amount)} transfer, below the ₦10,000 threshold, with no payment of ₦10,000 or more that day or the day either side.`,
      })
    } else {
      findings.push({
        txn,
        category: 'stamp_duty',
        verdict: 'ask',
        excess: 0,
        rule: STAMP_DUTY_RULE,
        parent: debit?.txn,
        reason:
          debit && debit.txn.amount >= STAMP_DUTY_THRESHOLD
            ? 'More stamp duties around that day than payments of ₦10,000 or more. Ask which transfer this one is for.'
            : 'No payment of ₦10,000 or more within a day of this duty. It may be a late collection for an older transfer: ask which one.',
      })
    }
  }

  findings.sort((a, b) => a.txn.id - b.txn.id)

  const isTax = (f: Finding) => f.category === 'stamp_duty' || f.category === 'vat'
  const flagged = findings.filter((f) => f.verdict === 'over' || f.verdict === 'not_allowed')
  const ask = findings.filter((f) => f.verdict === 'ask')
  const dates = txns.map((t) => t.date).sort()
  return {
    findings,
    summary: {
      totalCharges: findings.filter((f) => !isTax(f)).reduce((s, f) => s + f.txn.amount, 0),
      totalTax: findings.filter(isTax).reduce((s, f) => s + f.txn.amount, 0),
      flagged: flagged.reduce((s, f) => s + f.excess, 0),
      flaggedCount: flagged.length,
      toAsk: ask.reduce((s, f) => s + f.txn.amount, 0),
      askCount: ask.length,
      avoidable: findings.filter((f) => f.tip && (f.verdict === 'ok' || f.verdict === 'ask')).reduce((s, f) => s + f.txn.amount, 0),
      from: dates[0],
      to: dates[dates.length - 1],
      txnCount: txns.length,
      chargeCount: findings.length,
    },
  }
}
