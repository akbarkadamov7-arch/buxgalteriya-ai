// Hisobvaraqlar rejasi: 21-sonli BHMS (to'liq, 337 ta schyot), bhms21.ts dan.
// Provodka faqat subschyotlarga yoziladi (masalan 2910), guruh schyotlariga (2900) emas.
// Balansdan tashqari schyotlar (001-016) ikki tomonlama provodkada ishlatilmaydi.

import { BHMS21, CHAPTERS } from './bhms21'

export type AccountType = 'A' | 'KA' | 'P' | 'KP' | 'T' | 'BT'
export type Analytics = 'counterparty' | 'item'

export interface Account {
  code: string
  name: string
  type: AccountType
  /** Guruh schyoti (xx00): unga provodka yozilmaydi, faqat jamlanadi. */
  group: boolean
  /** Subschyotning guruhi, masalan 2910 -> 2900. */
  parent?: string
  chapter: string
  section: string
  analytics?: Analytics
}

export const TYPE_LABEL: Record<AccountType, string> = {
  A: 'Aktiv',
  KA: 'Kontraktiv',
  P: 'Passiv',
  KP: 'Kontrpassiv',
  T: 'Tranzit',
  BT: 'Balansdan tashqari',
}

/** Kontragentlar kesimida yuritiladigan hisob-kitob schyotlari. */
const COUNTERPARTY = new Set([
  '0910', '0920', '0940', '4010', '4020', '4110', '4120', '4310', '4320', '4330', '4860', '4890',
  '6010', '6020', '6110', '6120', '6310', '6390', '6960', '6990', '7010', '7020', '7110', '7120', '7310', '7920',
])
/** Tovarlar kesimida yuritiladigan schyotlar (ombor). */
const ITEM = new Set(['2910'])

const isGroupCode = (code: string) => code.length === 4 && code.endsWith('00')

export const CHART: Account[] = BHMS21.map(([code, name, type, ch, section]) => ({
  code,
  name,
  type,
  group: isGroupCode(code),
  parent: code.length === 4 && !isGroupCode(code) ? `${code.slice(0, 2)}00` : undefined,
  chapter: CHAPTERS[ch],
  section,
  analytics: COUNTERPARTY.has(code) ? 'counterparty' : ITEM.has(code) ? 'item' : undefined,
}))

/** Provodka yoziladigan schyotlar: subschyotlar, balansdan tashqari emas. */
export const ACCOUNTS: Account[] = CHART.filter((a) => !a.group && a.type !== 'BT')

const BY_CODE = new Map(CHART.map((a) => [a.code, a]))

export const getAccount = (code: string): Account | undefined => BY_CODE.get(code)
export const accountName = (code: string): string => BY_CODE.get(code)?.name ?? code
export const hasCounterparty = (code: string): boolean => BY_CODE.get(code)?.analytics === 'counterparty'
export const isPostable = (code: string): boolean => {
  const a = BY_CODE.get(code)
  return !!a && !a.group && a.type !== 'BT'
}

/** Tanlash ro'yxatlari uchun: guruh -> uning subschyotlari. */
export function accountGroups(filter: (a: Account) => boolean = () => true): { group: Account; items: Account[] }[] {
  const out: { group: Account; items: Account[] }[] = []
  for (const g of CHART.filter((a) => a.group)) {
    const items = ACCOUNTS.filter((a) => a.parent === g.code && filter(a))
    if (items.length) out.push({ group: g, items })
  }
  return out
}

/** Asosiy vosita schyoti -> eskirish schyoti (0150 -> 0250). Yer (0110) eskirmaydi. */
export function depreciationAccount(assetAccount: string): string | undefined {
  if (assetAccount === '0110' || !assetAccount.startsWith('01')) return undefined
  const dep = `02${assetAccount.slice(2)}`
  return isPostable(dep) && dep !== '0299' ? dep : '0290'
}

/** Asosiy vosita kirimida tanlanadigan schyotlar (0110-0190). */
export const ASSET_ACCOUNTS = ACCOUNTS.filter((a) => a.parent === '0100' && a.code !== '0199')

/** Tovarlar ombori schyoti. */
export const STOCK_ACCOUNT = '2910'
