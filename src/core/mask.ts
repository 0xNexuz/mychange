/**
 * Hides personal details in a narration for screen sharing and demos. Words that are
 * ordinary banking vocabulary are kept; everything else (names, account numbers,
 * references, merchants) becomes "•••". Display only: the audit always runs on the
 * real text.
 */
const KEEP = new Set(
  `nip nibss neft transfer transfers trf tfr xfer to from frm pos purchase atm cash wdl wd withdrawal airtime data salary
payment pay paid web mobile ussd session bill bills reversal rev reversed refund charge charges chg fee fees vat on stamp duty
emtl sms alert alerts card maintenance maint account acct commission comm levy interest deposit credit debit loan
in of for via by and the electronic money service token statement interbank inter bank funds ft ref local intl
jan feb mar apr may jun jul aug sep sept oct nov dec january february march april june july august september october
november december q1 q2 q3 q4 plus incl inclusive tax fx usd ngn opening closing balance`.split(/\s+/),
)

export function maskNarration(text: string): string {
  const out: string[] = []
  for (const token of text.split(/\s+/).filter(Boolean)) {
    const word = token.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (word && KEEP.has(word)) out.push(token)
    else if (/^[+&/-]+$/.test(token)) out.push(token)
    else if (out[out.length - 1] !== '•••') out.push('•••')
  }
  return out.join(' ')
}

/**
 * What the result ticket shows in place of the file name. Statement file names often carry
 * the holder's name and account number, so the raw name is never put on screen.
 */
export function statementLabel(fileName: string, format: string): string {
  if (/^sample\b/i.test(fileName.trim())) return 'Sample statement (made-up data)'
  return `Your statement · ${format}`
}
