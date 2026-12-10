import type { Category, Txn } from './types'
import { naira } from './money'

const FEEISH = /\b(charges?|chrg|chg|fee|comm|commission|levy|surcharge)\b/i

/**
 * Decide whether a debit line is a bank charge or tax, from its narration alone.
 * Order matters: the first match wins. Returns null for ordinary transactions.
 */
export function classify(txn: Txn): Category | null {
  if (txn.direction !== 'debit') return null
  const n = txn.narration.replace(/[_/|-]+/g, ' ').replace(/\s+/g, ' ').trim()

  if (/stamp\s*dut|\bemtl\b|electronic money transfer levy|\be\s?levy\b/i.test(n)) return 'stamp_duty'
  // "VAT ON NIP CHARGE" is the tax line; "NIP CHARGE + VAT" is a fee with VAT folded in.
  if (/\bvat\b|value added tax/i.test(n) && !/(\+|\bplus|\bincl\w*|\band|&)\s*vat\b/i.test(n)) return 'vat'
  if (/\bsms\b.*\b(alert|charges?|chg|fee|notif)|\balerts?\b.*\b(charges?|chg|fee)\b/i.test(n)) return 'sms_alert'
  if (/card\s*maint|\bcard\b.*\bmtce\b/i.test(n)) return 'card_maintenance'
  if (/\bcard\b.*\b(issu|replace|renew|request|reissu)/i.test(n) && (FEEISH.test(n) || txn.amount <= naira(5000)))
    return 'card_issuance'
  if (/\batm\b.*\b(fee|charges?|chg|comm|surcharge)\b|remote on us|not on us/i.test(n)) return 'atm_fee'
  if (/\bacc(oun)?t\.?\s*maint|\bcamf\b|\bc\.?o\.?t\b|maint(enance)?\.?\s*(fee|charge)|\bmtce\s*(fee|charge)/i.test(n))
    return 'account_maintenance'
  if (/\bussd\b/i.test(n) && (FEEISH.test(n) || /session/i.test(n))) return 'ussd'
  if (/\btoken\b/i.test(n) && FEEISH.test(n)) return 'token'
  if (/\bstatement\b/i.test(n) && FEEISH.test(n)) return 'statement_fee'
  if (/\bbills?\b.*\b(fee|charges?|chg)\b|convenience fee/i.test(n)) return 'bills_fee'
  if (
    /\b(nip|nibss|neft|transfer|trf|tfr|xfer|e\s?channel|ebanking|e\s?banking|inter\s?bank|interbank|mobile|web)\b/i.test(n) &&
    FEEISH.test(n)
  )
    return 'transfer_fee'
  // A short narration that is only a fee word, e.g. "COMMISSION" or "CHARGES", sitting next to a transfer.
  if (FEEISH.test(n) && txn.amount <= naira(10000)) return 'other_charge'
  return null
}

export const CATEGORY_LABEL: Record<Category, string> = {
  transfer_fee: 'Transfer fee',
  stamp_duty: 'Stamp duty',
  vat: 'VAT',
  sms_alert: 'SMS alert fee',
  card_maintenance: 'Card maintenance',
  card_issuance: 'Card issuance',
  atm_fee: 'ATM fee',
  account_maintenance: 'Account maintenance',
  token: 'Token fee',
  statement_fee: 'Statement fee',
  bills_fee: 'Bills payment fee',
  ussd: 'USSD charge',
  other_charge: 'Other charge',
}
