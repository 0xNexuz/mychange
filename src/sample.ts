/**
 * A made-up statement for trying MyChange without your own. Every name, amount and
 * charge here is invented; it is not any bank's data.
 */
export type SampleRow = [date: string, narration: string, debit: number | null, credit: number | null]

function transfer(date: string, to: string, amount: number, fee: number, duty: boolean): SampleRow[] {
  const rows: SampleRow[] = [[date, `NIP TRANSFER TO ${to}`, amount, null]]
  if (fee > 0) {
    rows.push([date, 'NIP CHARGE', fee, null])
    rows.push([date, 'VAT ON NIP CHARGE', Math.round(fee * 7.5) / 100, null])
  }
  if (duty) rows.push([date, 'STAMP DUTY', 50, null])
  return rows
}

export const SAMPLE_ROWS: SampleRow[] = [
  ['05/01/2026', 'SALARY JAN 2026 ACME FOODS LTD', null, 280000],
  ...transfer('06/01/2026', 'OKAFOR PROPERTIES', 120000, 50, true),
  ...transfer('14/01/2026', 'NKECHI EZE', 4500, 10, false),
  ['22/01/2026', 'POS PURCHASE JENDOL SUPERSTORE', 18450, null],
  ['31/01/2026', 'SMS ALERT CHARGE JAN', 64, null],
  ['05/02/2026', 'SALARY FEB 2026 ACME FOODS LTD', null, 280000],
  ['10/02/2026', 'NIP TRANSFER FROM EMEKA OBI', null, 40000],
  ['10/02/2026', 'STAMP DUTY', 50, null],
  ...transfer('18/02/2026', 'ADA NWOSU', 20000, 25, true),
  ['28/02/2026', 'SMS ALERT CHARGE FEB', 48, null],
  ['05/03/2026', 'SALARY MAR 2026 ACME FOODS LTD', null, 280000],
  ['12/03/2026', 'ATM CASH WDL 10441523 ALLEN AVENUE', 20000, null],
  ['12/03/2026', 'ATM WDL FEE', 107.5, null],
  ['31/03/2026', 'CARD MAINTENANCE FEE Q1', 53.75, null],
  ['31/03/2026', 'SMS ALERT CHARGE MAR', 56, null],
  ['05/04/2026', 'SALARY APR 2026 ACME FOODS LTD', null, 280000],
  ...transfer('07/04/2026', 'OKAFOR PROPERTIES', 120000, 50, true),
  ['30/04/2026', 'SMS ALERT CHARGE APR', 52, null],
  ['05/05/2026', 'SALARY MAY 2026 ACME FOODS LTD', null, 280000],
  ...transfer('06/05/2026', 'IKEDC PREPAID VENDOR', 35000, 10, true),
  ...transfer('19/05/2026', 'CHIDI OKEKE', 3000, 10, false),
  ['31/05/2026', 'SMS ALERT CHARGE MAY', 60, null],
  ['05/06/2026', 'SALARY JUN 2026 ACME FOODS LTD', null, 280000],
  ...transfer('09/06/2026', 'ADA NWOSU', 20000, 25, true),
  ['17/06/2026', 'AIRTIME PURCHASE MTN 0803XXXX219', 2000, null],
  ['30/06/2026', 'CARD MAINTENANCE FEE Q2', 53.75, null],
  ['30/06/2026', 'SMS ALERT CHARGE JUN', 44, null],
  ['05/07/2026', 'SALARY JUL 2026 ACME FOODS LTD', null, 280000],
  ...transfer('08/07/2026', 'BOLA ADEYEMI', 8000, 10, true),
  ...transfer('09/07/2026', 'OKAFOR PROPERTIES', 120000, 50, true),
  ['31/07/2026', 'SMS ALERT CHARGE JUL', 68, null],
  ['05/08/2026', 'SALARY AUG 2026 ACME FOODS LTD', null, 280000],
  ['15/08/2026', 'ATM CASH WDL 20993311 UNIBEN GATE', 10000, null],
  ['15/08/2026', 'ATM WDL FEE', 107.5, null],
  ['31/08/2026', 'SMS ALERT CHARGE AUG', 40, null],
  ['05/09/2026', 'SALARY SEP 2026 ACME FOODS LTD', null, 280000],
  ...transfer('12/09/2026', 'ADA NWOSU', 20000, 25, true),
  ['30/09/2026', 'CARD MAINTENANCE FEE Q3', 53.75, null],
  ['30/09/2026', 'SMS ALERT CHARGE SEP', 52, null],
  ['05/10/2026', 'SALARY OCT 2026 ACME FOODS LTD', null, 280000],
  ['07/10/2026', 'POS PURCHASE MARKET SQUARE', 26300, null],
  ...transfer('09/10/2026', 'OKAFOR PROPERTIES', 120000, 50, true),
  ['20/10/2026', 'SERVICE CHARGE', 200, null],
  ['31/10/2026', 'SMS ALERT CHARGE OCT', 56, null],
  ['05/11/2026', 'SALARY NOV 2026 ACME FOODS LTD', null, 280000],
  ...transfer('11/11/2026', 'CHIDI OKEKE', 2500, 10, false),
  ...transfer('21/11/2026', 'NKECHI EZE', 45000, 10, true),
  ['30/11/2026', 'SMS ALERT CHARGE NOV', 48, null],
]

const money = (n: number | null) => (n === null ? '' : `"${n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}"`)

export const SAMPLE_CSV = ['Date,Narration,Debit,Credit', ...SAMPLE_ROWS.map(([d, n, dr, cr]) => `${d},${n},${money(dr)},${money(cr)}`)].join('\n')

export const SAMPLE_NAME = 'Sample statement (made-up data)'
