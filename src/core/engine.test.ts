import { describe, expect, it } from 'vitest'
import { ACCOUNTS, CHART, depreciationAccount } from './accounts'
import { parseBankFile, propose } from './bankImport'
import { balanceForm, cumulativePeriod, monthPeriod, payrollForm, plForm, vatForm, type TaxForm } from './taxReports'
import { autoMap, convertRows, detectHeaderRow, parseDelimited, sheetInfo, toIsoDate, toTiyin, type Sheet } from './tableImport'
import {
  accountCard,
  balance,
  balanceSheet,
  DEFAULT_RATES,
  reconciliation,
  taxSummary,
  buildLedger,
  debtsByCounterparty,
  osv,
  parseMoney,
  previewDoc,
  profit,
  validateDoc,
  type Doc,
  type Item,
} from './engine'

const items: Item[] = [
  { id: 'un', name: 'Un', kind: 'goods', unit: 'qop', price: 0, vatRate: 12 },
  { id: 'xizmat', name: 'Yetkazish', kind: 'service', unit: 'xizmat', price: 0, vatRate: 12 },
]
const itemMap = new Map(items.map((i) => [i.id, i]))

let seq = 0
const doc = (d: Partial<Doc> & Pick<Doc, 'type' | 'date'>): Doc => ({
  id: `d${++seq}`,
  seq,
  number: String(seq),
  status: 'posted',
  ...d,
})

// 1 000 so'm = 100 000 tiyin
const SOM = 100

describe('kirim (purchase)', () => {
  it('tovar 2900 ga, QQS 4410 ga, qarz 6010 ga yoziladi', () => {
    const p = doc({ type: 'purchase', date: '2026-12-01', counterpartyId: 'S', lines: [{ itemId: 'un', qty: 10, price: 300_000 * SOM, vatRate: 12 }] })
    const { entries } = buildLedger([p], items)
    expect(entries.map((e) => [e.debit, e.credit, e.amount])).toEqual([
      ['2910', '6010', 3_000_000 * SOM],
      ['4410', '6010', 360_000 * SOM],
    ])
    expect(entries.every((e) => e.creditCp === 'S')).toBe(true)
  })

  it('xizmat kirimi xarajatga (9420) yoziladi va omborga tushmaydi', () => {
    const p = doc({ type: 'purchase', date: '2026-12-01', counterpartyId: 'S', lines: [{ itemId: 'xizmat', qty: 1, price: 50_000 * SOM, vatRate: 0 }] })
    const l = buildLedger([p], items)
    expect(l.entries).toHaveLength(1)
    expect(l.entries[0]).toMatchObject({ debit: '9420', credit: '6010', amount: 50_000 * SOM })
    expect(l.stock.size).toBe(0)
  })
})

describe('realizatsiya (sale)', () => {
  it('tushum, QQS va AVECO tannarx provodkalari', () => {
    const p1 = doc({ type: 'purchase', date: '2026-12-01', counterpartyId: 'S', lines: [{ itemId: 'un', qty: 10, price: 300_000 * SOM, vatRate: 0 }] })
    const p2 = doc({ type: 'purchase', date: '2026-12-02', counterpartyId: 'S', lines: [{ itemId: 'un', qty: 10, price: 330_000 * SOM, vatRate: 0 }] })
    const s = doc({ type: 'sale', date: '2026-12-03', counterpartyId: 'C', lines: [{ itemId: 'un', qty: 5, price: 400_000 * SOM, vatRate: 12 }] })
    const l = buildLedger([s, p2, p1], items) // tartib aralash: sana bo'yicha saralanishi kerak
    const sale = l.entries.filter((e) => e.docId === s.id)
    expect(sale.map((e) => [e.debit, e.credit, e.amount])).toEqual([
      ['4010', '9020', 2_000_000 * SOM],
      ['9120', '2910', 1_575_000 * SOM], // o'rtacha 315 000 * 5
      ['4010', '6410', 240_000 * SOM],
    ])
    expect(l.stock.get('un')).toEqual({ qty: 15, value: 4_725_000 * SOM })
    expect(l.notices).toHaveLength(0)
  })

  it("omborda yetarli bo'lmasa ogohlantiradi", () => {
    const p = doc({ type: 'purchase', date: '2026-12-01', counterpartyId: 'S', lines: [{ itemId: 'un', qty: 2, price: 100 * SOM, vatRate: 0 }] })
    const s = doc({ type: 'sale', date: '2026-12-02', counterpartyId: 'C', lines: [{ itemId: 'un', qty: 5, price: 200 * SOM, vatRate: 0 }] })
    const l = buildLedger([p, s], items)
    expect(l.notices).toHaveLength(1)
    expect(l.notices[0].message).toContain('yetarli emas')
    const cost = l.entries.find((e) => e.docId === s.id && e.debit === '9120')!
    expect(cost.amount).toBe(200 * SOM) // faqat bor qoldiq hisobdan chiqadi
  })

  it("qoralama hujjat daftarga ta'sir qilmaydi, lekin oldindan ko'rish ishlaydi", () => {
    const s = doc({ type: 'sale', date: '2026-12-02', counterpartyId: 'C', status: 'draft', lines: [{ itemId: 'xizmat', qty: 1, price: 1000 * SOM, vatRate: 12 }] })
    expect(buildLedger([s], items).entries).toHaveLength(0)
    const pv = previewDoc(s, [s], items)
    expect(pv.entries.map((e) => [e.debit, e.credit, e.amount])).toEqual([
      ['4010', '9030', 1000 * SOM],
      ['4010', '6410', 120 * SOM],
    ])
  })

  it('QQS tiyingacha yaxlitlanadi', () => {
    const s = doc({ type: 'sale', date: '2026-12-02', counterpartyId: 'C', lines: [{ itemId: 'xizmat', qty: 3, price: 333, vatRate: 12 }] })
    const vat = buildLedger([s], items).entries.find((e) => e.credit === '6410')!
    expect(vat.amount).toBe(Math.round(999 * 0.12))
  })
})

describe("pul hujjatlari va hisobotlar", () => {
  const opening = doc({ type: 'manual', date: '2026-11-01', manual: [{ debit: '5110', credit: '8330', amount: 10_000_000 * SOM }] })
  const sale = doc({ type: 'sale', date: '2026-12-01', counterpartyId: 'C', lines: [{ itemId: 'xizmat', qty: 1, price: 1_000_000 * SOM, vatRate: 12 }] })
  const pay = doc({ type: 'bankIn', date: '2026-12-05', counterpartyId: 'C', amount: 700_000 * SOM })
  const cash = doc({ type: 'cashOut', date: '2026-12-06', corrAccount: '9420', amount: 50_000 * SOM })
  const all = [opening, sale, pay, cash]
  const { entries } = buildLedger(all, items)

  it("bank kirimi xaridor qarzini kamaytiradi", () => {
    const debts = debtsByCounterparty(entries, ['4010'])
    expect(debts.get('C')).toBe((1_120_000 - 700_000) * SOM)
    expect(balance(entries, '5110')).toBe(10_700_000 * SOM)
  })

  it('kassa kontragentsiz xarajat sifatida chiqadi', () => {
    const e = entries.find((x) => x.docId === cash.id)!
    expect(e).toMatchObject({ debit: '9420', credit: '5010', debitCp: undefined })
  })

  it("OSV: jami Дт = jami Кт (boshlang'ich, aylanma, oxirgi)", () => {
    const rows = osv(entries, '2026-12-01', '2026-12-31')
    const sum = (k: keyof (typeof rows)[number]) => rows.reduce((s, r) => s + (r[k] as number), 0)
    expect(sum('openD')).toBe(sum('openK'))
    expect(sum('turnD')).toBe(sum('turnK'))
    expect(sum('closeD')).toBe(sum('closeK'))
    const bank = rows.find((r) => r.code === '5110')!
    expect(bank).toMatchObject({ openD: 10_000_000 * SOM, turnD: 700_000 * SOM, closeD: 10_700_000 * SOM })
  })

  it("hisob kartochkasi boshlang'ich qoldiq va yugurma qoldiqni beradi", () => {
    const card = accountCard(entries, '5110', '2026-12-01', '2026-12-31')
    expect(card.opening).toBe(10_000_000 * SOM)
    expect(card.rows).toHaveLength(1)
    expect(card.rows[0]).toMatchObject({ corr: '4010', d: 700_000 * SOM, bal: 10_700_000 * SOM })
  })

  it("bank oborotkasi: bitta bank hisobi bo'yicha filtr", () => {
    const b1 = doc({ type: 'bankIn', date: '2026-12-07', bankId: 'B1', counterpartyId: 'C', amount: 100 * SOM })
    const b2 = doc({ type: 'bankOut', date: '2026-12-08', bankId: 'B2', corrAccount: '9420', amount: 30 * SOM })
    const l = buildLedger([b1, b2], items)
    const only1 = accountCard(l.entries, '5110', '2026-12-01', '2026-12-31', (e) => e.bankId === 'B1')
    expect(only1.rows.map((r) => [r.d, r.k, r.bal])).toEqual([[100 * SOM, 0, 100 * SOM]])
    const only2 = accountCard(l.entries, '5110', '2026-12-01', '2026-12-31', (e) => e.bankId === 'B2')
    expect(only2.rows.map((r) => [r.d, r.k, r.bal])).toEqual([[0, 30 * SOM, -30 * SOM]])
  })

  it('foyda = daromad - xarajat', () => {
    expect(profit(entries, '2026-12-01', '2026-12-31')).toEqual({
      income: 1_000_000 * SOM,
      expense: 50_000 * SOM,
      result: 950_000 * SOM,
    })
  })

  it("hujjat o'chirilsa (qoralamaga qaytsa) provodkalari yo'qoladi", () => {
    const l = buildLedger([opening, sale, { ...pay, status: 'draft' }, cash], items)
    expect(debtsByCounterparty(l.entries, ['4010']).get('C')).toBe(1_120_000 * SOM)
  })
})

describe('ombor, oylik, asosiy vosita va oyni yopish', () => {
  it('hisobdan chiqarish AVECO tannarxi bilan 9430 ga, ortiqcha kirim 9390 ga', () => {
    const p = doc({ type: 'purchase', date: '2026-10-01', counterpartyId: 'S', lines: [{ itemId: 'un', qty: 10, price: 100 * SOM, vatRate: 0 }] })
    const w = doc({ type: 'writeOff', date: '2026-10-02', lines: [{ itemId: 'un', qty: 2, price: 0, vatRate: 0 }] })
    const s = doc({ type: 'stockIn', date: '2026-10-03', lines: [{ itemId: 'un', qty: 1, price: 150 * SOM, vatRate: 0 }] })
    const l = buildLedger([p, w, s], items)
    expect(l.entries.find((e) => e.docId === w.id)).toMatchObject({ debit: '9430', credit: '2910', amount: 200 * SOM })
    expect(l.entries.find((e) => e.docId === s.id)).toMatchObject({ debit: '2910', credit: '9390', amount: 150 * SOM })
    expect(l.stock.get('un')).toEqual({ qty: 9, value: 950 * SOM })
  })

  it('ish haqi: hisoblash, JShDS 12% ushlash, ijtimoiy soliq 12%', () => {
    const pr = doc({ type: 'payroll', date: '2026-10-31', period: '2026-10', payroll: [{ employeeId: 'E1', gross: 5_000_000 * SOM }] })
    const l = buildLedger([pr], items)
    expect(l.entries.map((e) => [e.debit, e.credit, e.amount, e.tax])).toEqual([
      ['9420', '6710', 5_000_000 * SOM, undefined],
      ['6710', '6410', 600_000 * SOM, 'JShDS'],
      ['9420', '6520', 600_000 * SOM, 'Ijtimoiy'],
    ])
    expect(balance(l.entries, '6710')).toBe(-4_400_000 * SOM) // qo'lga beriladigan summa
  })

  const asset = doc({ type: 'assetIn', date: '2026-09-15', counterpartyId: 'S', asset: { name: 'Noutbuk', cost: 12_000_000 * SOM, vatRate: 12, lifeMonths: 24, account: '0150' } })
  const sale = doc({ type: 'sale', date: '2026-10-10', counterpartyId: 'C', lines: [{ itemId: 'xizmat', qty: 1, price: 3_000_000 * SOM, vatRate: 12 }] })
  const close = doc({ type: 'monthClose', date: '2026-10-31', period: '2026-10' })
  const sepClose = doc({ type: 'monthClose', date: '2026-09-30', period: '2026-09' })

  it('AV kirimi tanlangan subschyotga (0150), amortizatsiya mos eskirish schyotiga (0250), keyingi oydan', () => {
    const l = buildLedger([asset, sepClose, close], items)
    expect(l.entries.filter((e) => e.docId === asset.id).map((e) => [e.debit, e.credit, e.amount])).toEqual([
      ['0150', '6010', 12_000_000 * SOM],
      ['4410', '6010', 1_440_000 * SOM],
    ])
    expect(l.entries.filter((e) => e.docId === sepClose.id && e.credit === '0250')).toHaveLength(0) // qabul oyida yo'q
    expect(l.entries.find((e) => e.docId === close.id && e.credit === '0250')?.amount).toBe(500_000 * SOM)
    expect(l.assets.get(asset.id)?.depreciation).toBe(500_000 * SOM)
  })

  it("schyot ko'rsatilmagan AV 0190/0290 ga; yer (0110) eskirmaydi", () => {
    const old = doc({ type: 'assetIn', date: '2026-09-01', counterpartyId: 'S', asset: { name: 'Eski AV', cost: 1_200 * SOM, vatRate: 0, lifeMonths: 12 } })
    const land = doc({ type: 'assetIn', date: '2026-09-01', counterpartyId: 'S', asset: { name: 'Yer', cost: 9_000 * SOM, vatRate: 0, lifeMonths: 12, account: '0110' } })
    const l = buildLedger([old, land, close], items)
    expect(l.entries.find((e) => e.docId === old.id)?.debit).toBe('0190')
    const dep = l.entries.filter((e) => e.docId === close.id && e.debit === '9420' && e.assetId)
    expect(dep.map((e) => [e.credit, e.amount])).toEqual([['0290', 100 * SOM]])
  })

  it("BHMS 21: guruh va balansdan tashqari schyotlarga provodka yozib bo'lmaydi", () => {
    const bad = doc({ type: 'manual', date: '2026-10-01', manual: [{ debit: '2900', credit: '001', amount: 100 }] })
    expect(validateDoc(bad, itemMap)).toEqual(['1-qator: debet subschyoti tanlanmagan', '1-qator: kredit subschyoti tanlanmagan'])
    expect(CHART).toHaveLength(337)
    expect(ACCOUNTS.every((a) => !a.group && a.type !== 'BT')).toBe(true)
    expect(depreciationAccount('0160')).toBe('0260')
  })

  it('oyni yopish: QQS hisobga olinadi, 9xxx hisobvaraqlar 9910 ga yopiladi, foyda hisoboti buzilmaydi', () => {
    const l = buildLedger([asset, sale, close], items)
    const closeEntries = l.entries.filter((e) => e.docId === close.id)
    expect(closeEntries.find((e) => e.debit === '6410' && e.credit === '4410')?.amount).toBe(360_000 * SOM) // min(1 440 000, 360 000)
    for (const code of ['9030', '9420']) expect(balance(l.entries, code)).toBe(0)
    expect(balance(l.entries, '9910')).toBe(-(3_000_000 - 500_000) * SOM) // kredit qoldiq = foyda
    expect(profit(l.entries, '2026-10-01', '2026-10-31').result).toBe(2_500_000 * SOM)
    const rows = osv(l.entries, '2026-10-01', '2026-10-31')
    expect(rows.reduce((s, r) => s + r.closeD, 0)).toBe(rows.reduce((s, r) => s + r.closeK, 0))
  })

  it('balans: aktiv = passiv', () => {
    const l = buildLedger([asset, sale, close], items)
    const bs = balanceSheet(l.entries, '2026-12-31')
    expect(bs.totalAssets).toBe(bs.totalLiabilities)
    expect(bs.totalAssets).toBeGreaterThan(0)
  })

  it('soliqlar: hisoblangan, hisobga olingan, to\'langan va qarz', () => {
    const pay = doc({ type: 'bankOut', date: '2026-11-15', corrAccount: '6410', taxKind: 'QQS', amount: 100_000 * SOM })
    const l = buildLedger([asset, sale, close, pay], items)
    const vat = taxSummary(l.entries, '2026-10-01', '2026-11-30').find((t) => t.kind === 'QQS')!
    expect(vat).toEqual({ kind: 'QQS', accrued: 360_000 * SOM, credited: 360_000 * SOM, paid: 100_000 * SOM, due: -100_000 * SOM })
  })

  it("solishtirma dalolatnoma kontragent bo'yicha qoldiqni beradi", () => {
    const pay = doc({ type: 'bankIn', date: '2026-10-20', counterpartyId: 'C', amount: 1_000_000 * SOM })
    const l = buildLedger([sale, pay], items)
    const r = reconciliation(l.entries, 'C', '2026-10-01', '2026-10-31')
    expect(r.opening).toBe(0)
    expect(r.closing).toBe((3_360_000 - 1_000_000) * SOM)
  })
})

describe('bank ko\'chirmasi importi', () => {
  const oneC = [
    '1CClientBankExchange',
    'СекцияДокумент=Платежное поручение',
    'Номер=15',
    'Дата=05.11.2026',
    'Сумма=1500000.00',
    'ПлательщикИНН=305123456',
    'Плательщик1="Alfa Market" MChJ',
    'ПолучательИНН=309000111',
    'НазначениеПлатежа=Shartnoma 17 bo\'yicha to\'lov',
    'КонецДокумента',
    'СекцияДокумент=Платежное поручение',
    'Номер=16',
    'Дата=06.11.2026',
    'Сумма=250000.00',
    'ПлательщикИНН=309000111',
    'ПолучательИНН=200000001',
    'Получатель1=Soliq qo\'mitasi',
    'НазначениеПлатежа=QQS to\'lovi noyabr',
    'КонецДокумента',
  ].join('\n')

  it("1C formatini o'qiydi va yo'nalishni aniqlaydi", () => {
    const { rows, errors } = parseBankFile(oneC, '309000111')
    expect(errors).toEqual([])
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ date: '2026-11-05', amount: 150_000_000, direction: 'in', inn: '305123456' })
    expect(rows[1]).toMatchObject({ direction: 'out', inn: '200000001' })
  })

  it("CSV o'qiydi, sarlavhani o'tkazib yuboradi, xatoni ko'rsatadi", () => {
    const { rows, errors } = parseBankFile('sana;stir;nomi;summa;maqsad\n2026-11-01;305123456;Alfa;-1 000,50;Ijara\nbuzuq qator', '309000111')
    expect(rows).toEqual([{ date: '2026-11-01', number: '1', amount: 100050, direction: 'out', inn: '305123456', name: 'Alfa', purpose: 'Ijara' }])
    expect(errors).toHaveLength(1)
  })

  it("qoidalar hisobvaraqni tanlaydi, yangi kontragent yaratadi, takrorni ushlaydi", () => {
    const { rows } = parseBankFile(oneC, '309000111')
    const rules = [{ id: 'r1', keyword: 'qqs', account: '6410', direction: 'out' as const, taxKind: 'QQS' as const, enabled: true }]
    const existing = [doc({ type: 'bankIn', date: '2026-11-05', amount: 150_000_000, comment: "Shartnoma 17 bo'yicha to'lov", source: 'bank-import' })]
    let n = 0
    const p = propose(rows, rules, [], existing, () => `new${++n}`)
    expect(p[0]).toMatchObject({ account: '4010', newCounterparty: true, duplicate: true })
    expect(p[0].counterparty).toMatchObject({ inn: '305123456', name: '"Alfa Market" MChJ' })
    expect(p[1]).toMatchObject({ account: '6410', taxKind: 'QQS', counterparty: undefined, duplicate: false })
  })
})

describe('Excel ko\'chirma: ustunlarni avtomatik aniqlash', () => {
  // Kapitalbank "Выписка лицевых счетов" tuzilishi (summalar va nomlar sinov uchun o'ylab topilgan).
  const sheet: Sheet = [
    [null, null, null, null, null],
    [null, null, null, null, 'Выписка лицевых счетов', null, null, null, null, null, null],
    [null, '№ счёта 20208000200000000001', null, null, null, null, null, null, null, null, null],
    [null, 'Остаток:', 'Начало дня', 0, null, 'Конец дня', 2_895_000, null, null, null, null],
    ['№\nпп', 'Дата\nдокумента', 'Дата\nобработки', '№ док', 'Наименование счёта', 'ИНН', '№ счёта', 'МФО', 'Обороты по\nдебету', 'Обороты по\nкредиту', 'Назначение платежа'],
    [1, '19.11.2026', '19.11.2026', '0001', 'Bank filiali', '200000001', '1011', '01158', 1_000_000, 0, 'Харажатлар учун берилган накд пуллар'],
    [2, '19.11.2026', '19.11.2026', '0002', 'Sinov MChJ', '300000001', '1640', '01158', 5_000, 0, 'За документ №0001 Тариф-1,0% в том числе НДС'],
    [3, '12.11.2026', '12.11.2026', '0003', 'Bank filiali', '200000001', '1011', '01158', 0, 400_000, 'Устав капиталини шакллантириш учун'],
    [4, '12.11.2026', '12.11.2026', '0004', 'Sinov MChJ', '300000001', '2980', '01158', 0, 3_500_000, 'Перевод кредит по кредитному договору № 1'],
    [5, new Date(2026, 10, 12), '12.11.2026', '5', 'Hamkor MChJ', '300000002', '2020', '01088', '100 000,50', 0, 'Оплата по договору № 7 за услуги'],
    [6, null, null, null, 'Итого за весь период', null, null, null, 1_105_000.5, 3_900_000, 'Входящее сальдо: 0.00'],
  ]

  it('sarlavha qatorini va ustunlarni topadi', () => {
    const h = detectHeaderRow(sheet)
    expect(h).toBe(4)
    expect(autoMap(sheet[h])).toEqual({ date: 1, docNo: 3, name: 4, inn: 5, outflow: 8, inflow: 9, purpose: 10 })
  })

  it("qatorlarni o'giradi, Итого ni jami sifatida oladi", () => {
    const h = detectHeaderRow(sheet)
    const r = convertRows(sheet, h, autoMap(sheet[h]))
    expect(r.rows).toHaveLength(5)
    expect(r.rows[0]).toMatchObject({ date: '2026-11-19', amount: 100_000_000, direction: 'out', inn: '200000001', number: '0001' })
    expect(r.rows[2]).toMatchObject({ direction: 'in', amount: 40_000_000 })
    expect(r.rows[4]).toMatchObject({ date: '2026-11-12', amount: 10_000_050 }) // Date obyekti va "100 000,50" matn
    expect(r.fileTotals).toEqual({ inflow: 390_000_000, outflow: 110_500_050, sourceRow: 10 })
    const sumIn = r.rows.filter((x) => x.direction === 'in').reduce((s, x) => s + x.amount, 0)
    const sumOut = r.rows.filter((x) => x.direction === 'out').reduce((s, x) => s + x.amount, 0)
    expect([sumIn, sumOut]).toEqual([r.fileTotals!.inflow, r.fileTotals!.outflow])
    expect(sheetInfo(sheet, h)).toContain('№ счёта 20208000200000000001')
  })

  it('standart qoidalar: naqd pul, komissiya, ustav kapitali, kredit', () => {
    const h = detectHeaderRow(sheet)
    const { rows } = convertRows(sheet, h, autoMap(sheet[h]))
    let n = 0
    const p = propose(rows, [], [], [], () => `n${++n}`)
    expect(p.map((x) => x.account)).toEqual(['5010', '9420', '8330', '6810', '6010'])
    expect(p[4].counterparty).toMatchObject({ inn: '300000002', name: 'Hamkor MChJ' })
  })

  it('bitta "summa" ustuni (+/−) va CSV', () => {
    const csv = parseDelimited('Sana;STIR;Nomi;Summa;Maqsad\n01.12.2026;305123456;"Alfa; filial";-1 500,25;Ijara\n02.12.2026;305123456;Alfa;2000;To\'lov')
    const h = detectHeaderRow(csv)
    const m = autoMap(csv[h])
    expect(m).toEqual({ date: 0, inn: 1, name: 2, amount: 3, purpose: 4 })
    const r = convertRows(csv, h, m)
    expect(r.rows.map((x) => [x.direction, x.amount, x.name])).toEqual([
      ['out', 150_025, 'Alfa; filial'],
      ['in', 200_000, 'Alfa'],
    ])
  })

  it("summalarni turli yozuvda o'qiydi", () => {
    expect(toTiyin('1,234,567.89')).toBe(123_456_789)
    expect(toTiyin('1 234 567,89')).toBe(123_456_789)
    expect(toTiyin(74072372)).toBe(7_407_237_200)
    expect(toIsoDate(46338)).toBe('2026-11-12')
  })
})

describe('soliq hisobot shakllari (my.soliq.uz uchun)', () => {
  const capital = doc({ type: 'manual', date: '2026-10-01', manual: [{ debit: '5110', credit: '8330', amount: 50_000_000 * SOM }] })
  const buy = doc({ type: 'purchase', date: '2026-10-02', counterpartyId: 'S', lines: [{ itemId: 'un', qty: 10, price: 100_000 * SOM, vatRate: 12 }] })
  const sell = doc({ type: 'sale', date: '2026-10-10', counterpartyId: 'C', lines: [{ itemId: 'un', qty: 4, price: 200_000 * SOM, vatRate: 12 }] })
  const fee = doc({ type: 'bankOut', date: '2026-10-11', corrAccount: '9420', amount: 50_000 * SOM })
  const pr = doc({ type: 'payroll', date: '2026-10-31', period: '2026-10', payroll: [{ employeeId: 'E1', gross: 1_000_000 * SOM }] })
  const docs = [capital, buy, sell, fee, pr]
  const { entries } = buildLedger(docs, items)
  const q4 = cumulativePeriod(2026, 0)
  const value = (f: TaxForm, code: string, col = f.columns.length - 1) => f.rows.find((r) => r.code === code)!.values[col]

  it('1-shakl: aktiv (400) = passiv (770), pul va tovar satrlari', () => {
    const f = balanceForm(entries, q4)
    expect(f.checks.every((c) => c.ok)).toBe(true)
    expect(value(f, '400')).toBe(value(f, '770'))
    expect(value(f, '340')).toBe((50_000_000 - 50_000) * SOM)
    expect(value(f, '180')).toBe(600_000 * SOM) // 6 qop × 100 000
    expect(value(f, '410')).toBe(50_000_000 * SOM)
    expect(value(f, '400', 0)).toBe(0) // yil boshida bo'sh
  })

  it("1-shakl: oldindan to'lov 260/670 satrlarga o'tadi, majburiyat manfiy chiqmaydi", () => {
    const prepaid = doc({ type: 'bankOut', date: '2026-10-15', counterpartyId: 'S2', corrAccount: '6010', amount: 300_000 * SOM })
    const advance = doc({ type: 'bankIn', date: '2026-10-16', counterpartyId: 'C2', corrAccount: '4010', amount: 200_000 * SOM })
    const l = buildLedger([...docs, prepaid, advance], items)
    const f = balanceForm(l.entries, q4)
    expect(value(f, '260')).toBe(300_000 * SOM) // S2 ga berilgan bo'nak
    expect(value(f, '610')).toBe(1_120_000 * SOM) // S ga qarz (kirim) o'zgarmagan
    expect(value(f, '670')).toBe(200_000 * SOM) // C2 dan olingan bo'nak
    expect(value(f, '220')).toBe(896_000 * SOM) // C ning qarzi
    expect(value(f, '400')).toBe(value(f, '770'))
  })

  it("2-shakl: sof foyda (270) daftardagi foyda bilan bir xil", () => {
    const f = plForm(entries, q4)
    expect(value(f, '010')).toBe(800_000 * SOM)
    expect(value(f, '020')).toBe(400_000 * SOM)
    expect(value(f, '060')).toBe((50_000 + 1_000_000 + 120_000) * SOM) // komissiya + ish haqi + ijtimoiy soliq
    expect(value(f, '270')).toBe(profit(entries, q4.from, q4.to).result)
    expect(value(f, '270', 0)).toBe(0) // o'tgan yil
  })

  it("QQS: hisoblangan, hisobga olinadigan va to'lanadigan", () => {
    const f = vatForm(docs, monthPeriod(2026, 10))
    expect([value(f, '011'), value(f, '020'), value(f, '030'), value(f, '040'), value(f, '050')]).toEqual([
      800_000 * SOM,
      96_000 * SOM,
      120_000 * SOM,
      0,
      24_000 * SOM,
    ])
  })

  it('JShDS va ijtimoiy soliq: oy bo\'yicha va xodimlar ilovasi', () => {
    const f = payrollForm(docs, [{ id: 'E1', name: 'Aliyev Vali', position: 'Menejer', salary: 0, active: true }], DEFAULT_RATES, monthPeriod(2026, 10))
    expect([value(f, '010'), value(f, '020'), value(f, '030'), value(f, '040')]).toEqual([1, 1_000_000 * SOM, 120_000 * SOM, 120_000 * SOM])
    expect(f.appendix!.rows).toEqual([['Aliyev Vali', 'Menejer', 1_000_000 * SOM, 120_000 * SOM, 120_000 * SOM]])
    expect(value(payrollForm(docs, [], DEFAULT_RATES, monthPeriod(2026, 11)), '020')).toBe(0)
  })
})

describe('tekshiruv va kiritish', () => {
  it("noto'g'ri hujjatlarni ushlaydi", () => {
    expect(validateDoc(doc({ type: 'sale', date: '2026-12-01', lines: [] }), itemMap)).toEqual([
      'Kontragent tanlanmagan',
      "Hech bo'lmasa bitta qator qo'shing",
    ])
    expect(validateDoc(doc({ type: 'manual', date: '2026-12-01', manual: [{ debit: '5110', credit: '5110', amount: 0 }] }), itemMap)).toEqual([
      '1-qator: debet va kredit bir xil',
      "1-qator: summa noldan katta bo'lsin",
    ])
    expect(validateDoc(doc({ type: 'cashOut', date: '2026-12-01', corrAccount: '9420', amount: 100 }), itemMap)).toEqual([])
  })

  it('summani turli formatda o\'qiydi', () => {
    expect(parseMoney('1 234,5')).toBe(123450)
    expect(parseMoney('1234.56')).toBe(123456)
    expect(parseMoney('abc')).toBe(0)
  })
})
