// Bank ko'chirmasini o'qish va avtomatlashtirish qoidalari bilan hujjatga aylantirish.
// Qo'llab-quvvatlanadigan formatlar:
//  1) 1C "1CClientBankExchange" matni (СекцияДокумент ... КонецДокумента)
//  2) CSV: sana;STIR;nomi;summa;maqsad  (summa manfiy = chiqim)

import { hasCounterparty } from './accounts'
import { parseMoney, type Counterparty, type Doc, type TaxKind, type Tiyin } from './engine'

export interface BankRow {
  date: string // YYYY-MM-DD
  number: string
  amount: Tiyin // har doim musbat
  direction: 'in' | 'out'
  inn: string
  name: string
  purpose: string
}

export interface Rule {
  id: string
  keyword: string
  account: string
  direction: 'in' | 'out' | 'any'
  taxKind?: TaxKind
  enabled: boolean
}

function toIso(d: string): string {
  const m = d.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/)
  if (m) return `${m[3]}-${m[2]}-${m[1]}`
  return /^\d{4}-\d{2}-\d{2}$/.test(d.trim()) ? d.trim() : ''
}

export function parseBankFile(text: string, companyInn: string): { rows: BankRow[]; errors: string[] } {
  if (text.includes('1CClientBankExchange') || text.includes('СекцияДокумент')) {
    return parse1C(text, companyInn)
  }
  const errors: string[] = []
  const rows: BankRow[] = []
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((line, i) => {
      const cells = line.split(/[;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''))
      if (i === 0 && !toIso(cells[0] ?? '')) return // sarlavha qatori
      if (cells.length < 4) {
        errors.push(`${i + 1}-qator: kamida 4 ustun kerak (sana;STIR;nomi;summa;maqsad)`)
        return
      }
      const [date, inn, name, sum, purpose = ''] = cells
      const iso = toIso(date)
      const amount = parseMoney(sum)
      if (!iso || amount === 0) {
        errors.push(`${i + 1}-qator: sana yoki summa noto'g'ri`)
        return
      }
      rows.push({ date: iso, number: String(i), amount: Math.abs(amount), direction: amount > 0 ? 'in' : 'out', inn, name, purpose })
    })
  return { rows, errors }
}

function parse1C(text: string, companyInn: string): { rows: BankRow[]; errors: string[] } {
  const rows: BankRow[] = []
  const errors: string[] = []
  const blocks = text.split(/СекцияДокумент=/).slice(1)
  blocks.forEach((block, i) => {
    const body = block.split('КонецДокумента')[0]
    const f = new Map<string, string>()
    for (const line of body.split(/\r?\n/)) {
      const k = line.indexOf('=')
      if (k > 0) f.set(line.slice(0, k).trim(), line.slice(k + 1).trim())
    }
    const date = toIso(f.get('Дата') ?? '')
    const amount = parseMoney(f.get('Сумма') ?? '')
    const payerInn = f.get('ПлательщикИНН') ?? ''
    const payeeInn = f.get('ПолучательИНН') ?? ''
    if (!date || !amount) {
      errors.push(`${i + 1}-hujjat: sana yoki summa topilmadi`)
      return
    }
    const incoming = payeeInn === companyInn && payerInn !== companyInn
    rows.push({
      date,
      number: f.get('Номер') ?? String(i + 1),
      amount: Math.abs(amount),
      direction: incoming ? 'in' : 'out',
      inn: incoming ? payerInn : payeeInn,
      name: (incoming ? f.get('Плательщик1') ?? f.get('Плательщик') : f.get('Получатель1') ?? f.get('Получатель')) ?? '',
      purpose: f.get('НазначениеПлатежа') ?? '',
    })
  })
  if (blocks.length === 0) errors.push("Faylda bitta ham to'lov topilmadi")
  return { rows, errors }
}

export interface Proposal {
  row: BankRow
  account: string
  taxKind?: TaxKind
  counterparty?: Counterparty
  newCounterparty: boolean
  rule?: Rule
  duplicate: boolean
}

/**
 * Standart qoidalar: foydalanuvchi qoidalari mos kelmasa ishlatiladi.
 * Tartib muhim: "тариф ... в том числе НДС" bank komissiyasi, QQS to'lovi emas.
 */
export const BUILTIN_RULES: Rule[] = [
  { id: 'b-fee-ru', keyword: 'тариф', account: '9420', direction: 'out', enabled: true },
  { id: 'b-fee-ru2', keyword: 'комисси', account: '9420', direction: 'out', enabled: true },
  { id: 'b-fee-uz', keyword: 'komissiya', account: '9420', direction: 'out', enabled: true },
  { id: 'b-cash-uz', keyword: 'накд пул', account: '5010', direction: 'out', enabled: true },
  { id: 'b-cash-ru', keyword: 'наличн', account: '5010', direction: 'out', enabled: true },
  { id: 'b-cash-lat', keyword: 'naqd pul', account: '5010', direction: 'out', enabled: true },
  { id: 'b-cap-uz', keyword: 'устав капитал', account: '8330', direction: 'in', enabled: true },
  { id: 'b-cap-ru', keyword: 'уставн', account: '8330', direction: 'in', enabled: true },
  { id: 'b-cap-lat', keyword: 'ustav kapital', account: '8330', direction: 'in', enabled: true },
  { id: 'b-loan-ru', keyword: 'кредит', account: '6810', direction: 'in', enabled: true },
  { id: 'b-loan-lat', keyword: 'kredit', account: '6810', direction: 'in', enabled: true },
  { id: 'b-salary-ru', keyword: 'заработн', account: '6710', direction: 'out', enabled: true },
  { id: 'b-salary-uz', keyword: 'иш ҳақи', account: '6710', direction: 'out', enabled: true },
  { id: 'b-vat-ru', keyword: 'ндс', account: '6410', direction: 'out', taxKind: 'QQS', enabled: true },
]

/** Har bir qator uchun qaysi hisobvaraq va kontragent ishlatilishini aniqlaydi. */
export function propose(rows: BankRow[], rules: Rule[], counterparties: Counterparty[], existing: Doc[], newId: () => string): Proposal[] {
  const byInn = new Map(counterparties.map((c) => [c.inn, c]))
  const created = new Map<string, Counterparty>()
  return rows.map((row) => {
    const text = `${row.purpose} ${row.name}`.toLowerCase()
    const matches = (r: Rule) =>
      r.enabled && (r.direction === 'any' || r.direction === row.direction) && !!r.keyword.trim() && text.includes(r.keyword.trim().toLowerCase())
    const rule = rules.find(matches) ?? BUILTIN_RULES.find(matches)
    const account = rule?.account ?? (row.direction === 'in' ? '4010' : '6010')
    let counterparty: Counterparty | undefined
    let isNew = false
    if (hasCounterparty(account) && row.inn) {
      counterparty = byInn.get(row.inn) ?? created.get(row.inn)
      if (!counterparty) {
        counterparty = { id: newId(), name: row.name || `STIR ${row.inn}`, inn: row.inn }
        created.set(row.inn, counterparty)
        isNew = true
      }
    }
    const duplicate = existing.some(
      (d) =>
        d.source === 'bank-import' &&
        d.date === row.date &&
        d.amount === row.amount &&
        d.type === (row.direction === 'in' ? 'bankIn' : 'bankOut') &&
        (d.comment ?? '') === row.purpose,
    )
    return { row, account, taxKind: rule?.taxKind, counterparty, newCounterparty: isNew, rule, duplicate }
  })
}
