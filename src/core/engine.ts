// Provodka mexanizmi: hujjatlardan provodkalar va registrlarni hisoblaydi.
// Hamma summa tiyinda (butun son). Provodkalar saqlanmaydi: o'tkazilgan
// hujjatlardan har safar sana tartibida qayta hisoblanadi, shuning uchun
// hujjat o'zgarsa yoki o'chirilsa natija doim to'g'ri bo'ladi.

import { ACCOUNTS, depreciationAccount, hasCounterparty, isPostable, STOCK_ACCOUNT } from './accounts'

const DEFAULT_ASSET_ACCOUNT = '0190' // Boshqa asosiy vositalar

export type Tiyin = number

export type DocType =
  | 'sale'
  | 'purchase'
  | 'bankIn'
  | 'bankOut'
  | 'cashIn'
  | 'cashOut'
  | 'writeOff'
  | 'stockIn'
  | 'assetIn'
  | 'payroll'
  | 'monthClose'
  | 'manual'
export type DocStatus = 'draft' | 'posted'
export type TaxKind = 'QQS' | 'JShDS' | 'Ijtimoiy' | 'Foyda'

export interface Item {
  id: string
  name: string
  kind: 'goods' | 'service'
  unit: string
  price: Tiyin
  vatRate: number
}

export interface Counterparty {
  id: string
  name: string
  inn: string
  phone?: string
}

export interface Employee {
  id: string
  name: string
  position: string
  salary: Tiyin
  active: boolean
}

export interface BankAccount {
  id: string
  name: string
  number: string
}

export interface DocLine {
  itemId: string
  qty: number
  price: Tiyin
  vatRate: number
}

export interface ManualLine {
  debit: string
  credit: string
  amount: Tiyin
  counterpartyId?: string
}

export interface PayrollLine {
  employeeId: string
  gross: Tiyin
}

export interface AssetInfo {
  name: string
  cost: Tiyin
  vatRate: number
  lifeMonths: number
  /** BHMS 21 bo'yicha AV schyoti (0110-0190). Bo'lmasa 0190. */
  account?: string
}

export interface Doc {
  id: string
  seq: number
  type: DocType
  number: string
  date: string
  status: DocStatus
  counterpartyId?: string
  lines?: DocLine[]
  amount?: Tiyin
  corrAccount?: string
  bankId?: string
  taxKind?: TaxKind
  manual?: ManualLine[]
  payroll?: PayrollLine[]
  asset?: AssetInfo
  period?: string // YYYY-MM, oylik va oyni yopish uchun
  comment?: string
  source?: string // masalan: "bank-import"
}

export interface Entry {
  docId: string
  date: string
  debit: string
  credit: string
  amount: Tiyin
  debitCp?: string
  creditCp?: string
  itemId?: string
  qty?: number
  bankId?: string
  tax?: TaxKind
  employeeId?: string
  assetId?: string
  closing?: boolean
  text: string
}

export interface Notice {
  docId: string
  message: string
}

export interface StockRow {
  qty: number
  value: Tiyin
}

export interface AssetRow {
  docId: string
  name: string
  account: string
  depAccount?: string
  cost: Tiyin
  depreciation: Tiyin
  lifeMonths: number
  since: string
}

export interface Ledger {
  entries: Entry[]
  notices: Notice[]
  stock: Map<string, StockRow>
  assets: Map<string, AssetRow>
}

export interface Rates {
  pit: number // JShDS, %
  social: number // ijtimoiy soliq, %
  profit: number // foyda solig'i, %
}

export const DEFAULT_RATES: Rates = { pit: 12, social: 12, profit: 15 }

type Group = 'sale' | 'purchase' | 'money' | 'stock' | 'asset' | 'payroll' | 'ops'

export const DOC_TYPES: Record<DocType, { label: string; short: string; prefix: string; group: Group; defaultCorr?: string }> = {
  sale: { label: 'Realizatsiya (akt, nakladnoy)', short: 'Realizatsiya', prefix: 'R', group: 'sale' },
  purchase: { label: 'Kirim (akt, nakladnoy)', short: 'Kirim', prefix: 'K', group: 'purchase' },
  bankIn: { label: 'Bankka kirim', short: 'Bank kirim', prefix: 'BK', group: 'money', defaultCorr: '4010' },
  bankOut: { label: "Bankdan to'lov", short: "Bank to'lov", prefix: 'BT', group: 'money', defaultCorr: '6010' },
  cashIn: { label: 'Kassa kirim orderi (PKO)', short: 'PKO', prefix: 'PKO', group: 'money', defaultCorr: '4010' },
  cashOut: { label: 'Kassa chiqim orderi (RKO)', short: 'RKO', prefix: 'RKO', group: 'money', defaultCorr: '6010' },
  writeOff: { label: 'Tovarlarni hisobdan chiqarish', short: 'Hisobdan chiqarish', prefix: 'HC', group: 'stock' },
  stockIn: { label: 'Tovarlarni kirim qilish (ortiqcha)', short: 'Oprixod', prefix: 'OK', group: 'stock' },
  assetIn: { label: 'Asosiy vosita kirimi', short: 'AV kirimi', prefix: 'AV', group: 'asset' },
  payroll: { label: 'Ish haqi hisoblash', short: 'Ish haqi', prefix: 'IH', group: 'payroll' },
  monthClose: { label: 'Oyni yopish', short: 'Oyni yopish', prefix: 'OY', group: 'ops' },
  manual: { label: "Qo'lda operatsiya", short: 'Operatsiya', prefix: 'OP', group: 'ops' },
}

export const TAX_ACCOUNT: Record<TaxKind, string> = { QQS: '6410', JShDS: '6410', Ijtimoiy: '6520', Foyda: '6410' }

const isLineDoc = (t: DocType) => t === 'sale' || t === 'purchase' || t === 'writeOff' || t === 'stockIn'
const isMoneyDoc = (t: DocType) => t === 'bankIn' || t === 'bankOut' || t === 'cashIn' || t === 'cashOut'
export const isBankDoc = (t: DocType) => t === 'bankIn' || t === 'bankOut'

// ---------- sanalar ----------

export function monthEnd(period: string): string {
  const [y, m] = period.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return `${period}-${String(last).padStart(2, '0')}`
}

export const periodOf = (date: string) => date.slice(0, 7)

// ---------- summalar ----------

export function lineNet(line: DocLine): Tiyin {
  return Math.round(line.qty * line.price)
}

export function lineVat(line: DocLine): Tiyin {
  return Math.round((lineNet(line) * line.vatRate) / 100)
}

export function docTotals(doc: Doc, rates: Rates = DEFAULT_RATES): { net: Tiyin; vat: Tiyin; total: Tiyin } {
  if (isLineDoc(doc.type)) {
    let net = 0
    let vat = 0
    for (const l of doc.lines ?? []) {
      net += lineNet(l)
      if (doc.type === 'sale' || doc.type === 'purchase') vat += lineVat(l)
    }
    return { net, vat, total: net + vat }
  }
  if (doc.type === 'manual') {
    const total = (doc.manual ?? []).reduce((s, l) => s + l.amount, 0)
    return { net: total, vat: 0, total }
  }
  if (doc.type === 'payroll') {
    const gross = (doc.payroll ?? []).reduce((s, l) => s + l.gross, 0)
    const social = (doc.payroll ?? []).reduce((s, l) => s + Math.round((l.gross * rates.social) / 100), 0)
    return { net: gross, vat: 0, total: gross + social }
  }
  if (doc.type === 'assetIn') {
    const cost = doc.asset?.cost ?? 0
    const vat = Math.round((cost * (doc.asset?.vatRate ?? 0)) / 100)
    return { net: cost, vat, total: cost + vat }
  }
  if (doc.type === 'monthClose') return { net: 0, vat: 0, total: 0 }
  const total = doc.amount ?? 0
  return { net: total, vat: 0, total }
}

// ---------- tekshiruv ----------

export function validateDoc(doc: Doc, items: Map<string, Item>): string[] {
  const errors: string[] = []
  if (!doc.date) errors.push('Sana kiritilmagan')
  const t = doc.type
  if ((t === 'sale' || t === 'purchase' || t === 'assetIn' || (isMoneyDoc(t) && hasCounterparty(corrOf(doc)))) && !doc.counterpartyId) {
    errors.push('Kontragent tanlanmagan')
  }
  if (isLineDoc(t)) {
    const lines = doc.lines ?? []
    if (lines.length === 0) errors.push("Hech bo'lmasa bitta qator qo'shing")
    lines.forEach((l, i) => {
      const it = items.get(l.itemId)
      if (!it) errors.push(`${i + 1}-qator: tovar tanlanmagan`)
      else if ((t === 'writeOff' || t === 'stockIn') && it.kind !== 'goods') errors.push(`${i + 1}-qator: xizmatni omborda hisobga olib bo'lmaydi`)
      if (!(l.qty > 0)) errors.push(`${i + 1}-qator: soni noldan katta bo'lsin`)
      if (!(l.price >= 0)) errors.push(`${i + 1}-qator: narx manfiy bo'lmasin`)
    })
  } else if (t === 'manual') {
    const lines = doc.manual ?? []
    if (lines.length === 0) errors.push("Hech bo'lmasa bitta provodka qo'shing")
    lines.forEach((l, i) => {
      if (!isPostable(l.debit)) errors.push(`${i + 1}-qator: debet subschyoti tanlanmagan`)
      if (!isPostable(l.credit)) errors.push(`${i + 1}-qator: kredit subschyoti tanlanmagan`)
      if (l.debit && l.debit === l.credit) errors.push(`${i + 1}-qator: debet va kredit bir xil`)
      if (!(l.amount > 0)) errors.push(`${i + 1}-qator: summa noldan katta bo'lsin`)
    })
  } else if (t === 'payroll') {
    const lines = doc.payroll ?? []
    if (!doc.period) errors.push('Davr (oy) tanlanmagan')
    if (lines.length === 0) errors.push("Hech bo'lmasa bitta xodim qo'shing")
    lines.forEach((l, i) => {
      if (!l.employeeId) errors.push(`${i + 1}-qator: xodim tanlanmagan`)
      if (!(l.gross > 0)) errors.push(`${i + 1}-qator: ish haqi noldan katta bo'lsin`)
    })
  } else if (t === 'assetIn') {
    if (!doc.asset?.name.trim()) errors.push('Asosiy vosita nomi kiritilmagan')
    if (!((doc.asset?.cost ?? 0) > 0)) errors.push("Qiymati noldan katta bo'lsin")
    if (!((doc.asset?.lifeMonths ?? 0) >= 1)) errors.push("Foydali xizmat muddati kamida 1 oy bo'lsin")
    const acc = doc.asset?.account ?? DEFAULT_ASSET_ACCOUNT
    if (!acc.startsWith('01') || !isPostable(acc)) errors.push("AV schyoti noto'g'ri (0110-0190 bo'lishi kerak)")
  } else if (t === 'monthClose') {
    if (!doc.period) errors.push('Yopiladigan oy tanlanmagan')
  } else {
    if (!((doc.amount ?? 0) > 0)) errors.push("Summa noldan katta bo'lsin")
    if (!isPostable(corrOf(doc))) errors.push('Muqobil subschyot tanlanmagan')
    if (corrOf(doc) === '6410' && !doc.taxKind) errors.push('Soliq turini tanlang')
  }
  return errors
}

export function corrOf(doc: Doc): string {
  return doc.corrAccount || DOC_TYPES[doc.type].defaultCorr || ''
}

// ---------- o'tkazish qoidalari ----------

interface Ctx {
  items: Map<string, Item>
  stock: Map<string, StockRow>
  assets: Map<string, AssetRow>
  entries: Entry[]
  notices: Notice[]
  rates: Rates
}

function add(ctx: Ctx, doc: Doc, e: Omit<Entry, 'docId' | 'date'>) {
  if (e.amount === 0 && !e.qty) return
  ctx.entries.push({ docId: doc.id, date: doc.date, ...e })
}

function cpFor(code: string, cp: string | undefined): string | undefined {
  return hasCounterparty(code) ? cp : undefined
}

/** AVECO bo'yicha omborni kamaytiradi va tannarxni qaytaradi. */
function takeStock(ctx: Ctx, doc: Doc, item: Item, qty: number): Tiyin {
  const s = ctx.stock.get(item.id) ?? { qty: 0, value: 0 }
  let cost: Tiyin
  if (s.qty <= 0) cost = 0
  else if (qty >= s.qty) cost = s.value
  else cost = Math.round((s.value * qty) / s.qty)
  if (qty > s.qty) {
    ctx.notices.push({
      docId: doc.id,
      message: `"${item.name}" omborda yetarli emas: bor ${fmtQty(Math.max(s.qty, 0))}, kerak ${fmtQty(qty)} ${item.unit}`,
    })
  }
  ctx.stock.set(item.id, { qty: s.qty - qty, value: s.value - cost })
  return cost
}

function putStock(ctx: Ctx, item: Item, qty: number, value: Tiyin) {
  const s = ctx.stock.get(item.id) ?? { qty: 0, value: 0 }
  ctx.stock.set(item.id, { qty: s.qty + qty, value: s.value + value })
}

function postSale(doc: Doc, ctx: Ctx) {
  const cp = doc.counterpartyId
  let vat = 0
  for (const line of doc.lines ?? []) {
    const item = ctx.items.get(line.itemId)
    if (!item) continue
    vat += lineVat(line)
    const revenue = item.kind === 'goods' ? '9020' : '9030'
    add(ctx, doc, { debit: '4010', credit: revenue, amount: lineNet(line), debitCp: cp, text: `Tushum: ${item.name}` })
    if (item.kind === 'goods') {
      const cost = takeStock(ctx, doc, item, line.qty)
      add(ctx, doc, { debit: '9120', credit: STOCK_ACCOUNT, amount: cost, itemId: item.id, qty: line.qty, text: `Tannarx: ${item.name}` })
    }
  }
  add(ctx, doc, { debit: '4010', credit: '6410', amount: vat, debitCp: cp, tax: 'QQS', text: 'QQS sotuvdan' })
}

function postPurchase(doc: Doc, ctx: Ctx) {
  const cp = doc.counterpartyId
  let vat = 0
  for (const line of doc.lines ?? []) {
    const item = ctx.items.get(line.itemId)
    if (!item) continue
    const net = lineNet(line)
    vat += lineVat(line)
    if (item.kind === 'goods') {
      putStock(ctx, item, line.qty, net)
      add(ctx, doc, { debit: STOCK_ACCOUNT, credit: '6010', amount: net, creditCp: cp, itemId: item.id, qty: line.qty, text: `Kirim: ${item.name}` })
    } else {
      add(ctx, doc, { debit: '9420', credit: '6010', amount: net, creditCp: cp, text: `Xizmat: ${item.name}` })
    }
  }
  add(ctx, doc, { debit: '4410', credit: '6010', amount: vat, creditCp: cp, text: 'QQS xariddan' })
}

function postWriteOff(doc: Doc, ctx: Ctx) {
  for (const line of doc.lines ?? []) {
    const item = ctx.items.get(line.itemId)
    if (!item || item.kind !== 'goods') continue
    const cost = takeStock(ctx, doc, item, line.qty)
    add(ctx, doc, { debit: '9430', credit: STOCK_ACCOUNT, amount: cost, itemId: item.id, qty: line.qty, text: `Hisobdan chiqarildi: ${item.name}` })
  }
}

function postStockIn(doc: Doc, ctx: Ctx) {
  for (const line of doc.lines ?? []) {
    const item = ctx.items.get(line.itemId)
    if (!item || item.kind !== 'goods') continue
    const net = lineNet(line)
    putStock(ctx, item, line.qty, net)
    add(ctx, doc, { debit: STOCK_ACCOUNT, credit: '9390', amount: net, itemId: item.id, qty: line.qty, text: `Ortiqcha kirim: ${item.name}` })
  }
}

function postAsset(doc: Doc, ctx: Ctx) {
  const a = doc.asset
  if (!a) return
  const cp = doc.counterpartyId
  const vat = Math.round((a.cost * a.vatRate) / 100)
  const account = a.account ?? DEFAULT_ASSET_ACCOUNT
  add(ctx, doc, { debit: account, credit: '6010', amount: a.cost, creditCp: cp, assetId: doc.id, text: `AV kirimi: ${a.name}` })
  add(ctx, doc, { debit: '4410', credit: '6010', amount: vat, creditCp: cp, text: 'QQS AV kirimidan' })
  ctx.assets.set(doc.id, {
    docId: doc.id,
    name: a.name,
    account,
    depAccount: depreciationAccount(account),
    cost: a.cost,
    depreciation: 0,
    lifeMonths: a.lifeMonths,
    since: doc.date,
  })
}

function postPayroll(doc: Doc, ctx: Ctx) {
  for (const l of doc.payroll ?? []) {
    const pit = Math.round((l.gross * ctx.rates.pit) / 100)
    const social = Math.round((l.gross * ctx.rates.social) / 100)
    add(ctx, doc, { debit: '9420', credit: '6710', amount: l.gross, employeeId: l.employeeId, text: 'Ish haqi hisoblandi' })
    add(ctx, doc, { debit: '6710', credit: '6410', amount: pit, employeeId: l.employeeId, tax: 'JShDS', text: 'JShDS ushlandi' })
    add(ctx, doc, { debit: '9420', credit: '6520', amount: social, employeeId: l.employeeId, tax: 'Ijtimoiy', text: 'Ijtimoiy soliq' })
  }
}

function postMoney(doc: Doc, ctx: Ctx) {
  const corr = corrOf(doc)
  const amount = doc.amount ?? 0
  const cp = doc.counterpartyId
  const text = doc.comment || DOC_TYPES[doc.type].label
  const tax = corr === '6410' || corr === '6520' ? doc.taxKind ?? (corr === '6520' ? 'Ijtimoiy' : undefined) : undefined
  const bankId = isBankDoc(doc.type) ? doc.bankId : undefined
  switch (doc.type) {
    case 'bankIn':
      add(ctx, doc, { debit: '5110', credit: corr, amount, creditCp: cpFor(corr, cp), bankId, tax, text })
      break
    case 'bankOut':
      add(ctx, doc, { debit: corr, credit: '5110', amount, debitCp: cpFor(corr, cp), bankId, tax, text })
      break
    case 'cashIn':
      add(ctx, doc, { debit: '5010', credit: corr, amount, creditCp: cpFor(corr, cp), tax, text })
      break
    case 'cashOut':
      add(ctx, doc, { debit: corr, credit: '5010', amount, debitCp: cpFor(corr, cp), tax, text })
      break
  }
}

function postManual(doc: Doc, ctx: Ctx) {
  for (const l of doc.manual ?? []) {
    add(ctx, doc, {
      debit: l.debit,
      credit: l.credit,
      amount: l.amount,
      debitCp: cpFor(l.debit, l.counterpartyId),
      creditCp: cpFor(l.credit, l.counterpartyId),
      text: doc.comment || "Qo'lda operatsiya",
    })
  }
}

// BHMS 21, 4-bob: daromadlar (90, 93, 95, 9710) va xarajatlar (91, 92, 94, 96, 9720, 98).
// 9910 yakuniy natija: unga yopiladi, o'zi daromad ham xarajat ham emas.
const isIncome = (c: string) => c.startsWith('90') || c.startsWith('93') || c.startsWith('95') || c === '9710'
const isExpense = (c: string) => c.startsWith('91') || c.startsWith('92') || c.startsWith('94') || c.startsWith('96') || c === '9720' || c.startsWith('98')

function postMonthClose(doc: Doc, ctx: Ctx) {
  const period = doc.period ?? periodOf(doc.date)
  const start = `${period}-01`

  // 1. Amortizatsiya: foydalanishga qabul qilingan oydan keyingi oydan boshlab, to'g'ri chiziqli.
  for (const a of ctx.assets.values()) {
    if (a.since >= start || !a.depAccount) continue // yer eskirmaydi
    const monthly = Math.round(a.cost / a.lifeMonths)
    const amount = Math.min(monthly, a.cost - a.depreciation)
    if (amount <= 0) continue
    a.depreciation += amount
    add(ctx, doc, { debit: '9420', credit: a.depAccount, amount, assetId: a.docId, text: `Amortizatsiya: ${a.name}` })
  }

  // 2. QQS hisobga olish: xarid QQSi (4410) sotuv QQSi (6410) hisobidan yopiladi.
  let input = 0
  let output = 0
  for (const e of ctx.entries) {
    if (e.debit === '4410') input += e.amount
    if (e.credit === '4410') input -= e.amount
    if (e.tax === 'QQS' && e.credit === '6410') output += e.amount
    if (e.tax === 'QQS' && e.debit === '6410') output -= e.amount
  }
  const offset = Math.min(input, output)
  if (offset > 0) add(ctx, doc, { debit: '6410', credit: '4410', amount: offset, tax: 'QQS', text: 'QQS hisobga olindi' })

  // 3. Daromad va xarajat hisobvaraqlarini 9910 ga yopish.
  const bal = new Map<string, Tiyin>()
  for (const e of ctx.entries) {
    if (isIncome(e.debit) || isExpense(e.debit)) bal.set(e.debit, (bal.get(e.debit) ?? 0) + e.amount)
    if (isIncome(e.credit) || isExpense(e.credit)) bal.set(e.credit, (bal.get(e.credit) ?? 0) - e.amount)
  }
  let closed = 0
  for (const [code, b] of [...bal].sort(([x], [y]) => x.localeCompare(y))) {
    if (b === 0) continue
    closed++
    if (b < 0) add(ctx, doc, { debit: code, credit: '9910', amount: -b, closing: true, text: 'Moliyaviy natijaga yopildi' })
    else add(ctx, doc, { debit: '9910', credit: code, amount: b, closing: true, text: 'Moliyaviy natijaga yopildi' })
  }
  if (closed === 0) ctx.notices.push({ docId: doc.id, message: 'Bu oyda yopiladigan daromad yoki xarajat yo\'q' })
}

export function sortDocs(docs: Doc[]): Doc[] {
  // Oyni yopish shu sanadagi boshqa hujjatlardan keyin o'tkaziladi.
  const rank = (d: Doc) => (d.type === 'monthClose' ? 1 : 0)
  return [...docs].sort((a, b) => {
    const da = a.type === 'monthClose' && a.period ? monthEnd(a.period) : a.date
    const db = b.type === 'monthClose' && b.period ? monthEnd(b.period) : b.date
    if (da !== db) return da < db ? -1 : 1
    if (rank(a) !== rank(b)) return rank(a) - rank(b)
    return a.seq - b.seq
  })
}

/** O'tkazilgan hujjatlardan butun daftarni quradi. */
export function buildLedger(docs: Doc[], items: Item[], rates: Rates = DEFAULT_RATES): Ledger {
  const ctx: Ctx = {
    items: new Map(items.map((i) => [i.id, i])),
    stock: new Map(),
    assets: new Map(),
    entries: [],
    notices: [],
    rates,
  }
  for (const raw of sortDocs(docs.filter((d) => d.status === 'posted'))) {
    const doc = raw.type === 'monthClose' && raw.period ? { ...raw, date: monthEnd(raw.period) } : raw
    switch (doc.type) {
      case 'sale':
        postSale(doc, ctx)
        break
      case 'purchase':
        postPurchase(doc, ctx)
        break
      case 'writeOff':
        postWriteOff(doc, ctx)
        break
      case 'stockIn':
        postStockIn(doc, ctx)
        break
      case 'assetIn':
        postAsset(doc, ctx)
        break
      case 'payroll':
        postPayroll(doc, ctx)
        break
      case 'monthClose':
        postMonthClose(doc, ctx)
        break
      case 'manual':
        postManual(doc, ctx)
        break
      default:
        postMoney(doc, ctx)
    }
  }
  return { entries: ctx.entries, notices: ctx.notices, stock: ctx.stock, assets: ctx.assets }
}

/** Hujjat hali o'tkazilmagan bo'lsa ham, o'tkazilsa qanday provodka bo'lishini ko'rsatadi. */
export function previewDoc(doc: Doc, docs: Doc[], items: Item[], rates: Rates = DEFAULT_RATES): { entries: Entry[]; notices: Notice[] } {
  const others = docs.filter((d) => d.id !== doc.id)
  const ledger = buildLedger([...others, { ...doc, status: 'posted' }], items, rates)
  return {
    entries: ledger.entries.filter((e) => e.docId === doc.id),
    notices: ledger.notices.filter((n) => n.docId === doc.id),
  }
}

// ---------- hisobotlar ----------

export interface OsvRow {
  code: string
  openD: Tiyin
  openK: Tiyin
  turnD: Tiyin
  turnK: Tiyin
  closeD: Tiyin
  closeK: Tiyin
}

const split = (net: Tiyin): [Tiyin, Tiyin] => (net >= 0 ? [net, 0] : [0, -net])

/** Oborotno-saldo qaydnoma. from/to: YYYY-MM-DD, ikkalasi ham kiradi. */
export function osv(entries: Entry[], from: string, to: string): OsvRow[] {
  const acc = new Map<string, { open: Tiyin; d: Tiyin; k: Tiyin }>()
  const get = (c: string) => {
    let r = acc.get(c)
    if (!r) acc.set(c, (r = { open: 0, d: 0, k: 0 }))
    return r
  }
  for (const e of entries) {
    if (e.date > to) continue
    if (e.date < from) {
      get(e.debit).open += e.amount
      get(e.credit).open -= e.amount
    } else {
      get(e.debit).d += e.amount
      get(e.credit).k += e.amount
    }
  }
  return [...acc.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, r]) => {
      const [openD, openK] = split(r.open)
      const [closeD, closeK] = split(r.open + r.d - r.k)
      return { code, openD, openK, turnD: r.d, turnK: r.k, closeD, closeK }
    })
    .filter((r) => r.openD || r.openK || r.turnD || r.turnK)
}

/** Hisobvaraq qoldig'i (Дт - Кт) sana oxiriga. */
export function balance(entries: Entry[], code: string, to = '9999-12-31', filter?: (e: Entry) => boolean): Tiyin {
  let b = 0
  for (const e of entries) {
    if (e.date > to || (filter && !filter(e))) continue
    if (e.debit === code) b += e.amount
    if (e.credit === code) b -= e.amount
  }
  return b
}

export interface CardRow {
  entry: Entry
  corr: string
  d: Tiyin
  k: Tiyin
  bal: Tiyin
}

/** Hisob kartochkasi. filter: masalan, faqat bitta bank hisobining provodkalari (bank oborotkasi). */
export function accountCard(entries: Entry[], code: string, from: string, to: string, filter?: (e: Entry) => boolean): { opening: Tiyin; rows: CardRow[] } {
  let bal = 0
  const rows: CardRow[] = []
  for (const e of entries) {
    if (e.date > to || (e.debit !== code && e.credit !== code)) continue
    if (filter && !filter(e)) continue
    const delta = e.debit === code ? e.amount : -e.amount
    if (e.date < from) {
      bal += delta
      continue
    }
    bal += delta
    rows.push({
      entry: e,
      corr: e.debit === code ? e.credit : e.debit,
      d: e.debit === code ? e.amount : 0,
      k: e.credit === code ? e.amount : 0,
      bal,
    })
  }
  const turnover = rows.reduce((s, r) => s + r.d - r.k, 0)
  return { opening: bal - turnover, rows }
}

/** Kontragentlar bo'yicha qarzdorlik (Дт - Кт) hisobvaraq kesimida. */
export function debtsByCounterparty(entries: Entry[], codes: string[], to = '9999-12-31'): Map<string, Tiyin> {
  const m = new Map<string, Tiyin>()
  for (const e of entries) {
    if (e.date > to) continue
    if (codes.includes(e.debit) && e.debitCp) m.set(e.debitCp, (m.get(e.debitCp) ?? 0) + e.amount)
    if (codes.includes(e.credit) && e.creditCp) m.set(e.creditCp, (m.get(e.creditCp) ?? 0) - e.amount)
  }
  for (const [k, v] of m) if (v === 0) m.delete(k)
  return m
}

/** Davr uchun foyda: daromadlar minus tannarx va xarajatlar (yopish provodkalarisiz). */
export function profit(entries: Entry[], from: string, to: string): { income: Tiyin; expense: Tiyin; result: Tiyin } {
  let income = 0
  let expense = 0
  for (const e of entries) {
    if (e.closing || e.date < from || e.date > to) continue
    if (isIncome(e.credit)) income += e.amount
    if (isIncome(e.debit)) income -= e.amount
    if (isExpense(e.debit)) expense += e.amount
    if (isExpense(e.credit)) expense -= e.amount
  }
  return { income, expense, result: income - expense }
}

/** Foyda va zarar qatorlari: daromad/xarajat hisobvaraqlari aylanmasi (yopishsiz). */
export function plRows(entries: Entry[], from: string, to: string): { code: string; amount: Tiyin; income: boolean }[] {
  const m = new Map<string, Tiyin>()
  for (const e of entries) {
    if (e.closing || e.date < from || e.date > to) continue
    for (const [code, sign] of [
      [e.credit, 1],
      [e.debit, -1],
    ] as const) {
      if (isIncome(code)) m.set(code, (m.get(code) ?? 0) + sign * e.amount)
      if (isExpense(code)) m.set(code, (m.get(code) ?? 0) - sign * e.amount)
    }
  }
  return [...m]
    .filter(([, v]) => v !== 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, amount]) => ({ code, amount, income: isIncome(code) }))
}

export interface BalanceSheet {
  assets: { label: string; amount: Tiyin }[]
  liabilities: { label: string; amount: Tiyin }[]
  totalAssets: Tiyin
  totalLiabilities: Tiyin
}

/** Soddalashtirilgan buxgalteriya balansi (1-shakl) sana holatiga. */
export function balanceSheet(entries: Entry[], to: string): BalanceSheet {
  const bal = new Map<string, Tiyin>()
  for (const e of entries) {
    if (e.date > to) continue
    bal.set(e.debit, (bal.get(e.debit) ?? 0) + e.amount)
    bal.set(e.credit, (bal.get(e.credit) ?? 0) - e.amount)
  }
  const sum = (pred: (c: string) => boolean) => [...bal].filter(([c]) => pred(c)).reduce((s, [, v]) => s + v, 0)
  const pre = (...p: string[]) => (c: string) => p.some((x) => c.startsWith(x))
  // BHMS 21 boblari bo'yicha: 0-5 aktivlar, 6-7 majburiyatlar, 8 xususiy kapital, 9 daromad/xarajat.
  const between = (lo: number, hi: number) => (c: string) => c.length === 4 && +c.slice(0, 2) >= lo && +c.slice(0, 2) <= hi
  const assets = [
    { label: "Asosiy vositalar va nomoddiy aktivlar (qoldiq)", amount: sum(between(1, 5)) },
    { label: 'Uzoq muddatli investitsiyalar va boshqa', amount: sum(between(6, 9)) },
    { label: 'Tovar-moddiy zaxiralar', amount: sum(between(10, 29)) },
    { label: 'Kelgusi davr va kechiktirilgan xarajatlar', amount: sum(between(30, 39)) },
    { label: 'Debitorlar', amount: sum(between(40, 49)) },
    { label: "Pul mablag'lari", amount: sum(between(50, 57)) },
    { label: 'Qisqa muddatli investitsiyalar va boshqa joriy aktivlar', amount: sum(between(58, 59)) },
  ]
  const neg = (v: number) => (v ? -v : 0) // "-0,00" chiqmasligi uchun
  const liabilities = [
    { label: 'Ustav kapitali', amount: neg(sum(pre('83'))) },
    { label: "Qo'shilgan, rezerv kapitali va boshqa", amount: neg(sum((c) => c.startsWith('8') && !c.startsWith('83') && !c.startsWith('87'))) },
    { label: 'Taqsimlanmagan foyda (zarar)', amount: neg(sum((c) => c.startsWith('87') || c.startsWith('9'))) },
    { label: 'Joriy majburiyatlar', amount: neg(sum(between(60, 69))) },
    { label: 'Uzoq muddatli majburiyatlar', amount: neg(sum(between(70, 79))) },
  ]
  return {
    assets,
    liabilities,
    totalAssets: assets.reduce((s, r) => s + r.amount, 0),
    totalLiabilities: liabilities.reduce((s, r) => s + r.amount, 0),
  }
}

export interface ReconRow {
  entry: Entry
  ours: Tiyin // + bizga qarzi oshdi, - kamaydi
}

const SETTLEMENT = ['4010', '4310', '6010', '6310']

/** Solishtirma dalolatnoma: kontragent bilan hisob-kitoblar. Musbat = kontragent bizga qarz. */
export function reconciliation(entries: Entry[], cpId: string, from: string, to: string): { opening: Tiyin; rows: ReconRow[]; closing: Tiyin } {
  let opening = 0
  const rows: ReconRow[] = []
  for (const e of entries) {
    if (e.date > to) continue
    let delta = 0
    if (SETTLEMENT.includes(e.debit) && e.debitCp === cpId) delta += e.amount
    if (SETTLEMENT.includes(e.credit) && e.creditCp === cpId) delta -= e.amount
    if (!delta) continue
    if (e.date < from) opening += delta
    else rows.push({ entry: e, ours: delta })
  }
  return { opening, rows, closing: opening + rows.reduce((s, r) => s + r.ours, 0) }
}

export interface TaxRow {
  kind: TaxKind
  accrued: Tiyin
  credited: Tiyin
  paid: Tiyin
  due: Tiyin
}

/** Soliqlar bo'yicha davr hisob-kitobi va sana holatiga qarz. */
export function taxSummary(entries: Entry[], from: string, to: string): TaxRow[] {
  const kinds: TaxKind[] = ['QQS', 'JShDS', 'Ijtimoiy', 'Foyda']
  return kinds.map((kind) => {
    const acc = TAX_ACCOUNT[kind]
    let accrued = 0
    let credited = 0
    let paid = 0
    let due = 0
    for (const e of entries) {
      if (e.tax !== kind || e.date > to) continue
      if (e.credit === acc) due += e.amount
      if (e.debit === acc) due -= e.amount
      if (e.date < from) continue
      if (e.credit === acc) accrued += e.amount
      else if (e.debit === acc && e.credit === '4410') credited += e.amount
      else if (e.debit === acc) paid += e.amount
    }
    return { kind, accrued, credited, paid, due }
  })
}

/** Oylar bo'yicha pul oqimi (kassa va bank), ichki o'tkazmalarsiz. */
export function cashFlow(entries: Entry[], months: string[]): { period: string; inflow: Tiyin; outflow: Tiyin }[] {
  const cash = (c: string) => c === '5010' || c === '5110'
  return months.map((period) => {
    let inflow = 0
    let outflow = 0
    for (const e of entries) {
      if (periodOf(e.date) !== period || (cash(e.debit) && cash(e.credit))) continue
      if (cash(e.debit)) inflow += e.amount
      if (cash(e.credit)) outflow += e.amount
    }
    return { period, inflow, outflow }
  })
}

export function lastMonths(n: number, from = new Date()): string[] {
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(from.getFullYear(), from.getMonth() - i, 1)
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return out
}

export const KNOWN_ACCOUNTS = ACCOUNTS.map((a) => a.code)

// ---------- formatlash ----------

const moneyFmt = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const qtyFmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 })

export const fmtMoney = (t: Tiyin): string => moneyFmt.format(t / 100)
export const fmtQty = (q: number): string => qtyFmt.format(q)

export function fmtShort(t: Tiyin): string {
  const s = t / 100
  const abs = Math.abs(s)
  if (abs >= 1e9) return `${(s / 1e9).toFixed(1).replace('.', ',')} mlrd`
  if (abs >= 1e6) return `${(s / 1e6).toFixed(1).replace('.', ',')} mln`
  if (abs >= 1e3) return `${Math.round(s / 1e3)} ming`
  return `${Math.round(s)}`
}

/** "1 234,50" yoki "1234.5" -> tiyin. Noto'g'ri qiymat -> 0. */
export function parseMoney(input: string): Tiyin {
  const n = parseFloat(input.replace(/[\s ]/g, '').replace(',', '.'))
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}
