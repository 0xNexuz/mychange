import type { Cell, Line } from './lines'
import { linesToTxns } from './lines'
import type { ParseResult } from './csv'

/** The slice of the pdf.js document API this module uses. */
interface PdfDocument {
  numPages: number
  getPage(n: number): Promise<{
    getTextContent(): Promise<{ items: Array<{ str?: string; transform?: number[]; width?: number; height?: number }> }>
  }>
}

/** Group a PDF's text into lines of cells, top to bottom, left to right. */
export async function extractLines(doc: PdfDocument): Promise<Line[]> {
  const lines: Line[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    const rows: Array<{ y: number; items: Array<{ x: number; right: number; text: string; height: number }> }> = []
    for (const item of content.items) {
      const text = (item.str ?? '').trim()
      if (!text || !item.transform) continue
      const x = item.transform[4]
      const y = item.transform[5]
      const height = item.height || Math.abs(item.transform[3]) || 10
      const entry = { x, right: x + (item.width ?? 0), text, height }
      const row = rows.find((r) => Math.abs(r.y - y) <= 2.5)
      if (row) row.items.push(entry)
      else rows.push({ y, items: [entry] })
    }
    rows.sort((a, b) => b.y - a.y)
    for (const row of rows) {
      row.items.sort((a, b) => a.x - b.x)
      const cells: Cell[] = []
      for (const item of row.items) {
        const last = cells[cells.length - 1]
        const gap = last ? item.x - last.right : Infinity
        // Words of the same cell sit about a space apart; columns sit much further.
        if (last && gap <= Math.max(3, item.height * 0.45)) {
          last.text = `${last.text} ${item.text}`
          last.right = item.right
        } else {
          cells.push({ x: item.x, right: item.right, text: item.text })
        }
      }
      lines.push({ page: p, y: row.y, cells })
    }
  }
  return lines
}

export async function parsePdfDocument(doc: PdfDocument): Promise<ParseResult | null> {
  return linesToTxns(await extractLines(doc))
}

export class PdfPasswordError extends Error {
  wrong: boolean
  constructor(wrong: boolean) {
    super(wrong ? 'Wrong password' : 'Password needed')
    this.wrong = wrong
  }
}

/** Browser entry point: reads the file in this tab. Nothing is sent anywhere. */
export async function parsePdfFile(file: File, password?: string): Promise<ParseResult | null> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const data = new Uint8Array(await file.arrayBuffer())
  try {
    const doc = await pdfjs.getDocument({ data, password }).promise
    return await parsePdfDocument(doc as unknown as PdfDocument)
  } catch (err) {
    if (err && typeof err === 'object' && (err as { name?: string }).name === 'PasswordException') {
      throw new PdfPasswordError(Boolean(password))
    }
    throw err
  }
}
