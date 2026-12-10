import { describe, expect, it } from 'vitest'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { audit } from '../core/audit'
import { naira } from '../core/money'
import { SAMPLE_CSV, SAMPLE_ROWS } from '../sample'
import { parseAlerts } from './alerts'
import { parseCsv } from './csv'
import { parseText } from './index'
import { parsePdfDocument } from './pdf'
import { linesToTxns, type Line } from './lines'
import { buildSamplePdf } from '../../scripts/sample-pdf'

describe('CSV', () => {
  it('reads debit/credit columns', () => {
    const r = parseCsv(SAMPLE_CSV)!
    expect(r.txns.length).toBe(SAMPLE_ROWS.length)
    expect(r.skipped).toBe(0)
    expect(r.txns[0]).toMatchObject({ date: '2026-01-05', direction: 'credit', amount: naira(280000) })
    expect(r.txns[1]).toMatchObject({ date: '2026-01-06', direction: 'debit', amount: naira(120000), narration: 'NIP TRANSFER TO OKAFOR PROPERTIES' })
  })
  it('reads a single signed amount column, after preamble rows', () => {
    const r = parseCsv('Account Statement\nName;Tolu\n\nTrans Date;Description;Amount;Balance\n2026-06-02;TRF TO ADA;-20,000.00;5,000.00\n2026-06-03;SALARY;+90,000.00;95,000.00')!
    expect(r.txns.map((t) => [t.direction, t.amount])).toEqual([
      ['debit', naira(20000)],
      ['credit', naira(90000)],
    ])
    expect(r.txns[0].balance).toBe(naira(5000))
  })
  it('reads an amount column with a DR/CR type column', () => {
    const r = parseCsv('Date,Details,Amount,Type\n02/06/2026,NIP CHARGE,10.75,DR\n02/06/2026,REFUND,10.75,CR')!
    expect(r.txns.map((t) => t.direction)).toEqual(['debit', 'credit'])
  })
  it('returns null for text that is not a statement', () => {
    expect(parseCsv('hello\nworld')).toBeNull()
    expect(parseText('just some words')).toBeNull()
  })
})

describe('pasted alerts (experimental)', () => {
  it('reads Amt/Desc/Date alerts', () => {
    const r = parseAlerts(
      'Acct: ****1234 Amt: NGN20,000.00 DR Desc: NIP TRANSFER TO ADA Avail Bal: NGN12,000.00 Date: 02-Jun-2026\n\n' +
        'Acct: ****1234 Amt: NGN26.88 DR Desc: NIP CHARGE + VAT Avail Bal: NGN11,973.12 Date: 02-Jun-2026',
    )!
    expect(r.txns).toHaveLength(2)
    expect(r.txns[1]).toMatchObject({ narration: 'NIP CHARGE + VAT', amount: naira(26.88), direction: 'debit', date: '2026-06-02' })
    expect(audit(r.txns).summary.flaggedCount).toBe(1)
  })
})

describe('PDF (synthetic layout only)', () => {
  it('reads the generated sample statement the same as the CSV', async () => {
    const bytes = await buildSamplePdf()
    const doc = await getDocument({ data: bytes }).promise
    const pdf = (await parsePdfDocument(doc as never))!
    const csv = parseCsv(SAMPLE_CSV)!
    expect(pdf.skipped).toBe(0)
    expect(pdf.txns.map((t) => [t.date, t.narration, t.amount, t.direction])).toEqual(csv.txns.map((t) => [t.date, t.narration, t.amount, t.direction]))
    expect(audit(pdf.txns).summary).toMatchObject(audit(csv.txns).summary)
  })
})

describe('sample statement end to end', () => {
  it('flags exactly the planted problems', () => {
    const r = audit(parseCsv(SAMPLE_CSV)!.txns)
    const flagged = r.findings.filter((f) => f.verdict === 'over' || f.verdict === 'not_allowed')
    expect(flagged.map((f) => [f.txn.date, f.category, f.verdict, f.excess])).toEqual([
      ['2026-05-19', 'transfer_fee', 'not_allowed', naira(10)],
      ['2026-06-09', 'transfer_fee', 'over', naira(14.25)],
      ['2026-06-30', 'card_maintenance', 'not_allowed', naira(53.75)],
      ['2026-07-08', 'stamp_duty', 'not_allowed', naira(50)],
      ['2026-09-12', 'transfer_fee', 'over', naira(14.25)],
      ['2026-09-30', 'card_maintenance', 'not_allowed', naira(53.75)],
      ['2026-11-11', 'transfer_fee', 'not_allowed', naira(10)],
    ])
    expect(r.summary.flagged).toBe(naira(206))
  })
})

describe('wallet statement layout (time, value date, reference columns)', () => {
  const cells = (...texts: Array<[string, number]>) => texts.map(([text, right]) => ({ text, x: right - text.length * 5, right }))
  const line = (...texts: Array<[string, number]>): Line => ({ page: 1, cells: cells(...texts) })
  const lines: Line[] = [
    line(['Trans. Time', 90], ['Value Date', 160], ['Description', 260], ['Debit(₦)', 380], ['Credit(₦)', 440], ['Balance After(₦)', 510], ['Channel', 550], ['Transaction Reference', 640]),
    line(['06 Feb 2026 08:09:49', 90], ['06 Feb 2026', 160], ['Stamp Duty', 250], ['50.00', 380], ['--', 440], ['0.00', 510], ['Mobile', 550], ['2602065501019167655747', 640]),
    line(['92', 640]),
    line(['06 Feb 2026 08:09:49', 90], ['06 Feb 2026', 160], ['OWealth Withdrawal(Transaction Payment)', 300], ['--', 380], ['50.00', 440], ['50.00', 510], ['Mobile', 550], ['26020601020191683907418', 640]),
  ]
  it('keeps the time, drops the value date, dashes and reference from the description', () => {
    const r = linesToTxns(lines)!
    expect(r.txns).toHaveLength(2)
    expect(r.txns[0]).toMatchObject({ date: '2026-02-06', time: '08:09:49', narration: 'Stamp Duty Mobile', amount: naira(50), direction: 'debit' })
    expect(r.txns[1]).toMatchObject({ time: '08:09:49', narration: 'OWealth Withdrawal(Transaction Payment) Mobile', amount: naira(50), direction: 'credit' })
  })
  it('joins a description centred on its row: one line above the dated line, one below', () => {
    const at = (y: number, l: Line): Line => ({ ...l, y })
    const wrapped: Line[] = [
      at(700, lines[0]),
      at(680, lines[1]),
      at(672, line(['92', 640])),
      at(655, line(['Transfer to ADA NWOSU', 300])),
      at(650, line(['06 Feb 2026 08:09:48', 90], ['06 Feb 2026', 160], ['10,000.00', 380], ['--', 440], ['50.00', 510], ['Mobile', 550], ['260206010201916839', 640])),
      at(645, line(['Sample Bank | 0000000000', 300])),
      at(620, lines[3]),
    ]
    const r = linesToTxns(wrapped)!
    expect(r.txns.map((t) => t.narration)).toEqual([
      'Stamp Duty Mobile',
      'Transfer to ADA NWOSU Mobile Sample Bank | 0000000000',
      'OWealth Withdrawal(Transaction Payment) Mobile',
    ])
  })
})
