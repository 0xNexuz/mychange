/**
 * Builds a PDF of the made-up sample statement (public/sample-statement.pdf).
 * Run: npx tsx scripts/sample-pdf.ts
 */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { writeFileSync } from 'node:fs'
import { SAMPLE_ROWS } from '../src/sample'

const fmt = (n: number) => n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export async function buildSamplePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const X = { date: 40, narration: 110, debit: 400, credit: 480, balance: 560 }
  const right = (page: ReturnType<typeof doc.addPage>, text: string, x: number, y: number, f = font) =>
    page.drawText(text, { x: x - f.widthOfTextAtSize(text, 9), y, size: 9, font: f })

  let balance = 41250.4
  let page = doc.addPage([595, 842])
  let y = 0
  const head = (first: boolean) => {
    y = 800
    if (first) {
      page.drawText('SAMPLE BANK PLC', { x: 40, y, size: 14, font: bold })
      page.drawText('MADE-UP STATEMENT FOR DEMONSTRATION. NOT A REAL ACCOUNT.', { x: 40, y: y - 16, size: 8, font, color: rgb(0.6, 0.1, 0.1) })
      page.drawText('Account name: TOLU SAMPLE     Account no: 0000000000     Type: SAVINGS', { x: 40, y: y - 32, size: 9, font })
      page.drawText('Period: 01 Jan 2026 to 30 Nov 2026', { x: 40, y: y - 46, size: 9, font })
      y -= 74
    }
    page.drawText('Date', { x: X.date, y, size: 9, font: bold })
    page.drawText('Narration', { x: X.narration, y, size: 9, font: bold })
    right(page, 'Debit', X.debit, y, bold)
    right(page, 'Credit', X.credit, y, bold)
    right(page, 'Balance', X.balance, y, bold)
    y -= 16
  }
  head(true)
  for (const [date, narration, debit, credit] of SAMPLE_ROWS) {
    if (y < 50) {
      page = doc.addPage([595, 842])
      head(false)
    }
    balance += (credit ?? 0) - (debit ?? 0)
    page.drawText(date, { x: X.date, y, size: 9, font })
    page.drawText(narration, { x: X.narration, y, size: 9, font })
    if (debit !== null) right(page, fmt(debit), X.debit, y)
    if (credit !== null) right(page, fmt(credit), X.credit, y)
    right(page, fmt(balance), X.balance, y)
    y -= 14
  }
  return doc.save()
}

if (process.argv[1]?.endsWith('sample-pdf.ts')) {
  buildSamplePdf().then((bytes) => {
    writeFileSync('public/sample-statement.pdf', bytes)
    console.log('wrote public/sample-statement.pdf', bytes.length, 'bytes')
  })
}
