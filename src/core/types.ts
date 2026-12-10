/** All money is held as integer kobo to avoid floating point drift. */
export type Kobo = number

export type Direction = 'debit' | 'credit'

export interface Txn {
  id: number
  /** ISO date, yyyy-mm-dd */
  date: string
  /** Time of day, HH:MM:SS, when the statement gives one */
  time?: string
  narration: string
  amount: Kobo
  direction: Direction
  balance?: Kobo
}

export type Category =
  | 'transfer_fee'
  | 'stamp_duty'
  | 'vat'
  | 'sms_alert'
  | 'card_maintenance'
  | 'card_issuance'
  | 'atm_fee'
  | 'account_maintenance'
  | 'token'
  | 'statement_fee'
  | 'bills_fee'
  | 'ussd'
  | 'other_charge'

/**
 * over        – above a numeric cap in the rule in force on that date
 * not_allowed – the rule in force says "no charge" for this item
 * ask         – no fixed cap (cost recovery / negotiable / not in the Guide); worth querying
 * ok          – within the cap
 * tax         – government tax collected by the bank, within the rule
 * unchecked   – could not be checked (outside covered period, or no matching transaction)
 */
export type Verdict = 'over' | 'not_allowed' | 'ask' | 'ok' | 'tax' | 'unchecked'

export interface RuleRef {
  /** Short source label, e.g. "CBN Guide to Charges 2026" */
  source: string
  /** Section number inside the source, when there is one */
  section?: string
  /** Plain-language statement of the rule */
  text: string
}

export interface Finding {
  txn: Txn
  category: Category
  verdict: Verdict
  /** Highest amount the rule allows for this line (VAT-inclusive), when a cap exists */
  allowed?: Kobo
  /** Amount above the allowed figure; 0 unless verdict is over / not_allowed */
  excess: Kobo
  rule?: RuleRef
  /** One sentence explaining the verdict for this specific line */
  reason: string
  /** The transaction this charge was matched to, if any */
  parent?: Txn
  /** A way to avoid this kind of charge in future, when one exists */
  tip?: string
}

export type InstitutionType = 'bank' | 'mfb'

export interface AuditOptions {
  institution: InstitutionType
}

export interface AuditSummary {
  /** Bank charges paid (excludes government taxes) */
  totalCharges: Kobo
  /** Stamp duty + VAT */
  totalTax: Kobo
  /** Sum of excess on over / not_allowed lines */
  flagged: Kobo
  flaggedCount: number
  /** Sum of lines with verdict ask */
  toAsk: Kobo
  askCount: number
  /** Charges that a different habit would avoid (carry a tip) */
  avoidable: Kobo
  from?: string
  to?: string
  txnCount: number
  chargeCount: number
}

export interface AuditResult {
  findings: Finding[]
  summary: AuditSummary
}
