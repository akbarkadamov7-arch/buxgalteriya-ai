import { useEffect, useState, type ReactNode } from 'react'
import {
  IconArrowsExchange,
  IconBell,
  IconBook,
  IconBox,
  IconBuildingStore,
  IconBuildingWarehouse,
  IconPlus,
  IconChartBar,
  IconDeviceDesktop,
  IconFileText,
  IconHome,
  IconReceiptTax,
  IconRefresh,
  IconSearch,
  IconSend,
  IconSettings,
  IconUsers,
  IconWallet,
} from '@tabler/icons-react'
import { DOC_TYPES, type DocType, type TaxKind } from './core/engine'
import { useStore } from './store'
import { Button, Empty, ToastHost, go } from './ui'
import { CompaniesPage, CompanyModal, initials } from './pages/Companies'
import { DocEditor, DocumentsPage, type DocInit } from './pages/Documents'
import { Catalogs } from './pages/Catalogs'
import { Reports, type ReportTab } from './pages/Reports'
import { Dashboard } from './pages/Dashboard'
import { BankPage } from './pages/Bank'
import { AutomationPage } from './pages/Automation'
import { TaxesPage } from './pages/Taxes'
import { TaxReportsPage } from './pages/TaxReports'
import { StaffPage } from './pages/Staff'
import { AssetsPage, WarehousePage } from './pages/Assets'
import { JournalPage } from './pages/Journal'
import { SettingsPage } from './pages/Settings'

function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash.slice(1) || '/')
  useEffect(() => {
    const on = () => {
      setHash(window.location.hash.slice(1) || '/')
      document.getElementById('main')?.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

interface NavItem {
  path: string
  label: string
  icon: ReactNode
}

const NAV: NavItem[] = [
  { path: '/', label: 'Bosh sahifa', icon: <IconHome size={20} stroke={1.6} /> },
  { path: '/bank', label: 'Kassa va Bank', icon: <IconWallet size={20} stroke={1.6} /> },
  { path: '/hujjatlar', label: 'Hujjatlar', icon: <IconFileText size={20} stroke={1.6} /> },
  { path: '/tranzaksiyalar', label: 'Tranzaksiyalar', icon: <IconArrowsExchange size={20} stroke={1.6} /> },
  { path: '/ombor', label: 'Ombor', icon: <IconBuildingWarehouse size={20} stroke={1.6} /> },
  { path: '/av', label: 'Asosiy vositalar', icon: <IconDeviceDesktop size={20} stroke={1.6} /> },
  { path: '/avtomatlashtirish', label: 'Avtomatlashtirish', icon: <IconRefresh size={20} stroke={1.6} /> },
  { path: '/soliqlar', label: 'Soliqlar', icon: <IconReceiptTax size={20} stroke={1.6} /> },
  { path: '/hisobot-topshirish', label: 'Hisobot topshirish', icon: <IconSend size={20} stroke={1.6} /> },
  { path: '/xodimlar', label: 'Xodimlar', icon: <IconUsers size={20} stroke={1.6} /> },
  { path: '/hisobot', label: 'Hisobotlar', icon: <IconChartBar size={20} stroke={1.6} /> },
  { path: '/malumot', label: "Ma'lumotnomalar", icon: <IconBook size={20} stroke={1.6} /> },
  { path: '/firmalar', label: 'Firmalar', icon: <IconBuildingStore size={20} stroke={1.6} /> },
  { path: '/sozlama', label: 'Sozlamalar', icon: <IconSettings size={20} stroke={1.6} /> },
]

function sectionOf(page: string | undefined, docType?: DocType): string {
  if (docType) {
    const g = DOC_TYPES[docType].group
    if (g === 'money') return '/bank'
    if (g === 'stock') return '/ombor'
    if (g === 'asset') return '/av'
    if (g === 'payroll') return '/xodimlar'
    return '/hujjatlar'
  }
  if (page === 'qidiruv') return '/hujjatlar'
  return '/' + (page ?? '')
}

export default function App() {
  const hash = useHash()
  const { state, ledger, companies, switchCompany, revision } = useStore()
  const [pathPart, queryPart = ''] = hash.split('?')
  const [, page, arg] = pathPart.split('/')
  const params = new URLSearchParams(queryPart)
  const query = params.get('q') ?? ''

  const docType: DocType | undefined =
    page === 'hujjat' ? state.docs.find((d) => d.id === arg)?.type : page === 'yangi' && arg in DOC_TYPES ? (arg as DocType) : undefined
  const active = sectionOf(page, docType)
  const [newCompany, setNewCompany] = useState(false)
  const alerts = state.docs.filter((d) => d.status === 'draft').length + ledger.notices.length
  const activeRules = state.rules.filter((r) => r.enabled).length

  let content: ReactNode
  switch (page) {
    case '':
    case undefined:
      content = <Dashboard />
      break
    case 'bank':
      content = <BankPage />
      break
    case 'hujjatlar':
      content = <DocumentsPage />
      break
    case 'qidiruv':
      content = <DocumentsPage key={query} query={query} />
      break
    case 'tranzaksiyalar':
      content = <JournalPage />
      break
    case 'ombor':
      content = <WarehousePage />
      break
    case 'av':
      content = <AssetsPage />
      break
    case 'avtomatlashtirish':
      content = <AutomationPage />
      break
    case 'soliqlar':
      content = <TaxesPage />
      break
    case 'hisobot-topshirish':
      content = <TaxReportsPage />
      break
    case 'xodimlar':
      content = <StaffPage />
      break
    case 'hujjat':
      content = <DocEditor key={arg} id={arg} />
      break
    case 'yangi': {
      const init: DocInit = {}
      if (params.get('corr')) init.corrAccount = params.get('corr')!
      if (params.get('tax')) init.taxKind = params.get('tax') as TaxKind
      if (params.get('amount')) init.amount = Number(params.get('amount')) || 0
      content = arg in DOC_TYPES ? <DocEditor key={hash} newType={arg as DocType} init={init} /> : <NotFound />
      break
    }
    case 'hisobot': {
      const tab = (arg === 'qarz' ? 'debts' : arg) as ReportTab | undefined
      content = <Reports key={arg ?? 'all'} initialTab={tab} />
      break
    }
    case 'malumot':
      content = <Catalogs />
      break
    case 'firmalar':
      content = <CompaniesPage />
      break
    case 'sozlama':
      content = <SettingsPage key={state.id} />
      break
    default:
      content = <NotFound />
  }

  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 flex-col bg-[var(--side)] text-[var(--side-ink)] lg:flex">
        <a href="#/" className="flex items-center gap-2.5 px-5 pt-5 pb-4 text-[22px] font-semibold tracking-tight text-white" aria-label="Buxgalter.AI bosh sahifa">
          <Logo />
          <span>
            Buxgalter<span className="text-[#60a5fa]">.AI</span>
          </span>
        </a>
        <div className="px-4 pb-3">
          <label className="sr-only" htmlFor="company">
            Tashkilot
          </label>
          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#fbbf24] text-[#0f1f3d]" aria-hidden="true">
              <IconBox size={16} />
            </span>
            <select
              id="company"
              value={state.id}
              onChange={(e) => (e.target.value === '__new' ? setNewCompany(true) : switchCompany(e.target.value))}
              className="min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 text-[13px] text-white focus:shadow-none"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id} className="text-black">
                  {c.name}
                </option>
              ))}
              <option value="__new" className="text-black">
                + Yangi firma qo'shish
              </option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => setNewCompany(true)}
            className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/20 py-1.5 text-[13px] text-[var(--side-ink)] transition-colors duration-150 hover:border-white/40 hover:bg-white/5 hover:text-white"
          >
            <IconPlus size={15} /> Yangi firma
          </button>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-3" aria-label="Asosiy bo'limlar">
          {NAV.map((n) => (
            <a
              key={n.path}
              href={`#${n.path}`}
              aria-current={active === n.path ? 'page' : undefined}
              className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-all duration-200 ${
                active === n.path ? 'bg-[var(--side-2)] font-medium text-white' : 'hover:translate-x-0.5 hover:bg-white/5 hover:text-white'
              }`}
            >
              {active === n.path && <span className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-[#60a5fa]" aria-hidden="true" />}
              {n.icon}
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-3 border-t border-white/10 px-5 py-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--side-2)] text-[13px] font-semibold text-white" aria-hidden="true">
            {initials(state.company.name)}
          </span>
          <div className="min-w-0 text-[13px]">
            <div className="truncate font-medium text-white">{state.company.name}</div>
            <div className="text-xs">STIR {state.company.inn}</div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="z-10 border-b border-[var(--line)] bg-[var(--panel)]">
          <div className="flex items-center gap-3 px-5 py-3 lg:px-8">
            <form
              className="relative w-full max-w-md"
              role="search"
              onSubmit={(e) => {
                e.preventDefault()
                const q = new FormData(e.currentTarget).get('q')?.toString().trim()
                if (q) go(`/qidiruv?q=${encodeURIComponent(q)}`)
              }}
            >
              <IconSearch size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-3)]" aria-hidden="true" />
              <input
                name="q"
                defaultValue={query}
                key={query}
                aria-label="Hujjatlarni qidirish"
                placeholder="Qidirish..."
                className="border-transparent bg-[var(--hover)] focus:border-[var(--primary)] focus:bg-[var(--panel)]"
                style={{ paddingLeft: 40 }}
              />
            </form>
            <a
              href="#/"
              className="relative ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--line)] text-[var(--ink-2)] hover:bg-[var(--hover)]"
              aria-label={alerts ? `${alerts} ta bildirishnoma` : 'Bildirishnomalar yo\'q'}
            >
              <IconBell size={20} stroke={1.6} />
              {alerts > 0 && <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-[var(--bad)]" aria-hidden="true" />}
            </a>
            <a href="#/avtomatlashtirish" className="hidden shrink-0 items-center gap-2 rounded-xl bg-[var(--ok-bg)] px-3.5 py-2 text-[14px] text-[var(--ink)] sm:flex">
              <span className={`h-2.5 w-2.5 rounded-full ${activeRules ? 'live-dot bg-[var(--ok)]' : 'bg-[var(--line-strong)]'}`} aria-hidden="true" />
              Avtomatika: <span className="font-medium text-[var(--ok)]">{activeRules ? `${activeRules} qoida faol` : "o'chiq"}</span>
            </a>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden" aria-label="Bo'limlar">
            {NAV.map((n) => (
              <a
                key={n.path}
                href={`#${n.path}`}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] ${
                  active === n.path ? 'bg-[var(--accent-bg)] font-medium text-[var(--accent)]' : 'text-[var(--ink-2)]'
                }`}
              >
                {n.label}
              </a>
            ))}
          </nav>
        </header>
        <main id="main" className="flex-1 overflow-y-auto">
          {/* Kompaniya almashsa yoki ma'lumot tiklansa, sahifalardagi ichki holat (qoralama, tanlov) yangidan boshlanadi. */}
          <div key={`${state.id}:${revision}:${pathPart}`} className="anim-page mx-auto max-w-[1400px] px-5 py-6 lg:px-8">
            {content}
          </div>
        </main>
      </div>
      {newCompany && <CompanyModal onClose={() => setNewCompany(false)} />}
      <ToastHost />
    </div>
  )
}

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#2563eb" />
      <path d="M10 8h7.5a4.5 4.5 0 0 1 1.9 8.6A4.8 4.8 0 0 1 18 26h-8V8Zm3.4 3v4.6h3.8a2.3 2.3 0 0 0 0-4.6h-3.8Zm0 7.6V23h4.4a2.2 2.2 0 0 0 0-4.4h-4.4Z" fill="#fff" />
    </svg>
  )
}

function NotFound() {
  return <Empty title="Sahifa topilmadi" text="Manzil noto'g'ri bo'lishi mumkin." action={<Button onClick={() => go('/')}>Bosh sahifaga</Button>} />
}
