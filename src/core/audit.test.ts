import { describe, expect, it } from 'vitest'
import { audit } from './audit'
import { classify } from './classify'
import { naira, parseDate, parseMoney } from './money'
import { atmFeeCap, transferFeeCap, withVat } from './rules'
import type { Direction, Txn } from './types'

let nextId = 0
function t(date: string, narration: string, amount: number, direction: Direction = 'debit'): Txn {
  return { id: nextId++, date, narration, amount: naira(amount), direction }
}
const verdicts = (txns: Txn[], institution: 'bank' | 'mfb' = 'bank') =>
  audit(txns, { institution }).findings.map((f) => [f.category, f.verdict, f.excess])

describe('money and dates', () => {
  it('parses naira figures', () => {
    expect(parseMoney('1,234.56')).toBe(123456)
    expect(parseMoney('NGN 5,000.00')).toBe(500000)
    expect(parseMoney('₦53.75')).toBe(5375)
    expect(parseMoney('(10.75)')).toBe(-1075)
    expect(parseMoney('-50.00')).toBe(-5000)
    expect(parseMoney('12 May')).toBeNull()
    expect(parseMoney('')).toBeNull()
  })
  it('parses day-first dates', () => {
    expect(parseDate('03/05/2026')).toBe('2026-05-03')
    expect(parseDate('03-May-2026')).toBe('2026-05-03')
    expect(parseDate('3 MAY 26')).toBe('2026-05-03')
    expect(parseDate('2026-05-03')).toBe('2026-05-03')
    expect(parseDate('May 3, 2026')).toBe('2026-05-03')
    expect(parseDate('31/02/2026')).toBeNull()
    expect(parseDate('hello')).toBeNull()
  })
})

describe('classification', () => {
  const c = (narration: string, amount = 50, direction: Direction = 'debit') => classify(t('2026-06-01', narration, amount, direction))
  it('recognises charge lines', () => {
    expect(c('NIP CHARGE')).toBe('transfer_fee')
    expect(c('NIP CHARGE + VAT')).toBe('transfer_fee')
    expect(c('VAT ON NIP CHARGE')).toBe('vat')
    expect(c('Electronic Money Transfer Levy')).toBe('stamp_duty')
    expect(c('STAMP DUTY')).toBe('stamp_duty')
    expect(c('SMS ALERT CHARGE MAY')).toBe('sms_alert')
    expect(c('CARD MAINTENANCE FEE')).toBe('card_maintenance')
    expect(c('ATM WDL FEE')).toBe('atm_fee')
    expect(c('ACCOUNT MAINTENANCE FEE')).toBe('account_maintenance')
    expect(c('USSD SESSION CHARGE')).toBe('ussd')
    expect(c('COMMISSION')).toBe('other_charge')
  })
  it('leaves ordinary transactions alone', () => {
    expect(c('NIP TRANSFER TO ADA OBI', 20000)).toBeNull()
    expect(c('POS PURCHASE SHOPRITE', 8000)).toBeNull()
    expect(c('SCHOOL FEES PAYMENT', 150000)).toBeNull()
    expect(c('NIP CHARGE REVERSAL', 50, 'credit')).toBeNull()
  })
})

describe('rule table', () => {
  it('2026 transfer bands (section 7.2.2)', () => {
    expect(transferFeeCap(naira(5000), '2026-05-01', 'bank').cap).toBe(0)
    expect(transferFeeCap(naira(5000.01), '2026-05-01', 'bank').cap).toBe(naira(10))
    expect(transferFeeCap(naira(50000), '2026-05-01', 'bank').cap).toBe(naira(10))
    expect(transferFeeCap(naira(50000.01), '2026-05-01', 'bank').cap).toBe(naira(50))
  })
  it('2020 transfer bands apply before 1 May 2026', () => {
    expect(transferFeeCap(naira(5000), '2026-04-30', 'bank').cap).toBe(naira(10))
    expect(transferFeeCap(naira(20000), '2026-04-30', 'bank').cap).toBe(naira(25))
    expect(transferFeeCap(naira(80000), '2026-04-30', 'bank').cap).toBe(naira(50))
  })
  it('microfinance banks may add 10%', () => {
    expect(transferFeeCap(naira(20000), '2026-06-01', 'mfb').cap).toBe(naira(11))
    expect(transferFeeCap(naira(2000), '2026-06-01', 'mfb').cap).toBe(0)
  })
  it('VAT is added on top of the cap', () => {
    expect(withVat(naira(10))).toBe(naira(10.75))
    expect(withVat(naira(50))).toBe(naira(53.75))
    expect(withVat(0)).toBe(0)
  })
  it('ATM cap uses the off-site maximum per 20,000', () => {
    expect(atmFeeCap(naira(20000)).cap).toBe(naira(600))
    expect(atmFeeCap(naira(20001)).cap).toBe(naira(1200))
    expect(atmFeeCap(naira(5000)).cap).toBe(naira(600))
  })
})

describe('transfer fees', () => {
  it('passes a fee at the cap, with or without VAT folded in', () => {
    expect(verdicts([t('2026-06-02', 'NIP TRANSFER TO ADA', 20000), t('2026-06-02', 'NIP CHARGE', 10)])).toEqual([['transfer_fee', 'ok', 0]])
    expect(verdicts([t('2026-06-02', 'NIP TRANSFER TO ADA', 20000), t('2026-06-02', 'NIP CHARGE + VAT', 10.75)])).toEqual([
      ['transfer_fee', 'ok', 0],
    ])
  })
  it('flags the old ₦25 fee charged after 1 May 2026', () => {
    expect(verdicts([t('2026-06-02', 'NIP TRANSFER TO ADA', 20000), t('2026-06-02', 'NIP CHARGE', 26.88)])).toEqual([
      ['transfer_fee', 'over', naira(26.88) - naira(10.75)],
    ])
  })
  it('accepts the same ₦25 fee before 1 May 2026', () => {
    expect(verdicts([t('2026-03-02', 'NIP TRANSFER TO ADA', 20000), t('2026-03-02', 'NIP CHARGE', 26.88)])).toEqual([['transfer_fee', 'ok', 0]])
  })
  it('flags any fee on a transfer of ₦5,000 or less after 1 May 2026', () => {
    expect(verdicts([t('2026-07-10', 'TRF TO CHIDI', 3000), t('2026-07-10', 'TRANSFER FEE', 10.75)])).toEqual([
      ['transfer_fee', 'not_allowed', naira(10.75)],
    ])
  })
  it('gives the benefit of the doubt when two transfers sit next to one fee', () => {
    const r = verdicts([
      t('2026-07-10', 'TRF TO CHIDI', 3000),
      t('2026-07-10', 'TRF TO BOLA', 60000),
      t('2026-07-10', 'TRANSFER FEE', 53.75),
    ])
    expect(r).toEqual([['transfer_fee', 'ok', 0]])
  })
  it('does not match a fee to a card purchase or to another day', () => {
    expect(verdicts([t('2026-07-10', 'POS PURCHASE SHOPRITE', 3000), t('2026-07-10', 'TRANSFER FEE', 10.75)])).toEqual([
      ['transfer_fee', 'unchecked', 0],
    ])
    expect(verdicts([t('2026-07-09', 'TRF TO CHIDI', 3000), t('2026-07-10', 'TRANSFER FEE', 10.75)])).toEqual([['transfer_fee', 'unchecked', 0]])
  })
  it('flags an unmatched fee only when it beats the highest band', () => {
    expect(verdicts([t('2026-07-10', 'NIP CHARGE', 107.5)])).toEqual([['transfer_fee', 'over', naira(107.5) - naira(53.75)]])
  })
  it('one transfer cannot excuse two fees', () => {
    const r = verdicts([
      t('2026-07-10', 'TRF TO BOLA', 60000),
      t('2026-07-10', 'TRANSFER FEE', 53.75),
      t('2026-07-10', 'TRANSFER FEE', 53.75),
    ])
    expect(r).toEqual([
      ['transfer_fee', 'ok', 0],
      ['transfer_fee', 'unchecked', 0],
    ])
  })
  it('applies the microfinance allowance', () => {
    const txns = () => [t('2026-06-02', 'NIP TRANSFER TO ADA', 20000), t('2026-06-02', 'NIP CHARGE', 11.5)]
    expect(verdicts(txns(), 'bank')[0][1]).toBe('over')
    expect(verdicts(txns(), 'mfb')[0][1]).toBe('ok')
  })
})

describe('fee shown only by its VAT line', () => {
  const at = (txn: Txn, time: string): Txn => ({ ...txn, time })
  it('flags the implied fee on a transfer of ₦5,000 or less after 1 May 2026', () => {
    const r = audit([at(t('2026-06-01', 'Transfer to POS SHOP', 2609.3), '23:05:54'), at(t('2026-06-01', 'VAT on Transfer Fee', 0.7), '23:05:55')])
    expect(r.findings.map((f) => [f.category, f.verdict, f.excess])).toEqual([['transfer_fee', 'not_allowed', naira(10)]])
  })
  it('counts only the VAT when the fee itself is not visible in the transfer amount', () => {
    const r = audit([at(t('2026-06-02', 'Transfer to ADA', 5000), '16:37:30'), at(t('2026-06-02', 'VAT on Transfer Fee', 0.7), '16:37:31')])
    expect(r.findings.map((f) => [f.verdict, f.excess])).toEqual([['not_allowed', naira(0.7)]])
  })
  it('leaves it as tax before 1 May 2026, on larger transfers, and without a time match', () => {
    const before = audit([at(t('2026-04-28', 'Transfer to SHOP', 409.3), '20:16:28'), at(t('2026-04-28', 'VAT on Transfer Fee', 0.7), '20:16:29')])
    const larger = audit([at(t('2026-06-12', 'Transfer to ADA', 33000), '19:05:41'), at(t('2026-06-12', 'VAT on Transfer Fee', 0.7), '19:05:42')])
    const noTime = audit([t('2026-06-01', 'Transfer to SHOP', 2609.3), t('2026-06-01', 'VAT on Transfer Fee', 0.7)])
    const apart = audit([at(t('2026-06-01', 'Transfer to SHOP', 2609.3), '10:00:00'), at(t('2026-06-01', 'VAT on Transfer Fee', 0.7), '23:05:55')])
    for (const r of [before, larger, noTime, apart]) expect(r.findings.map((f) => f.verdict)).toEqual(['tax'])
  })
})

describe('stamp duty', () => {
  it('is a tax on a sender transfer of ₦10,000 or more', () => {
    expect(verdicts([t('2026-02-01', 'TRF TO BOLA', 10000), t('2026-02-01', 'STAMP DUTY', 50)])).toEqual([['stamp_duty', 'tax', 0]])
  })
  it('is flagged when the only payment near it is under ₦10,000', () => {
    expect(verdicts([t('2026-02-01', 'TRF TO BOLA', 9999), t('2026-02-01', 'STAMP DUTY', 50)])).toEqual([['stamp_duty', 'not_allowed', naira(50)]])
  })
  it('is queried when it sits on money received', () => {
    expect(verdicts([t('2026-02-01', 'TRF FROM EMEKA', 40000, 'credit'), t('2026-02-01', 'STAMP DUTY', 50)])).toEqual([['stamp_duty', 'ask', 0]])
  })
  it('checks by day, not by position: a qualifying payment anywhere that day accepts the duty', () => {
    const r = verdicts([
      t('2026-02-06', 'Transfer to ADA', 15000),
      t('2026-02-06', 'Airtime', 500),
      t('2026-02-06', 'Card payment', 2000),
      t('2026-02-06', 'POS', 900),
      t('2026-02-06', 'Data', 1000),
      t('2026-02-06', 'Betting', 300),
      t('2026-02-06', 'Transfer to SHOP', 5000),
      t('2026-02-06', 'Stamp Duty', 50),
    ])
    expect(r).toEqual([['stamp_duty', 'tax', 0]])
  })
  it('one qualifying payment accepts one duty only', () => {
    const r = verdicts([t('2026-02-06', 'Transfer to ADA', 15000), t('2026-02-06', 'Stamp Duty', 50), t('2026-02-06', 'Stamp Duty', 50)])
    expect(r).toEqual([
      ['stamp_duty', 'tax', 0],
      ['stamp_duty', 'ask', 0],
    ])
  })
  it('with times, the duty posted seconds after a transfer claims it; a stray early-morning duty is a question', () => {
    const at = (txn: Txn, time: string): Txn => ({ ...txn, time })
    const r = verdicts([
      at(t('2026-11-22', 'Airtime', 2400), '08:14:50'),
      at(t('2026-11-22', 'Stamp Duty', 50), '08:15:07'),
      at(t('2026-11-22', 'Transfer to POS SHOP', 15200), '08:34:12'),
      at(t('2026-11-22', 'Stamp Duty', 50), '08:34:38'),
      at(t('2026-11-25', 'Data', 600), '04:30:00'),
      at(t('2026-11-25', 'Stamp Duty', 50), '04:38:26'),
    ])
    expect(r).toEqual([
      ['stamp_duty', 'ask', 0],
      ['stamp_duty', 'tax', 0],
      ['stamp_duty', 'ask', 0],
    ])
  })
  it('with times, a duty seconds after a transfer under ₦10,000 is flagged', () => {
    const at = (txn: Txn, time: string): Txn => ({ ...txn, time })
    expect(verdicts([at(t('2026-11-22', 'Transfer to ADA', 8000), '08:34:12'), at(t('2026-11-22', 'Stamp Duty', 50), '08:34:38')])).toEqual([
      ['stamp_duty', 'not_allowed', naira(50)],
    ])
  })
  it('accepts a duty posted the day after its transfer, but same-day duties claim first', () => {
    expect(verdicts([t('2026-02-05', 'Transfer to ADA', 15000), t('2026-02-06', 'Stamp Duty', 50)])).toEqual([['stamp_duty', 'tax', 0]])
    const r = verdicts([
      t('2026-07-08', 'TRF TO BOLA', 8000),
      t('2026-07-08', 'STAMP DUTY', 50),
      t('2026-07-09', 'TRF TO LANDLORD', 120000),
      t('2026-07-09', 'STAMP DUTY', 50),
    ])
    expect(r).toEqual([
      ['stamp_duty', 'not_allowed', naira(50)],
      ['stamp_duty', 'tax', 0],
    ])
  })
  it('a sweep between your own pockets never justifies a duty', () => {
    const r = verdicts([t('2026-02-06', 'OWealth Deposit(AutoSave)', 20000), t('2026-02-06', 'Transfer to SHOP', 5000), t('2026-02-06', 'Stamp Duty', 50)])
    expect(r).toEqual([['stamp_duty', 'not_allowed', naira(50)]])
  })
  it('treats a multiple of ₦50 as batched and an odd figure as over', () => {
    expect(verdicts([t('2026-02-28', 'STAMP DUTY FEB', 350)])).toEqual([['stamp_duty', 'unchecked', 0]])
    expect(verdicts([t('2026-02-28', 'STAMP DUTY', 75)])).toEqual([['stamp_duty', 'over', naira(25)]])
  })
})

describe('cards, ATM, alerts, maintenance', () => {
  it('card maintenance is not allowed from 1 May 2026 and capped before', () => {
    expect(verdicts([t('2026-05-01', 'CARD MAINTENANCE FEE', 53.75)])).toEqual([['card_maintenance', 'not_allowed', naira(53.75)]])
    expect(verdicts([t('2026-04-30', 'CARD MAINTENANCE FEE', 53.75)])).toEqual([['card_maintenance', 'ok', 0]])
    expect(verdicts([t('2026-03-31', 'CARD MAINTENANCE FEE', 107.5)])).toEqual([['card_maintenance', 'over', naira(53.75)]])
  })
  it('ATM fee is checked against the matched withdrawal', () => {
    expect(verdicts([t('2026-06-05', 'ATM CASH WDL ZENITH IKEJA', 20000), t('2026-06-05', 'ATM WDL FEE', 107.5)])).toEqual([['atm_fee', 'ok', 0]])
    expect(verdicts([t('2026-06-05', 'ATM CASH WDL ZENITH IKEJA', 10000), t('2026-06-05', 'ATM WDL FEE', 1000)])).toEqual([
      ['atm_fee', 'over', naira(1000) - naira(645)],
    ])
  })
  it('SMS alerts are a question, never an accusation', () => {
    expect(verdicts([t('2026-06-30', 'SMS ALERT CHARGE JUN', 156)])).toEqual([['sms_alert', 'ask', 0]])
  })
  it('account maintenance is capped on the month’s debits', () => {
    const base = [t('2026-06-03', 'TRF TO BOLA', 400000), t('2026-06-20', 'POS PURCHASE', 100000)]
    // cap: 500,000 x 0.0005 = ₦250, plus VAT = ₦268.75
    expect(verdicts([...base, t('2026-06-30', 'ACCOUNT MAINTENANCE FEE', 268.75)])).toEqual([['account_maintenance', 'ok', 0]])
    expect(verdicts([...base, t('2026-06-30', 'ACCOUNT MAINTENANCE FEE', 537.5)])).toEqual([
      ['account_maintenance', 'over', naira(537.5) - naira(268.75)],
    ])
  })
  it('account maintenance posted in May for April gets the April rate', () => {
    const txns = [t('2026-04-10', 'TRF TO BOLA', 500000), t('2026-05-01', 'ACCOUNT MAINTENANCE FEE', 537.5)]
    expect(verdicts(txns)).toEqual([['account_maintenance', 'ok', 0]])
  })
})

describe('scope and summary', () => {
  it('does not judge charges before 2026', () => {
    expect(verdicts([t('2025-12-31', 'CARD MAINTENANCE FEE', 500)])).toEqual([['card_maintenance', 'unchecked', 0]])
  })
  it('never flags a clean statement', () => {
    const r = audit([
      t('2026-08-01', 'SALARY AUGUST', 350000, 'credit'),
      t('2026-08-02', 'TRF TO LANDLORD', 150000),
      t('2026-08-02', 'NIP CHARGE', 50),
      t('2026-08-02', 'VAT ON NIP CHARGE', 3.75),
      t('2026-08-02', 'STAMP DUTY', 50),
      t('2026-08-09', 'TRF TO MUM', 4000),
    ])
    expect(r.summary.flagged).toBe(0)
    expect(r.summary.flaggedCount).toBe(0)
    expect(r.summary.totalCharges).toBe(naira(50))
    expect(r.summary.totalTax).toBe(naira(53.75))
  })
  it('totals only the excess, not the whole charge', () => {
    const r = audit([
      t('2026-06-02', 'NIP TRANSFER TO ADA', 20000),
      t('2026-06-02', 'NIP CHARGE', 26.88),
      t('2026-06-15', 'CARD MAINTENANCE FEE', 53.75),
    ])
    expect(r.summary.flagged).toBe(naira(26.88) - naira(10.75) + naira(53.75))
    expect(r.summary.flaggedCount).toBe(2)
  })
})
