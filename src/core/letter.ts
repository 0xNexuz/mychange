import type { AuditResult, Finding } from './types'
import { CATEGORY_LABEL } from './classify'
import { formatDate, formatNaira } from './money'

export interface LetterDetails {
  name: string
  bank: string
  /** Last four digits only; the full number is never needed here */
  accountLast4: string
}

export const CBN_COMPLAINT_EMAIL = 'cpd@cbn.gov.ng'

function cite(f: Finding): string {
  if (!f.rule) return ''
  return f.rule.section ? `${f.rule.source}, section ${f.rule.section}` : f.rule.source
}

/** A plain complaint letter listing each flagged charge with the rule it appears to breach. */
export function buildLetter(result: AuditResult, details: LetterDetails, today: string): { subject: string; body: string } {
  const flagged = result.findings.filter((f) => f.verdict === 'over' || f.verdict === 'not_allowed')
  const ask = result.findings.filter((f) => f.verdict === 'ask')
  const name = details.name.trim() || '[Your full name]'
  const bank = details.bank.trim() || '[Bank name]'
  const account = details.accountLast4.trim() ? `ending ${details.accountLast4.trim()}` : '[account number]'
  const subject = `Request for refund of charges on account ${account}`

  const lines: string[] = []
  lines.push(formatDate(today), '')
  lines.push('The Customer Service Manager', bank, '')
  lines.push('Dear Sir/Madam,', '')
  lines.push(subject.toUpperCase(), '')
  lines.push(
    `I hold the account ${account} with ${bank}. I have reviewed my statement for ${result.summary.from ? formatDate(result.summary.from) : '[start]'} to ${result.summary.to ? formatDate(result.summary.to) : '[end]'} against the Central Bank of Nigeria's Guide to Charges by Banks and Other Financial Institutions and the Nigeria Tax Act 2025.`,
    '',
  )
  if (flagged.length > 0) {
    lines.push(
      `The ${flagged.length === 1 ? 'charge below appears' : `${flagged.length} charges below appear`} to be above what those rules allow, by a total of ${formatNaira(result.summary.flagged, { decimals: true })}:`,
      '',
    )
    flagged.forEach((f, i) => {
      lines.push(`${i + 1}. ${formatDate(f.txn.date)}: "${f.txn.narration}", ${formatNaira(f.txn.amount, { decimals: true })} (${CATEGORY_LABEL[f.category]})`)
      lines.push(`   ${f.reason}`)
      lines.push(`   Rule: ${cite(f)}. ${f.rule?.text ?? ''}`)
      lines.push(`   Amount in question: ${formatNaira(f.excess, { decimals: true })}`, '')
    })
    lines.push(
      `Please review these charges and refund ${formatNaira(result.summary.flagged, { decimals: true })} to my account, or explain in writing the basis for each charge.`,
      '',
    )
  }
  if (ask.length > 0) {
    lines.push(
      `${flagged.length > 0 ? 'In addition, please' : 'Please'} explain the basis for the following ${ask.length === 1 ? 'charge' : 'charges'}, which ${ask.length === 1 ? 'has' : 'have'} no fixed figure in the Guide:`,
      '',
    )
    ask.forEach((f, i) => {
      lines.push(`${i + 1}. ${formatDate(f.txn.date)}: "${f.txn.narration}", ${formatNaira(f.txn.amount, { decimals: true })}`)
    })
    lines.push('')
  }
  lines.push(
    'Kindly acknowledge this complaint and give me a complaint tracking number.',
    `If it is not resolved, I intend to refer it to the Consumer Protection Department of the Central Bank of Nigeria (${CBN_COMPLAINT_EMAIL}).`,
    '',
    'Yours faithfully,',
    name,
  )
  return { subject, body: lines.join('\n') }
}
