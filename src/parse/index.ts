import { parseAlerts } from './alerts'
import { parseCsv, type ParseResult } from './csv'

export type { ParseResult } from './csv'
import { parsePdfFile } from './pdf'

export { PdfPasswordError } from './pdf'

/** Pasted text: a CSV export or a run of alerts. */
export function parseText(text: string): ParseResult | null {
  return parseCsv(text) ?? parseAlerts(text)
}

export async function parseFile(file: File, password?: string): Promise<ParseResult | null> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    return parsePdfFile(file, password)
  }
  return parseText(await file.text())
}
