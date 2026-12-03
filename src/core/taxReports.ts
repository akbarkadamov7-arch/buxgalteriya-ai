// Soliq va moliyaviy hisobot shakllari (my.soliq.uz'da topshiriladigan ko'rinishda).
// Har bir satr: rasmiy satr kodi, nomi va qaysi BHMS 21 schyotlaridan yig'ilishi.
// Dastur hisobotni soliq tizimiga o'zi yubormaydi: shaklni to'ldiradi va fayl tayyorlaydi.

import { lineNet, lineVat, type Doc, type Employee, type Entry, type Rates, type Tiyin } from './engine'

export type FormId = 'balance' | 'pl' | 'vat' | 'payroll'

export interface FormRow {
  code: string
  label: string
  values: (Tiyin | null)[]
  /** Satr qaysi schyotlardan olingani (tekshirish uchun). */
  source?: string
  bold?: boolean
  /** Bo'lim sarlavhasi (qiymatsiz). */
  section?: boolean
  /** Pul emas, son (masalan, xodimlar soni). */
  count?: boolean
}

export interface TaxForm {
  id: FormId
  code: string
  title: string
  columns: string[]
  rows: FormRow[]
  checks: { label: string; ok: boolean }[]
  appendix?: { title: string; columns: string[]; rows: (string | number)[][]; money: boolean[] }
}

export interface Period {
  from: string
  to: string
  label: string
}

// ---------- yordamchilar ----------

const match = (code: string, prefixes: string[]) => prefixes.some((p) => code.startsWith(p))

/** Sana oxiriga (shu sana kiradi) schyotlar qoldig'i: Дт − Кт. */
function balancesAt(entries: Entry[], until: string): Map<string, Tiyin> {
  const m = new Map<string, Tiyin>()
  for (const e of entries) {
    if (e.date > until) continue
    m.set(e.debit, (m.get(e.debit) ?? 0) + e.amount)
    m.set(e.credit, (m.get(e.credit) ?? 0) - e.amount)
  }
  return m
}

const sumBal = (m: Map<string, Tiyin>, prefixes: string[]) => [...m].reduce((s, [c, v]) => (c.length === 4 && match(c, prefixes) ? s + v : s), 0)

function dayBefore(iso: string): string {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const shiftYear = (iso: string, n: number) => `${+iso.slice(0, 4) + n}${iso.slice(4)}`

// ---------- 1-shakl: Buxgalteriya balansi ----------

type Spec = { code: string; label: string; src?: string[]; sum?: string[]; minus?: string[]; neg?: boolean; bold?: boolean; section?: boolean; income?: boolean }

const srcText = (s: Spec) =>
  s.src ? s.src.map((x) => (x.length < 4 ? `${x}xx` : x)).join(', ') : s.sum ? `${s.sum.join('+')}${s.minus ? `−${s.minus.join('−')}` : ''}` : undefined

// Aktiv satrlari: schyot qoldig'i (Дт). Kontraktiv (02, 05) satrlari musbat ko'rsatiladi va ayriladi.
const ASSET_SPEC: Spec[] = [
  { code: '', label: 'AKTIV', section: true },
  { code: '', label: 'I. Uzoq muddatli aktivlar', section: true },
  { code: '010', label: "Asosiy vositalar: boshlang'ich (tiklash) qiymati", src: ['01', '03'] },
  { code: '011', label: 'Eskirish summasi', src: ['02'], neg: true },
  { code: '012', label: 'Qoldiq (balans) qiymati', sum: ['010'], minus: ['011'] },
  { code: '020', label: "Nomoddiy aktivlar: boshlang'ich qiymati", src: ['04'] },
  { code: '021', label: 'Amortizatsiya summasi', src: ['05'], neg: true },
  { code: '022', label: 'Qoldiq (balans) qiymati', sum: ['020'], minus: ['021'] },
  { code: '030', label: 'Uzoq muddatli investitsiyalar, jami', sum: ['040', '050', '060', '070', '080'] },
  { code: '040', label: "Qimmatli qog'ozlar", src: ['0610'] },
  { code: '050', label: "Sho'ba xo'jalik jamiyatlariga investitsiyalar", src: ['0620'] },
  { code: '060', label: "Qaram xo'jalik jamiyatlariga investitsiyalar", src: ['0630'] },
  { code: '070', label: 'Chet el kapitali mavjud korxonalarga investitsiyalar', src: ['0640'] },
  { code: '080', label: 'Boshqa uzoq muddatli investitsiyalar', src: ['0690'] },
  { code: '090', label: "O'rnatiladigan asbob-uskunalar", src: ['07'] },
  { code: '100', label: "Kapital qo'yilmalar", src: ['08'] },
  { code: '110', label: 'Uzoq muddatli debitorlik qarzlari', src: ['0910', '0920', '0930', '0940'] },
  { code: '120', label: 'Uzoq muddatli kechiktirilgan xarajatlar', src: ['0950', '0960', '0990'] },
  { code: '130', label: "I bo'lim bo'yicha jami", sum: ['012', '022', '030', '090', '100', '110', '120'], bold: true },
  { code: '', label: 'II. Joriy aktivlar', section: true },
  { code: '140', label: 'Tovar-moddiy zaxiralar, jami', sum: ['150', '160', '170', '180'] },
  { code: '150', label: 'Ishlab chiqarish zaxiralari', src: ['10', '11', '15', '16'] },
  { code: '160', label: 'Tugallanmagan ishlab chiqarish', src: ['20', '21', '23', '25', '26', '27'] },
  { code: '170', label: 'Tayyor mahsulot', src: ['28'] },
  { code: '180', label: 'Tovarlar', src: ['29'] },
  { code: '190', label: 'Kelgusi davr xarajatlari', src: ['31'] },
  { code: '200', label: 'Kechiktirilgan xarajatlar', src: ['32'] },
  { code: '210', label: 'Debitorlar, jami', sum: ['220', '230', '240', '250', '260', '270', '280', '290', '300', '310'] },
  { code: '220', label: 'Xaridorlar va buyurtmachilarning qarzi', src: ['4010', '4020', '49'] },
  { code: '230', label: "Ajratilgan bo'linmalarning qarzi", src: ['4110'] },
  { code: '240', label: "Sho'ba va qaram xo'jalik jamiyatlarining qarzi", src: ['4120'] },
  { code: '250', label: "Xodimlarga berilgan bo'naklar", src: ['42'] },
  { code: '260', label: "Mol yetkazib beruvchilar va pudratchilarga berilgan bo'naklar", src: ['43'] },
  { code: '270', label: "Byudjetga soliqlar va yig'imlar bo'yicha bo'nak to'lovlari", src: ['44'] },
  { code: '280', label: "Maqsadli davlat jamg'armalari va sug'urtalar bo'yicha bo'nak to'lovlari", src: ['45'] },
  { code: '290', label: "Ta'sischilarning ustav kapitaliga ulushlar bo'yicha qarzi", src: ['46'] },
  { code: '300', label: "Xodimlarning boshqa operatsiyalar bo'yicha qarzi", src: ['47'] },
  { code: '310', label: 'Boshqa debitorlik qarzlari', src: ['48'] },
  { code: '320', label: "Pul mablag'lari, jami", sum: ['330', '340', '350', '360'] },
  { code: '330', label: "Kassadagi pul mablag'lari", src: ['50'] },
  { code: '340', label: "Hisob-kitob schyotidagi pul mablag'lari", src: ['51'] },
  { code: '350', label: "Chet el valyutasidagi pul mablag'lari", src: ['52'] },
  { code: '360', label: "Boshqa pul mablag'lari va ekvivalentlari", src: ['55', '56', '57'] },
  { code: '370', label: 'Qisqa muddatli investitsiyalar', src: ['58'] },
  { code: '380', label: 'Boshqa joriy aktivlar', src: ['59'] },
  { code: '390', label: "II bo'lim bo'yicha jami", sum: ['140', '190', '200', '210', '320', '370', '380'], bold: true },
  { code: '400', label: "Balans aktivi bo'yicha jami", sum: ['130', '390'], bold: true },
]

// Passiv satrlari: schyot qoldig'i (Кт), ya'ni −(Дт − Кт).
const LIAB_SPEC: Spec[] = [
  { code: '', label: 'PASSIV', section: true },
  { code: '', label: "I. O'z mablag'lari manbalari", section: true },
  { code: '410', label: 'Ustav kapitali', src: ['83'] },
  { code: '420', label: "Qo'shilgan kapital", src: ['84'] },
  { code: '430', label: 'Rezerv kapitali', src: ['85'] },
  { code: '440', label: 'Sotib olingan xususiy aksiyalar', src: ['86'] },
  { code: '450', label: 'Taqsimlanmagan foyda (qoplanmagan zarar)', src: ['87', '9'] },
  { code: '460', label: 'Maqsadli tushumlar', src: ['88'] },
  { code: '470', label: "Kelgusi davr xarajatlari va to'lovlari uchun zaxiralar", src: ['89'] },
  { code: '480', label: "I bo'lim bo'yicha jami", sum: ['410', '420', '430', '440', '450', '460', '470'], bold: true },
  { code: '', label: 'II. Majburiyatlar', section: true },
  { code: '490', label: 'Majburiyatlar, jami', sum: ['491', '600'], bold: true },
  { code: '491', label: 'Uzoq muddatli majburiyatlar, jami', sum: ['500', '510', '520', '530', '540', '550', '560', '570', '580', '590'] },
  { code: '500', label: 'Mol yetkazib beruvchilar va pudratchilarga uzoq muddatli qarz', src: ['70'] },
  { code: '510', label: "Ajratilgan bo'linmalarga uzoq muddatli qarz", src: ['7110'] },
  { code: '520', label: "Sho'ba va qaram xo'jalik jamiyatlariga uzoq muddatli qarz", src: ['7120'] },
  { code: '530', label: 'Uzoq muddatli kechiktirilgan daromadlar', src: ['7210', '7220', '7230'] },
  { code: '540', label: "Soliq va majburiy to'lovlar bo'yicha uzoq muddatli kechiktirilgan majburiyatlar", src: ['7240'] },
  { code: '550', label: 'Boshqa uzoq muddatli kechiktirilgan majburiyatlar', src: ['7250', '7290'] },
  { code: '560', label: "Xaridorlar va buyurtmachilardan olingan bo'naklar (uzoq muddatli)", src: ['73'] },
  { code: '570', label: 'Uzoq muddatli bank kreditlari', src: ['7810'] },
  { code: '580', label: 'Uzoq muddatli qarzlar', src: ['7820', '7830', '7840'] },
  { code: '590', label: 'Boshqa uzoq muddatli kreditorlik qarzlari', src: ['79'] },
  { code: '600', label: 'Joriy majburiyatlar, jami', sum: ['610', '620', '630', '640', '650', '660', '670', '680', '690', '700', '710', '720', '730', '740', '750', '760'] },
  { code: '610', label: 'Mol yetkazib beruvchilar va pudratchilarga qarz', src: ['60'] },
  { code: '620', label: "Ajratilgan bo'linmalarga qarz", src: ['6110'] },
  { code: '630', label: "Sho'ba va qaram xo'jalik jamiyatlariga qarz", src: ['6120'] },
  { code: '640', label: 'Kechiktirilgan daromadlar', src: ['6210', '6220', '6230'] },
  { code: '650', label: "Soliq va majburiy to'lovlar bo'yicha kechiktirilgan majburiyatlar", src: ['6240'] },
  { code: '660', label: 'Boshqa kechiktirilgan majburiyatlar', src: ['6250', '6290'] },
  { code: '670', label: "Olingan bo'naklar", src: ['63'] },
  { code: '680', label: "Byudjetga to'lovlar bo'yicha qarz", src: ['64'] },
  { code: '690', label: "Sug'urtalar bo'yicha qarz", src: ['6510'] },
  { code: '700', label: "Maqsadli davlat jamg'armalariga to'lovlar bo'yicha qarz", src: ['6520'] },
  { code: '710', label: "Ta'sischilarga bo'lgan qarzlar", src: ['66'] },
  { code: '720', label: "Mehnatga haq to'lash bo'yicha qarz", src: ['67'] },
  { code: '730', label: 'Qisqa muddatli bank kreditlari', src: ['6810'] },
  { code: '740', label: 'Qisqa muddatli qarzlar', src: ['6820', '6830', '6840'] },
  { code: '750', label: 'Uzoq muddatli majburiyatlarning joriy qismi', src: ['6950'] },
  { code: '760', label: 'Boshqa kreditorlik qarzlar', src: ['6910', '6920', '6930', '6940', '6960', '6970', '6990'] },
  { code: '770', label: "Balans passivi bo'yicha jami", sum: ['480', '490'], bold: true },
]

/** Satrlarni hisoblaydi: avval schyotdan olinadiganlar, keyin yig'indilar (ichma-ich bog'liqlik uchun bir necha marta). */
function evalSpec(specs: Spec[], value: (s: Spec) => Tiyin): Map<string, Tiyin> {
  const v = new Map<string, Tiyin>()
  for (const s of specs) if (s.src) v.set(s.code, value(s))
  for (let pass = 0; pass < 4; pass++)
    for (const s of specs)
      if (s.sum) v.set(s.code, s.sum.reduce((a, c) => a + (v.get(c) ?? 0), 0) - (s.minus ?? []).reduce((a, c) => a + (v.get(c) ?? 0), 0))
  for (const [k, x] of v) if (x === 0) v.set(k, 0) // "-0" ni olib tashlash
  return v
}

/**
 * Kontragentlar bo'yicha kengaytirilgan saldo: schyot qoldig'ini musbat (Дт) va manfiy (Кт)
 * qismlarga ajratadi. Masalan 6010 da oldindan to'langan summa (Дт) majburiyat emas, berilgan bo'nak.
 */
function splitByCounterparty(entries: Entry[], until: string, code: string): { debit: Tiyin; credit: Tiyin } {
  const m = new Map<string, Tiyin>()
  for (const e of entries) {
    if (e.date > until) continue
    if (e.debit === code) m.set(e.debitCp ?? '', (m.get(e.debitCp ?? '') ?? 0) + e.amount)
    if (e.credit === code) m.set(e.creditCp ?? '', (m.get(e.creditCp ?? '') ?? 0) - e.amount)
  }
  let debit = 0
  let credit = 0
  for (const v of m.values()) if (v > 0) debit += v
    else credit += v
  return { debit, credit }
}

export function balanceForm(entries: Entry[], p: Period): TaxForm {
  const cols = [dayBefore(p.from), p.to].map((until) => {
    const m = balancesAt(entries, until)
    const buyers = splitByCounterparty(entries, until, '4010') // Кт qismi: xaridorlardan olingan bo'nak
    const suppliers = splitByCounterparty(entries, until, '6010') // Дт qismi: yetkazib beruvchiga berilgan bo'nak
    const adjA: Record<string, Tiyin> = { '220': -buyers.credit, '260': suppliers.debit }
    const adjL: Record<string, Tiyin> = { '610': suppliers.debit, '670': -buyers.credit }
    return new Map([
      ...evalSpec(ASSET_SPEC, (s) => (s.neg ? -1 : 1) * sumBal(m, s.src!) + (adjA[s.code] ?? 0)),
      ...evalSpec(LIAB_SPEC, (s) => -sumBal(m, s.src!) + (adjL[s.code] ?? 0)),
    ])
  })
  return {
    id: 'balance',
    code: '1-shakl',
    title: 'Buxgalteriya balansi',
    columns: ['Hisobot davri boshiga', 'Hisobot davri oxiriga'],
    rows: [...ASSET_SPEC, ...LIAB_SPEC].map((s) => ({
      code: s.code,
      label: s.label,
      values: s.section ? [null, null] : cols.map((c) => c.get(s.code) ?? 0),
      source: srcText(s),
      bold: s.bold,
      section: s.section,
    })),
    checks: cols.map((c, i) => ({
      label: `${i === 0 ? 'Davr boshi' : 'Davr oxiri'}: aktiv (400) = passiv (770)`,
      ok: c.get('400') === c.get('770'),
    })),
  }
}

// ---------- 2-shakl: Moliyaviy natijalar to'g'risida hisobot ----------

/** Davr aylanmasi (yopish provodkalarisiz). income: Кт − Дт, aks holda Дт − Кт. */
function turnover(entries: Entry[], from: string, to: string, prefixes: string[], income: boolean): Tiyin {
  let s = 0
  for (const e of entries) {
    if (e.closing || e.date < from || e.date > to) continue
    if (match(e.credit, prefixes)) s += income ? e.amount : -e.amount
    if (match(e.debit, prefixes)) s += income ? -e.amount : e.amount
  }
  return s
}

const PL_SPEC: Spec[] = [
  { code: '010', label: 'Mahsulot (tovar, ish va xizmat)larni sotishdan sof tushum', src: ['90'], income: true },
  { code: '020', label: 'Sotilgan mahsulot (tovar, ish va xizmat)larning tannarxi', src: ['91'] },
  { code: '030', label: 'Mahsulot sotishning yalpi foydasi (zarari)', sum: ['010'], minus: ['020'], bold: true },
  { code: '040', label: 'Davr xarajatlari, jami', sum: ['050', '060', '070', '080'] },
  { code: '050', label: 'Sotish xarajatlari', src: ['9410'] },
  { code: '060', label: "Ma'muriy xarajatlar", src: ['9420'] },
  { code: '070', label: 'Boshqa operatsion xarajatlar', src: ['9430'] },
  { code: '080', label: 'Kelgusida soliq solinadigan bazadan chiqariladigan hisobot davri xarajatlari', src: ['9440'] },
  { code: '090', label: 'Asosiy faoliyatning boshqa daromadlari', src: ['93'], income: true },
  { code: '100', label: 'Asosiy faoliyatning foydasi (zarari)', sum: ['030', '090'], minus: ['040'], bold: true },
  { code: '110', label: 'Moliyaviy faoliyatning daromadlari, jami', sum: ['120', '130', '140', '150', '160'] },
  { code: '120', label: "Dividendlar ko'rinishidagi daromadlar", src: ['9520'], income: true },
  { code: '130', label: "Foizlar ko'rinishidagi daromadlar", src: ['9530'], income: true },
  { code: '140', label: 'Moliyaviy ijaradan daromadlar', src: ['9550'], income: true },
  { code: '150', label: 'Valyuta kursi farqidan daromadlar', src: ['9540'], income: true },
  { code: '160', label: 'Moliyaviy faoliyatning boshqa daromadlari', src: ['9510', '9560', '9590'], income: true },
  { code: '170', label: "Moliyaviy faoliyat bo'yicha xarajatlar, jami", sum: ['180', '190', '200', '210'] },
  { code: '180', label: "Foizlar ko'rinishidagi xarajatlar", src: ['9610'] },
  { code: '190', label: "Moliyaviy ijara bo'yicha foizlar ko'rinishidagi xarajatlar", src: ['9611'] },
  { code: '200', label: 'Valyuta kursi farqidan zararlar', src: ['9620'] },
  { code: '210', label: "Moliyaviy faoliyat bo'yicha boshqa xarajatlar", src: ['9630', '9690'] },
  { code: '220', label: "Umumxo'jalik faoliyatining foydasi (zarari)", sum: ['100', '110'], minus: ['170'], bold: true },
  { code: '230', label: 'Favqulodda foyda va zararlar', sum: ['231'], minus: ['232'] },
  { code: '231', label: 'Favqulodda vaziyatlardan foydalar', src: ['9710'], income: true },
  { code: '232', label: 'Favqulodda vaziyatlardan zararlar', src: ['9720'] },
  { code: '240', label: "Foyda solig'ini to'lagunga qadar foyda (zarar)", sum: ['220', '230'], bold: true },
  { code: '250', label: "Foyda solig'i", src: ['9810'] },
  { code: '260', label: "Foydadan boshqa soliqlar va yig'imlar", src: ['9820'] },
  { code: '270', label: 'Hisobot davrining sof foydasi (zarari)', sum: ['240'], minus: ['250', '260'], bold: true },
]

export function plForm(entries: Entry[], p: Period): TaxForm {
  const cols = [
    [shiftYear(p.from, -1), shiftYear(p.to, -1)],
    [p.from, p.to],
  ].map(([from, to]) => evalSpec(PL_SPEC, (s) => turnover(entries, from, to, s.src!, !!s.income)))
  return {
    id: 'pl',
    code: '2-shakl',
    title: "Moliyaviy natijalar to'g'risida hisobot",
    columns: ["O'tgan yilning shu davri", 'Hisobot davri'],
    rows: PL_SPEC.map((s) => ({ code: s.code, label: s.label, values: cols.map((c) => c.get(s.code) ?? 0), source: srcText(s), bold: s.bold })),
    checks: [],
  }
}

// ---------- QQS hisob-kitobi (asosiy ko'rsatkichlar) ----------

const inPeriod = (d: Doc, p: Period) => d.status === 'posted' && d.date >= p.from && d.date <= p.to

export function vatForm(docs: Doc[], p: Period): TaxForm {
  let taxable = 0
  let zero = 0
  let accrued = 0
  let input = 0
  for (const d of docs) {
    if (!inPeriod(d, p)) continue
    if (d.type === 'sale')
      for (const l of d.lines ?? []) {
        if (l.vatRate > 0) taxable += lineNet(l)
        else zero += lineNet(l)
        accrued += lineVat(l)
      }
    if (d.type === 'purchase') for (const l of d.lines ?? []) input += lineVat(l)
    if (d.type === 'assetIn' && d.asset) input += Math.round((d.asset.cost * d.asset.vatRate) / 100)
  }
  const pay = accrued - input
  return {
    id: 'vat',
    code: 'QQS',
    title: "Qo'shilgan qiymat solig'i hisob-kitobi",
    columns: ['Summa'],
    rows: [
      { code: '010', label: 'Tovar (ish, xizmat) realizatsiyasi aylanmasi, jami', values: [taxable + zero], source: '011+012', bold: true },
      { code: '011', label: 'shu jumladan 12% stavkada soliq solinadigan', values: [taxable], source: 'Realizatsiya hujjatlari' },
      { code: '012', label: 'nol (0%) stavkada yoki QQSsiz', values: [zero], source: 'Realizatsiya hujjatlari' },
      { code: '020', label: 'Hisoblangan QQS summasi', values: [accrued], source: 'Realizatsiya: QQS' },
      { code: '030', label: "Hisobga olinadigan QQS (xarid qilingan tovar, ish, xizmat va AV bo'yicha)", values: [input], source: 'Kirim va AV kirimi: QQS' },
      { code: '040', label: "Byudjetga to'lanadigan QQS", values: [Math.max(pay, 0)], source: '020−030', bold: true },
      { code: '050', label: "Kamaytirishga (keyingi davrga) o'tkaziladigan QQS", values: [Math.max(-pay, 0)], source: '030−020' },
    ],
    checks: [{ label: 'Hisoblangan QQS 12% stavkaga mos (011 × 12%)', ok: Math.abs(Math.round(taxable * 0.12) - accrued) <= 100 }],
  }
}

// ---------- JShDS va ijtimoiy soliq hisob-kitobi ----------

export function payrollForm(docs: Doc[], employees: Employee[], rates: Rates, p: Period): TaxForm {
  const pFrom = p.from.slice(0, 7)
  const pTo = p.to.slice(0, 7)
  const per = new Map<string, Tiyin>()
  for (const d of docs) {
    if (d.type !== 'payroll' || d.status !== 'posted') continue
    const month = d.period ?? d.date.slice(0, 7)
    if (month < pFrom || month > pTo) continue
    for (const l of d.payroll ?? []) per.set(l.employeeId, (per.get(l.employeeId) ?? 0) + l.gross)
  }
  const emp = new Map(employees.map((e) => [e.id, e]))
  const list = [...per].map(([id, gross]) => ({
    e: emp.get(id),
    gross,
    pit: Math.round((gross * rates.pit) / 100),
    social: Math.round((gross * rates.social) / 100),
  }))
  const gross = list.reduce((s, x) => s + x.gross, 0)
  const pit = list.reduce((s, x) => s + x.pit, 0)
  const social = list.reduce((s, x) => s + x.social, 0)
  return {
    id: 'payroll',
    code: 'JShDS',
    title: "Jismoniy shaxslardan olinadigan daromad solig'i va ijtimoiy soliq hisob-kitobi",
    columns: ['Summa'],
    rows: [
      { code: '010', label: 'Daromad olgan xodimlar soni', values: [list.length], count: true },
      { code: '020', label: 'Hisoblangan mehnat haqi (daromad), jami', values: [gross], source: 'Ish haqi hisoblash hujjatlari', bold: true },
      { code: '030', label: `Hisoblangan JShDS (${rates.pit}%)`, values: [pit], source: 'Дт 6710 Кт 6410' },
      { code: '040', label: `Hisoblangan ijtimoiy soliq (${rates.social}%)`, values: [social], source: 'Дт 94xx Кт 6520' },
      { code: '050', label: "Xodimlarga to'lanadigan summa (020−030)", values: [gross - pit], source: '020−030' },
    ],
    checks: [],
    appendix: {
      title: "Ilova: xodimlar bo'yicha",
      columns: ['F.I.Sh.', 'Lavozimi', 'Daromad', 'JShDS', 'Ijtimoiy soliq'],
      rows: list.map((x) => [x.e?.name ?? "Noma'lum xodim", x.e?.position ?? '', x.gross, x.pit, x.social]),
      money: [false, false, true, true, true],
    },
  }
}

// ---------- davrlar ----------

const pad = (n: number) => String(n).padStart(2, '0')
const lastDay = (y: number, m: number) => new Date(y, m, 0).getDate()

/** Oylik davr (QQS, JShDS uchun). */
export function monthPeriod(year: number, month: number): Period {
  return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(lastDay(year, month))}`, label: `${year}-yil ${month}-oy` }
}

/** Yil boshidan o'suvchi davr: chorak (1-4) yoki yil (0). Balans va 2-shakl uchun. */
export function cumulativePeriod(year: number, quarter: number): Period {
  const m = quarter === 0 ? 12 : quarter * 3
  return {
    from: `${year}-01-01`,
    to: `${year}-${pad(m)}-${pad(lastDay(year, m))}`,
    label: quarter === 0 ? `${year}-yil` : `${year}-yil ${quarter}-chorak`,
  }
}
