// Ma'lumotlar ombori: har bir kompaniya alohida saqlanadi.
// Kompyuter ilovasida ham, brauzerda ham localStorage'da turadi; Sozlamalardan
// JSON zaxira nusxasini olish va qayta yuklash mumkin.

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Rule } from './core/bankImport'
import {
  buildLedger,
  DEFAULT_RATES,
  DOC_TYPES,
  type BankAccount,
  type Counterparty,
  type Doc,
  type DocType,
  type Employee,
  type Item,
  type Ledger,
  type Rates,
} from './core/engine'

export interface Company {
  name: string
  inn: string
  vatPayer: boolean
  taxRegime?: 'umumiy' | 'aylanma'
  address?: string
  phone?: string
  director?: string
  accountant?: string
  bankName?: string
  mfo?: string
  account?: string
}

export interface ImportLog {
  id: string
  at: string
  file: string
  rows: number
  created: number
  skipped: number
}

export interface State {
  id: string
  company: Company
  counterparties: Counterparty[]
  items: Item[]
  employees: Employee[]
  banks: BankAccount[]
  rules: Rule[]
  rates: Rates
  docs: Doc[]
  imports: ImportLog[]
  nextSeq: number
  /** Soliq hisobotlari: "shakl:davr" -> my.soliq.uz'da topshirilgan sana (ISO). */
  submissions?: Record<string, string>
}

interface AppState {
  activeId: string
  companies: State[]
}

const KEY = 'buxgalter.v2'

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2)

export function today(offsetDays = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return isoDate(d)
}

export function isoDate(d: Date): string {
  const z = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}

export function prevPeriod(): string {
  const d = new Date()
  const p = new Date(d.getFullYear(), d.getMonth() - 1, 1)
  return `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}`
}

const SOM = 100

export const DEFAULT_RULES: Rule[] = [
  { id: 'r-salary', keyword: 'ish haqi', account: '6710', direction: 'out', enabled: true },
  { id: 'r-vat', keyword: 'qqs', account: '6410', direction: 'out', taxKind: 'QQS', enabled: true },
  { id: 'r-pit', keyword: 'jshds', account: '6410', direction: 'out', taxKind: 'JShDS', enabled: true },
  { id: 'r-social', keyword: 'ijtimoiy', account: '6520', direction: 'out', taxKind: 'Ijtimoiy', enabled: true },
  { id: 'r-rent', keyword: 'ijara', account: '9420', direction: 'out', enabled: true },
  { id: 'r-fee', keyword: 'bank xizmati', account: '9420', direction: 'out', enabled: true },
]

function emptyCompany(company: Company): State {
  return {
    id: uid(),
    company,
    counterparties: [],
    items: [],
    employees: [],
    banks: [{ id: uid(), name: company.bankName?.trim() || 'Asosiy hisob', number: company.account ?? '' }],
    rules: DEFAULT_RULES.map((r) => ({ ...r, id: uid() })),
    rates: DEFAULT_RATES,
    docs: [],
    imports: [],
    nextSeq: 1,
  }
}

function seed(): State {
  const cp = {
    alfa: { id: 'cp-alfa', name: '"Alfa Market" MChJ', inn: '305123456', phone: '+998 90 111 22 33' },
    bek: { id: 'cp-bek', name: '"Bek Savdo" MChJ', inn: '306234567' },
    sharq: { id: 'cp-sharq', name: '"Sharq Trade" MChJ', inn: '307345678' },
    don: { id: 'cp-don', name: '"Don Mahsulotlari" MChJ', inn: '308456789' },
    tech: { id: 'cp-tech', name: '"Texno Servis" MChJ', inn: '304567890' },
  }
  const it = {
    un: { id: 'it-un', name: 'Un 1-nav, 50 kg', kind: 'goods', unit: 'qop', price: 340_000 * SOM, vatRate: 12 },
    shakar: { id: 'it-shakar', name: 'Shakar, 50 kg', kind: 'goods', unit: 'qop', price: 560_000 * SOM, vatRate: 12 },
    yog: { id: 'it-yog', name: "O'simlik yog'i, 5 l", kind: 'goods', unit: 'dona', price: 120_000 * SOM, vatRate: 12 },
    yetkazish: { id: 'it-yetkazish', name: 'Yetkazib berish xizmati', kind: 'service', unit: 'xizmat', price: 300_000 * SOM, vatRate: 12 },
  } satisfies Record<string, Item>
  const emp: Employee[] = [
    { id: 'emp-1', name: 'Karimov Aziz', position: 'Direktor', salary: 9_000_000 * SOM, active: true },
    { id: 'emp-2', name: 'Yusupova Dilnoza', position: 'Bosh buxgalter', salary: 7_000_000 * SOM, active: true },
    { id: 'emp-3', name: 'Rahimov Sardor', position: 'Omborchi', salary: 4_500_000 * SOM, active: true },
  ]
  const banks: BankAccount[] = [
    { id: 'bank-kap', name: 'Kapitalbank (asosiy)', number: '2020 8000 1000 0000 1234' },
    { id: 'bank-ipak', name: "Ipak Yo'li Bank", number: '2020 8000 2000 0000 5678' },
  ]

  let seq = 0
  const mk = (type: DocType, n: number, offset: number, rest: Partial<Doc>): Doc => ({
    id: uid(),
    seq: ++seq,
    type,
    number: `${DOC_TYPES[type].prefix}-${String(n).padStart(4, '0')}`,
    date: today(offset),
    status: 'posted',
    ...rest,
  })
  const prev = prevPeriod()

  const docs: Doc[] = [
    mk('manual', 1, -40, {
      comment: "Ustav kapitali va boshlang'ich qoldiqlar",
      manual: [
        { debit: '5110', credit: '8330', amount: 70_000_000 * SOM },
        { debit: '5010', credit: '8330', amount: 2_000_000 * SOM },
      ],
    }),
    mk('purchase', 1, -35, {
      counterpartyId: cp.don.id,
      lines: [
        { itemId: it.un.id, qty: 100, price: 290_000 * SOM, vatRate: 12 },
        { itemId: it.shakar.id, qty: 60, price: 480_000 * SOM, vatRate: 12 },
        { itemId: it.yog.id, qty: 80, price: 95_000 * SOM, vatRate: 12 },
      ],
    }),
    mk('assetIn', 1, -33, { counterpartyId: cp.tech.id, asset: { name: 'Noutbuk va printer', cost: 14_400_000 * SOM, vatRate: 12, lifeMonths: 36, account: '0150' } }),
    mk('bankOut', 1, -30, { bankId: 'bank-kap', counterpartyId: cp.don.id, corrAccount: '6010', amount: 40_000_000 * SOM, comment: "K-0001 bo'yicha qisman to'lov" }),
    mk('sale', 1, -25, {
      counterpartyId: cp.alfa.id,
      lines: [
        { itemId: it.un.id, qty: 40, price: 340_000 * SOM, vatRate: 12 },
        { itemId: it.shakar.id, qty: 20, price: 560_000 * SOM, vatRate: 12 },
      ],
    }),
    mk('bankIn', 1, -18, { bankId: 'bank-ipak', counterpartyId: cp.alfa.id, corrAccount: '4010', amount: 10_000_000 * SOM, comment: "R-0001 bo'yicha qisman to'lov" }),
    mk('writeOff', 1, -14, { comment: 'Namlikdan buzilgan', lines: [{ itemId: it.un.id, qty: 2, price: 0, vatRate: 0 }] }),
    mk('sale', 2, -10, {
      counterpartyId: cp.bek.id,
      lines: [
        { itemId: it.un.id, qty: 20, price: 345_000 * SOM, vatRate: 12 },
        { itemId: it.yog.id, qty: 30, price: 120_000 * SOM, vatRate: 12 },
        { itemId: it.yetkazish.id, qty: 1, price: 300_000 * SOM, vatRate: 12 },
      ],
    }),
    mk('payroll', 1, -5, { period: prev, payroll: emp.map((e) => ({ employeeId: e.id, gross: e.salary })) }),
    mk('bankOut', 2, -4, { bankId: 'bank-kap', corrAccount: '6710', amount: 18_040_000 * SOM, comment: `Ish haqi to'lovi, ${prev}` }),
    mk('cashOut', 1, -3, { corrAccount: '9420', amount: 450_000 * SOM, comment: 'Ofis xarajatlari' }),
    mk('monthClose', 1, -2, { period: prev }),
    mk('sale', 3, 0, {
      status: 'draft',
      counterpartyId: cp.sharq.id,
      lines: [{ itemId: it.shakar.id, qty: 10, price: 560_000 * SOM, vatRate: 12 }],
    }),
  ]

  return {
    id: 'demo',
    company: {
      name: '"Golden Trade" MChJ',
      inn: '309000111',
      vatPayer: true,
      taxRegime: 'umumiy',
      address: "Toshkent sh., Chilonzor tumani, Bunyodkor ko'chasi, 12",
      phone: '+998 71 200 00 00',
      director: 'Karimov Aziz',
      accountant: 'Yusupova Dilnoza',
      bankName: 'Kapitalbank',
      mfo: '01088',
      account: '2020 8000 1000 0000 1234',
    },
    counterparties: Object.values(cp),
    items: Object.values(it),
    employees: emp,
    banks,
    rules: DEFAULT_RULES,
    rates: DEFAULT_RATES,
    docs,
    imports: [],
    nextSeq: seq + 1,
  }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      if (Array.isArray(parsed.companies) && parsed.companies.length) {
        const ok = parsed.companies.some((c) => c.id === parsed.activeId)
        return ok ? parsed : { ...parsed, activeId: parsed.companies[0].id }
      }
    }
  } catch {
    // saqlangan ma'lumot o'qilmadi: namunadan boshlaymiz
  }
  const s = seed()
  return { activeId: s.id, companies: [s] }
}

function isState(x: unknown): x is State {
  const s = x as State
  return !!s && typeof s === 'object' && !!s.company && Array.isArray(s.docs) && Array.isArray(s.items) && Array.isArray(s.counterparties)
}

type Upsertable = 'counterparties' | 'items' | 'employees' | 'banks' | 'rules'

interface Store {
  state: State
  companies: { id: string; name: string }[]
  allCompanies: State[]
  updateCompany: (id: string, c: Company) => void
  deleteCompany: (id: string) => void
  ledger: Ledger
  itemMap: Map<string, Item>
  cpMap: Map<string, Counterparty>
  empMap: Map<string, Employee>
  bankMap: Map<string, BankAccount>
  revision: number
  newDoc: (type: DocType) => Doc
  saveDoc: (doc: Doc) => void
  saveDocs: (docs: Doc[], counterparties: Counterparty[], log: ImportLog) => void
  deleteDoc: (id: string) => void
  setDocsStatus: (ids: string[], status: Doc['status']) => void
  markSubmitted: (key: string, on: boolean) => void
  deleteDocs: (ids: string[]) => void
  upsert: <K extends Upsertable>(key: K, value: State[K][number]) => void
  remove: (key: Upsertable, id: string) => void
  saveCompany: (c: Company) => void
  saveRates: (r: Rates) => void
  switchCompany: (id: string) => void
  addCompany: (c: Company) => void
  exportData: () => string
  importData: (json: string) => string | null
  resetDemo: () => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [app, setApp] = useState<AppState>(load)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(app))
    } catch {
      // saqlab bo'lmadi: ilova ishlashda davom etadi
    }
  }, [app])

  const state = app.companies.find((c) => c.id === app.activeId) ?? app.companies[0]
  // Ma'lumot to'liq almashtirilganda (zaxiradan tiklash, namuna) formalar qayta ochilishi uchun.
  const [revision, setRevision] = useState(0)
  const setState = (fn: (s: State) => State) =>
    setApp((a) => {
      const id = a.companies.some((c) => c.id === a.activeId) ? a.activeId : a.companies[0].id
      return { ...a, companies: a.companies.map((c) => (c.id === id ? fn(c) : c)) }
    })

  const ledger = useMemo(() => buildLedger(state.docs, state.items, state.rates), [state.docs, state.items, state.rates])
  const itemMap = useMemo(() => new Map(state.items.map((i) => [i.id, i])), [state.items])
  const cpMap = useMemo(() => new Map(state.counterparties.map((c) => [c.id, c])), [state.counterparties])
  const empMap = useMemo(() => new Map(state.employees.map((e) => [e.id, e])), [state.employees])
  const bankMap = useMemo(() => new Map(state.banks.map((b) => [b.id, b])), [state.banks])

  const store: Store = {
    state,
    companies: app.companies.map((c) => ({ id: c.id, name: c.company.name })),
    allCompanies: app.companies,
    updateCompany: (id, company) => setApp((a) => ({ ...a, companies: a.companies.map((c) => (c.id === id ? { ...c, company } : c)) })),
    deleteCompany: (id) =>
      setApp((a) => {
        if (a.companies.length <= 1) return a
        const companies = a.companies.filter((c) => c.id !== id)
        return { activeId: a.activeId === id ? companies[0].id : a.activeId, companies }
      }),
    ledger,
    itemMap,
    cpMap,
    empMap,
    bankMap,
    revision,
    newDoc: (type) => {
      // Raqam: shu turdagi eng katta raqam + 1 (o'chirilgan hujjat raqami takrorlanmaydi).
      const count =
        state.docs
          .filter((d) => d.type === type)
          .reduce((m, d) => Math.max(m, Number(d.number.match(/(\d+)\s*$/)?.[1] ?? 0)), 0) + 1
      const d = new Date()
      return {
        id: uid(),
        seq: state.nextSeq,
        type,
        number: `${DOC_TYPES[type].prefix}-${String(count).padStart(4, '0')}`,
        date: today(),
        status: 'draft',
        corrAccount: DOC_TYPES[type].defaultCorr,
        bankId: type === 'bankIn' || type === 'bankOut' ? state.banks[0]?.id : undefined,
        lines: type === 'sale' || type === 'purchase' || type === 'writeOff' || type === 'stockIn' ? [] : undefined,
        manual: type === 'manual' ? [] : undefined,
        payroll: type === 'payroll' ? state.employees.filter((e) => e.active).map((e) => ({ employeeId: e.id, gross: e.salary })) : undefined,
        asset: type === 'assetIn' ? { name: '', cost: 0, vatRate: 12, lifeMonths: 36 } : undefined,
        period: type === 'payroll' || type === 'monthClose' ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` : undefined,
      }
    },
    saveDoc: (doc) =>
      setState((s) => {
        const exists = s.docs.some((d) => d.id === doc.id)
        return {
          ...s,
          docs: exists ? s.docs.map((d) => (d.id === doc.id ? doc : d)) : [...s.docs, doc],
          nextSeq: exists ? s.nextSeq : Math.max(s.nextSeq, doc.seq) + 1,
        }
      }),
    saveDocs: (docs, counterparties, log) =>
      setState((s) => {
        let seq = s.nextSeq
        return {
          ...s,
          counterparties: [...s.counterparties, ...counterparties],
          docs: [...s.docs, ...docs.map((d) => ({ ...d, seq: seq++ }))],
          imports: [log, ...s.imports].slice(0, 50),
          nextSeq: seq,
        }
      }),
    deleteDoc: (id) => setState((s) => ({ ...s, docs: s.docs.filter((d) => d.id !== id) })),
    setDocsStatus: (ids, status) => {
      const set = new Set(ids)
      setState((s) => ({ ...s, docs: s.docs.map((d) => (set.has(d.id) ? { ...d, status } : d)) }))
    },
    markSubmitted: (key, on) =>
      setState((s) => {
        const next = { ...(s.submissions ?? {}) }
        if (on) next[key] = new Date().toISOString()
        else delete next[key]
        return { ...s, submissions: next }
      }),
    deleteDocs: (ids) => {
      const set = new Set(ids)
      setState((s) => ({ ...s, docs: s.docs.filter((d) => !set.has(d.id)) }))
    },
    upsert: (key, value) =>
      setState((s) => {
        const list = s[key] as { id: string }[]
        const v = value as { id: string }
        return { ...s, [key]: list.some((x) => x.id === v.id) ? list.map((x) => (x.id === v.id ? v : x)) : [...list, v] }
      }),
    remove: (key, id) => setState((s) => ({ ...s, [key]: (s[key] as { id: string }[]).filter((x) => x.id !== id) })),
    saveCompany: (company) => setState((s) => ({ ...s, company })),
    saveRates: (rates) => setState((s) => ({ ...s, rates })),
    switchCompany: (id) => {
      setApp((a) => ({ ...a, activeId: id }))
      window.location.hash = '/'
    },
    addCompany: (company) =>
      setApp((a) => {
        const c = emptyCompany(company)
        return { activeId: c.id, companies: [...a.companies, c] }
      }),
    exportData: () => JSON.stringify(state, null, 2),
    importData: (json) => {
      try {
        const data = JSON.parse(json)
        if (!isState(data)) return "Fayl tuzilmasi noto'g'ri: bu Buxgalter zaxira nusxasi emas"
        const merged: State = { ...emptyCompany(data.company), ...data }
        setRevision((r) => r + 1)
        setApp((a) => {
          const exists = a.companies.some((c) => c.id === merged.id)
          return {
            activeId: merged.id,
            companies: exists ? a.companies.map((c) => (c.id === merged.id ? merged : c)) : [...a.companies, merged],
          }
        })
        return null
      } catch {
        return "Faylni o'qib bo'lmadi: JSON formatida emas"
      }
    },
    resetDemo: () => (
      setRevision((r) => r + 1),
      setApp((a) => {
        const s = seed()
        const others = a.companies.filter((c) => c.id !== s.id)
        return { activeId: s.id, companies: [s, ...others] }
      })
    ),
  }

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider topilmadi')
  return s
}
