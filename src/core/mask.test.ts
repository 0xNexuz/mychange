import { describe, expect, it } from 'vitest'
import { maskNarration, statementLabel } from './mask'

describe('hide names', () => {
  it('keeps banking words and hides the rest', () => {
    expect(maskNarration('NIP TRANSFER TO ADA NWOSU')).toBe('NIP TRANSFER TO •••')
    expect(maskNarration('NIP TRANSFER FROM EMEKA OBI 0123456789 REF 99812')).toBe('NIP TRANSFER FROM ••• REF •••')
    expect(maskNarration('ATM CASH WDL 10441523 ALLEN AVENUE')).toBe('ATM CASH WDL •••')
    expect(maskNarration('SALARY JAN 2026 ACME FOODS LTD')).toBe('SALARY JAN •••')
  })
  it('leaves charge lines readable', () => {
    expect(maskNarration('NIP CHARGE + VAT')).toBe('NIP CHARGE + VAT')
    expect(maskNarration('CARD MAINTENANCE FEE Q2')).toBe('CARD MAINTENANCE FEE Q2')
    expect(maskNarration('SMS ALERT CHARGE MAY')).toBe('SMS ALERT CHARGE MAY')
  })
  it('never puts the raw file name on the ticket', () => {
    const label = statementLabel('ADA NWOSU 0123456789 statement.pdf', 'PDF statement')
    expect(label).toBe('Your statement · PDF statement')
    expect(label).not.toMatch(/ADA|0123456789/)
    expect(statementLabel('Sample statement', 'CSV export')).toMatch(/made-up/)
  })
})
