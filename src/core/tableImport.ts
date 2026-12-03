// Jadval ko'rinishidagi bank ko'chirmasi (Excel .xlsx yoki CSV) uchun:
// sarlavha qatorini va ustunlarni avtomatik aniqlash, so'ng qatorlarni BankRow ga aylantirish.
// Foydalanuvchi aniqlangan ustunlarni o'zgartirishi mumkin, shuning uchun hammasi sof funksiya.

import type { BankRow } from './bankImport'
import type { Tiyin } from './engine'

export type Cell = string | number | boolean | Date | null | undefined
export type Sheet = Cell[][]

export type Role = 'date' | 'docNo' | 'name' | 'inn' | 'inflow' | 'outflow' | 'amount' | 'purpose'
export type Mapping = Partial<Record<Role, number>>

export const ROLE_LABEL: Record<Role, string> = {
  date: 'Sana',
  docNo: 'Hujjat raqami',
  name: 'Kontragent nomi',
  inn: 'Kontragent STIR',
  inflow: 'Kirim (kredit)',
  outflow: 'Chiqim (debet)',
  amount: 'Summa (+/− bitta ustunda)',
  purpose: "To'lov maqsadi",
}

export const ROLES: Role[] = ['date', 'docNo', 'name', 'inn', 'inflow', 'outflow', 'amount', 'purpose']

// Kalit so'zlar: rus, o'zbek (lotin va kirill) va ingliz bank ko'chirmalaridan.
// Avval aniqroq so'zlar keladi: "дата документа" "дата обработки"dan ustun.
const KEYWORDS: Record<Role, { words: string[]; avoid?: string[] }> = {
  date: { words: ['дата документа', 'дата операции', 'дата', 'sana', 'сана', 'date'], avoid: ['обработки', 'изготовления'] },
  docNo: { words: ['№ док', 'номер док', 'hujjat №', 'hujjat raqami', '№ документа', 'doc no', 'document'], avoid: ['пп', 'счёт', 'счет'] },
  name: { words: ['наименование', 'контрагент', 'корреспондент', 'получатель', 'плательщик', 'nomi', 'kontragent', 'номи', 'name', 'counterparty'] },
  inn: { words: ['инн', 'stir', 'стир', 'inn', 'tin'] },
  inflow: { words: ['обороты по кредиту', 'кредит', 'kredit', 'kirim', 'кирим', 'приход', 'поступлен', 'credit', 'income'] },
  outflow: { words: ['обороты по дебету', 'дебет', 'debet', 'chiqim', 'чиқим', 'расход', 'списан', 'debit', 'expense'] },
  amount: { words: ['сумма', 'summa', 'сумма операции', 'amount'] },
  purpose: { words: ['назначение', 'maqsad', 'мақсад', 'izoh', 'описание', 'детали', 'purpose', 'description', 'details'] },
}

export const norm = (c: Cell): string =>
  c == null || c instanceof Date ? '' : String(c).replace(/\s+/g, ' ').trim().toLowerCase()

function score(role: Role, text: string): number {
  if (!text) return 0
  const k = KEYWORDS[role]
  if (k.avoid?.some((a) => text.includes(a))) return 0
  const i = k.words.findIndex((w) => text.includes(w))
  return i < 0 ? 0 : 100 - i // ro'yxatda oldinroq turgan so'z kuchliroq
}

/** Eng ko'p kalit so'z uchragan qator sarlavha hisoblanadi (birinchi 40 qatordan). -1: topilmadi. */
export function detectHeaderRow(sheet: Sheet): number {
  let best = -1
  let bestHits = 1
  sheet.slice(0, 40).forEach((row, i) => {
    const hits = row.filter((c) => ROLES.some((r) => score(r, norm(c)) > 0)).length
    if (hits > bestHits) {
      best = i
      bestHits = hits
    }
  })
  return best
}

/** Sarlavha bo'yicha har bir rol uchun eng mos ustunni tanlaydi; bitta ustun bitta rolga beriladi. */
export function autoMap(header: Cell[]): Mapping {
  const pairs: { role: Role; col: number; s: number }[] = []
  header.forEach((c, col) => {
    const t = norm(c)
    for (const role of ROLES) {
      const s = score(role, t)
      if (s > 0) pairs.push({ role, col, s })
    }
  })
  pairs.sort((a, b) => b.s - a.s)
  const map: Mapping = {}
  const used = new Set<number>()
  for (const p of pairs) {
    if (map[p.role] !== undefined || used.has(p.col)) continue
    map[p.role] = p.col
    used.add(p.col)
  }
  // Alohida kirim/chiqim ustunlari bo'lsa, "summa" ustuni kerak emas.
  if (map.inflow !== undefined && map.outflow !== undefined) delete map.amount
  return map
}

const z = (n: number) => String(n).padStart(2, '0')

/** Excel sanasi: Date obyekti, "dd.mm.yyyy", "dd/mm/yyyy", "yyyy-mm-dd" yoki Excel seriya raqami. */
export function toIsoDate(c: Cell): string {
  if (c instanceof Date && !isNaN(c.getTime())) return `${c.getFullYear()}-${z(c.getMonth() + 1)}-${z(c.getDate())}`
  if (typeof c === 'number' && c > 20000 && c < 80000) {
    const d = new Date(Math.round((c - 25569) * 86400 * 1000))
    return `${d.getUTCFullYear()}-${z(d.getUTCMonth() + 1)}-${z(d.getUTCDate())}`
  }
  const s = String(c ?? '').trim()
  let m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/)
  if (m) return `${m[3]}-${z(+m[2])}-${z(+m[1])}`
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[1]}-${m[2]}-${m[3]}` : ''
}

/** Summa so'mda (son yoki "1 000,50" / "1,234,567.89" matn) -> tiyin. */
export function toTiyin(c: Cell): Tiyin {
  if (typeof c === 'number') return Math.round(c * 100)
  const s = String(c ?? '')
    .replace(/[\s ]/g, '')
    .replace(/[^\d,.-]/g, '')
  if (!s) return 0
  const normalized = s.includes('.') && s.includes(',') ? s.replace(/,/g, '') : s.replace(',', '.')
  const n = parseFloat(normalized)
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}

export const cellText = (c: Cell) => (c == null ? '' : c instanceof Date ? toIsoDate(c) : String(c).replace(/\s+/g, ' ').trim())

export interface TableResult {
  rows: (BankRow & { sourceRow: number })[]
  skipped: { sourceRow: number; reason: string }[]
  fileTotals?: { inflow: Tiyin; outflow: Tiyin; sourceRow: number }
}

/** Sarlavhadan keyingi qatorlarni bank operatsiyalariga aylantiradi. */
export function convertRows(sheet: Sheet, headerRow: number, map: Mapping): TableResult {
  const rows: TableResult['rows'] = []
  const skipped: TableResult['skipped'] = []
  let fileTotals: TableResult['fileTotals']
  const get = (row: Cell[], role: Role) => (map[role] === undefined ? undefined : row[map[role]!])

  for (let i = headerRow + 1; i < sheet.length; i++) {
    const row = sheet[i] ?? []
    if (row.every((c) => norm(c) === '' && !(c instanceof Date) && typeof c !== 'number')) continue
    const date = toIsoDate(get(row, 'date'))
    if (!date) {
      // Jami qatori: fayldagi summa bilan solishtirish uchun eslab qolamiz.
      if (row.some((c) => /итого|всего|jami|жами|total/.test(norm(c)))) {
        fileTotals = { inflow: Math.abs(toTiyin(get(row, 'inflow'))), outflow: Math.abs(toTiyin(get(row, 'outflow'))), sourceRow: i }
      } else if (row.filter((c) => cellText(c)).length > 1) {
        skipped.push({ sourceRow: i, reason: 'Sana topilmadi' })
      }
      continue
    }
    let inflow = 0
    let outflow = 0
    if (map.inflow !== undefined || map.outflow !== undefined) {
      inflow = Math.abs(toTiyin(get(row, 'inflow')))
      outflow = Math.abs(toTiyin(get(row, 'outflow')))
    } else {
      const v = toTiyin(get(row, 'amount'))
      if (v > 0) inflow = v
      else outflow = -v
    }
    if (inflow === 0 && outflow === 0) {
      skipped.push({ sourceRow: i, reason: "Summa yo'q" })
      continue
    }
    const base = {
      sourceRow: i,
      date,
      number: cellText(get(row, 'docNo')),
      inn: cellText(get(row, 'inn')).replace(/\D/g, ''),
      name: cellText(get(row, 'name')),
      purpose: cellText(get(row, 'purpose')),
    }
    // Bitta qatorda ham kirim, ham chiqim bo'lsa, ikkita operatsiya bo'ladi.
    if (inflow) rows.push({ ...base, amount: inflow, direction: 'in' })
    if (outflow) rows.push({ ...base, amount: outflow, direction: 'out' })
  }
  return { rows, skipped, fileTotals }
}

/** Sarlavhadan yuqoridagi matnli qatorlar: hisob raqami, nomi, davr va h.k. (ko'rsatish uchun). */
export function sheetInfo(sheet: Sheet, headerRow: number): string[] {
  return sheet
    .slice(0, Math.max(headerRow, 0))
    .map((r) => r.map(cellText).filter(Boolean).join('  ·  '))
    .filter(Boolean)
}

/** CSV/TSV matnni jadvalga aylantiradi (qo'shtirnoq ichidagi ajratkichlar hisobga olinadi). */
export function parseDelimited(src: string): Sheet {
  const lines = src.replace(/^﻿/, '').split(/\r?\n/)
  const first = lines.find((l) => l.trim()) ?? ''
  const delim = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0]
  return lines
    .filter((l) => l.trim())
    .map((line) => {
      const out: string[] = []
      let cur = ''
      let q = false
      for (let i = 0; i < line.length; i++) {
        const ch = line[i]
        if (ch === '"') {
          if (q && line[i + 1] === '"') {
            cur += '"'
            i++
          } else q = !q
        } else if (ch === delim && !q) {
          out.push(cur)
          cur = ''
        } else cur += ch
      }
      out.push(cur)
      return out.map((c) => c.trim())
    })
}

export const colName = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : colName(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26)))
