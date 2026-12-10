/**
 * The rule table. Every figure here is transcribed from a public source and carries
 * its section number. Nothing in this file is inferred.
 *
 * Sources
 *  G26  CBN, "The Guide to Charges by Banks and Other Financial Institutions in Nigeria"
 *       (signed April 2026). Circular FPR/DIR/PUB/CIR/001/015 of 21 April 2026.
 *       In force from 1 May 2026 (date as reported by CBN circular coverage; the Guide
 *       text itself only says it supersedes the 2020 Guide).
 *       https://www.cbn.gov.ng/Out/2026/CCD/Signed%20Guide%20to%20Charges%20April%202026.pdf
 *  G20  CBN, "Guide to Charges by Banks, Other Financial and Non-Bank Financial
 *       Institutions" (effective 1 January 2020), figures as listed in the CBN press
 *       release of December 2019.
 *  NTA  Nigeria Tax Act 2025, in force 1 January 2026: N50 stamp duty on electronic
 *       transfers of N10,000 and above, paid by the sender (as notified by banks).
 *
 * Assumption (documented, not from the Guide): banks add 7.5% VAT to their fees, either
 * as a separate "VAT" line or folded into the fee. A fee is treated as within the cap if
 * it is no more than cap x 1.075.
 */
import type { InstitutionType, Kobo, RuleRef } from './types'
import { naira } from './money'

export const GUIDE_2026_START = '2026-05-01'
export const COVERED_FROM = '2026-01-01'
export const VAT_RATE = 0.075

export const SOURCES = {
  G26: 'CBN Guide to Charges 2026',
  G20: 'CBN Guide to Charges 2020',
  NTA: 'Nigeria Tax Act 2025',
} as const

export const SOURCE_LINKS = [
  {
    label: 'CBN Guide to Charges by Banks and Other Financial Institutions (signed April 2026)',
    url: 'https://www.cbn.gov.ng/Out/2026/CCD/Signed%20Guide%20to%20Charges%20April%202026.pdf',
  },
  {
    label: 'CBN press release on the 2020 Guide to Charges (December 2019)',
    url: 'https://www.cbn.gov.ng/out/2019/CCD/CBN%20Press%20Release%20Bank%20Charges%20Consumer%20Protection.pdf',
  },
  {
    label: 'CBN: how to lodge a complaint against a financial institution',
    url: 'https://www.cbn.gov.ng/Devfin/ldgcomplaint.asp',
  },
]

export const isGuide2026 = (date: string) => date >= GUIDE_2026_START
export const isCovered = (date: string) => date >= COVERED_FROM

/** Cap plus VAT, rounded up to the kobo. */
export function withVat(cap: Kobo): Kobo {
  if (cap <= 0) return 0
  return Math.ceil(cap * (1 + VAT_RATE) - 1e-9)
}

export interface Cap {
  /** Fee cap before VAT */
  cap: Kobo
  rule: RuleRef
}

/** Inter-bank electronic transfer fee for a transfer of `amount` on `date`. */
export function transferFeeCap(amount: Kobo, date: string, institution: InstitutionType): Cap {
  let cap: Kobo
  let rule: RuleRef
  if (isGuide2026(date)) {
    cap = amount <= naira(5000) ? 0 : amount <= naira(50000) ? naira(10) : naira(50)
    rule = {
      source: SOURCES.G26,
      section: '7.2.2',
      text: 'Inter-bank transfers: no charge up to ₦5,000; ₦10 above ₦5,000 up to ₦50,000; ₦50 above ₦50,000. Transfers within the same bank are free (7.2.1).',
    }
  } else {
    cap = amount <= naira(5000) ? naira(10) : amount <= naira(50000) ? naira(25) : naira(50)
    rule = {
      source: SOURCES.G20,
      text: 'Electronic transfers: ₦10 up to ₦5,000; ₦25 from ₦5,001 to ₦50,000; ₦50 above ₦50,000.',
    }
  }
  if (institution === 'mfb') {
    // G26 7.2.2: microfinance banks may charge the settlement bank's charge plus 10% of it.
    cap = Math.ceil(cap * 1.1)
    rule = { ...rule, text: `${rule.text} Microfinance banks: the settlement bank's charge plus 10%.` }
  }
  return { cap, rule }
}

/** Highest transfer fee any band allows on `date` (used when no transfer can be matched). */
export function maxTransferFeeCap(date: string, institution: InstitutionType): Cap {
  return transferFeeCap(naira(1_000_000), date, institution)
}

export const STAMP_DUTY = naira(50)
export const STAMP_DUTY_THRESHOLD = naira(10000)
export const STAMP_DUTY_RULE: RuleRef = {
  source: SOURCES.NTA,
  text: 'From 1 January 2026, a ₦50 stamp duty applies to electronic transfers of ₦10,000 and above and is paid by the sender. Transfers below ₦10,000 are exempt, as are salary payments and transfers between your own accounts in the same bank.',
}

export function cardMaintenanceCap(date: string): Cap {
  if (isGuide2026(date)) {
    return {
      cap: 0,
      rule: {
        source: SOURCES.G26,
        section: '8.2.2',
        text: 'Naira debit and credit cards: no maintenance charge.',
      },
    }
  }
  return {
    cap: naira(50),
    rule: {
      source: SOURCES.G20,
      text: 'Card maintenance: ₦50 per quarter on savings accounts; none on current accounts.',
    },
  }
}

export function cardIssuanceCap(date: string): Cap {
  if (isGuide2026(date)) {
    return {
      cap: naira(1500),
      rule: {
        source: SOURCES.G26,
        section: '8.1.1',
        text: 'Regular debit or credit card issuance or replacement: ₦1,500. Premium cards are negotiable (8.1.2); virtual cards are free (8.1.3).',
      },
    }
  }
  return {
    cap: naira(1000),
    rule: { source: SOURCES.G20, text: 'Debit card issuance or replacement: ₦1,000.' },
  }
}

/**
 * Other-bank ATM withdrawal. ₦100 per ₦20,000 at an on-site ATM; an off-site ATM may add
 * a surcharge of up to ₦500 per ₦20,000. The statement cannot tell us which ATM it was,
 * so the cap used is the off-site maximum.
 */
export function atmFeeCap(withdrawal: Kobo): Cap {
  const blocks = Math.max(1, Math.ceil(withdrawal / naira(20000)))
  return {
    cap: blocks * naira(600),
    rule: {
      source: SOURCES.G26,
      section: '9.1.2',
      text: "Another bank's ATM: ₦100 per ₦20,000 withdrawn at an on-site ATM; off-site ATMs may add a surcharge of up to ₦500 per ₦20,000, disclosed at the machine. Your own bank's ATM is free (9.1.1).",
    },
  }
}

/** Current account maintenance fee rate, as a fraction of customer-induced debits. */
export function accountMaintenanceRate(date: string): { rate: number; rule: RuleRef } {
  if (isGuide2026(date)) {
    return {
      rate: 0.0005,
      rule: {
        source: SOURCES.G26,
        section: '3.1',
        text: 'Current account maintenance fee: at most ₦0.50 per ₦1,000 of customer-induced debits in 2026, falling to zero in 2027.',
      },
    }
  }
  return {
    rate: 0.001,
    rule: {
      source: SOURCES.G20,
      text: 'Current account maintenance fee: at most ₦1 per ₦1,000 of customer-induced debits.',
    },
  }
}

export const BILLS_CAP: Cap = {
  cap: naira(100),
  rule: {
    source: SOURCES.G26,
    section: '7.4',
    text: 'Bills payment through electronic channels: not more than ₦100 per transaction.',
  },
}

export const SMS_RULE: RuleRef = {
  source: SOURCES.G26,
  section: '10.14',
  text: 'SMS alerts on your own transactions are charged at cost recovery, with no fixed figure. Alerts on bank-induced transactions are free, and email alerts are free.',
}

export const TOKEN_RULE: RuleRef = {
  source: SOURCES.G26,
  section: '7.1',
  text: 'Hardware token: cost recovery. Software token: ₦500 a year. One-time passwords by email are free; by SMS, cost recovery.',
}

export const STATEMENT_RULE: RuleRef = {
  source: SOURCES.G26,
  section: '3.4',
  text: 'Monthly statements and electronic statements for your own use are free. Sending an electronic statement to a third party: ₦200. Extra printed statements: at most ₦20 per page.',
}

export const NOT_IN_GUIDE_RULE: RuleRef = {
  source: SOURCES.G26,
  section: 'Preface; Guidance Note 2.2',
  text: 'A charge not covered by the Guide needs prior written approval from the CBN, and every alert or receipt for a charge must describe the charge.',
}
