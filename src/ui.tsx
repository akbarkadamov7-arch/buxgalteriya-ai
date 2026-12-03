import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { IconCircleCheck, IconAlertTriangle, IconX } from '@tabler/icons-react'
import { accountGroups } from './core/accounts'

/** BHMS 21 subschyotlari guruhlar bo'yicha (<optgroup>): "2900 · Tovarlar" ostida 2910, 2920... */
export function AccountOptions({ exclude = [] }: { exclude?: string[] }) {
  return (
    <>
      {accountGroups((a) => !exclude.includes(a.code)).map(({ group, items }) => (
        <optgroup key={group.code} label={`${group.code} · ${group.name}`}>
          {items.map((a) => (
            <option key={a.code} value={a.code}>
              {a.code} · {a.name}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  )
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Raqam 0 dan qiymatigacha silliq sanab chiqadi (KPI kartalar uchun). */
export function CountUp({ value, format, duration = 700 }: { value: number; format: (n: number) => string; duration?: number }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? value : 0))
  const from = useRef(0)
  useEffect(() => {
    if (reducedMotion()) {
      setShown(value)
      return
    }
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(Math.round(a + (value - a) * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return <>{format(shown)}</>
}

// ---------- Xabarlar (toast) ----------

type ToastTone = 'ok' | 'bad'
interface ToastMsg {
  id: number
  tone: ToastTone
  text: string
}

export function toast(text: string, tone: ToastTone = 'ok') {
  window.dispatchEvent(new CustomEvent('bux-toast', { detail: { text, tone } }))
}

export function ToastHost() {
  const [items, setItems] = useState<ToastMsg[]>([])
  useEffect(() => {
    let n = 0
    const on = (e: Event) => {
      const { text, tone } = (e as CustomEvent<{ text: string; tone: ToastTone }>).detail
      const id = ++n
      setItems((xs) => [...xs, { id, text, tone }])
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 3200)
    }
    window.addEventListener('bux-toast', on)
    return () => window.removeEventListener('bux-toast', on)
  }, [])
  return (
    <div className="no-print pointer-events-none fixed right-5 bottom-5 z-50 flex flex-col gap-2" role="status" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          className={`anim-toast pointer-events-auto flex items-center gap-2 rounded-xl px-4 py-3 text-[13px] font-medium shadow-lg ${
            t.tone === 'ok' ? 'bg-[var(--side)] text-white' : 'bg-[var(--bad)] text-white'
          }`}
        >
          {t.tone === 'ok' ? <IconCircleCheck size={18} className="text-[#4ade80]" /> : <IconAlertTriangle size={18} />}
          {t.text}
        </div>
      ))}
    </div>
  )
}

// ---------- Modal oyna ----------

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  // onClose har renderda yangi bo'lishi mumkin: ref orqali olinadi, aks holda effekt qayta ishlab fokusni sakratadi.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    box.current?.querySelector<HTMLElement>('input, select, textarea')?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      prev?.focus()
    }
  }, [])
  return (
    <div className="anim-backdrop fixed inset-0 z-40 grid place-items-center bg-[rgba(15,23,42,0.45)] p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} className={`anim-modal max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-[var(--panel)] shadow-2xl ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
        <div className="flex items-center justify-between border-b border-[var(--line)] px-6 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Yopish" className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--hover)]">
            <IconX size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-[var(--line)] bg-[var(--head)] px-6 py-3">{footer}</div>}
      </div>
    </div>
  )
}
import { fmtMoney, fmtShort, parseMoney, type Tiyin } from './core/engine'

export function go(path: string) {
  window.location.hash = path
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }

export function Button({ variant = 'secondary', className = '', ...rest }: BtnProps) {
  const base =
    'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50'
  const styles = {
    primary: 'bg-[var(--primary)] text-[var(--primary-ink)] hover:bg-[var(--primary-hover)] shadow-sm',
    secondary: 'border border-[var(--line)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--hover)] hover:border-[var(--line-strong)]',
    ghost: 'text-[var(--ink-2)] hover:bg-[var(--hover)]',
    danger: 'text-[var(--bad)] hover:bg-[var(--bad-bg)]',
  }[variant]
  return <button type="button" className={`${base} ${styles} ${className}`} {...rest} />
}

export function Card({ children, className = '', title, action }: { children: ReactNode; className?: string; title?: string; action?: ReactNode }) {
  return (
    <section className={`rounded-2xl border border-[var(--line)] bg-[var(--panel)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export type Tone = 'neutral' | 'ok' | 'warn' | 'bad' | 'accent' | 'violet'

const TONE: Record<Tone, string> = {
  neutral: 'bg-[var(--hover)] text-[var(--ink-2)]',
  ok: 'bg-[var(--ok-bg)] text-[var(--ok)]',
  warn: 'bg-[var(--warn-bg)] text-[var(--warn)]',
  bad: 'bg-[var(--bad-bg)] text-[var(--bad)]',
  accent: 'bg-[var(--accent-bg)] text-[var(--accent)]',
  violet: 'bg-[var(--violet-bg)] text-[var(--violet)]',
}

export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-0.5 text-xs font-medium ${TONE[tone]}`}>{children}</span>
}

/** Namunadagi ko'rsatkich kartasi: sarlavha, katta qiymat, o'ng tomonda rangli ikonka. */
export function Kpi({
  label,
  value,
  icon,
  tone = 'accent',
  foot,
  onClick,
}: {
  label: string
  value: ReactNode
  icon: ReactNode
  tone?: Tone
  foot?: ReactNode
  onClick?: () => void
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`lift rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${
        onClick ? 'cursor-pointer hover:border-[var(--line-strong)]' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-[13px] text-[var(--ink-2)]">{label}</div>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${TONE[tone]}`} aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className="mt-1 truncate text-2xl font-semibold tracking-tight">{value}</div>
      {foot && <div className="mt-1.5 text-xs text-[var(--ink-3)]">{foot}</div>}
    </Tag>
  )
}

export function Field({ label, children, className = '', hint }: { label: string; children: ReactNode; className?: string; hint?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-[var(--ink-2)]">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-[var(--ink-3)]">{hint}</span>}
    </label>
  )
}

export function MoneyInput({ value, onChange, placeholder, ariaLabel }: { value: Tiyin; onChange: (v: Tiyin) => void; placeholder?: string; ariaLabel?: string }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <input
      inputMode="decimal"
      className="num"
      aria-label={ariaLabel}
      placeholder={placeholder ?? '0,00'}
      value={text ?? (value ? fmtMoney(value) : '')}
      onFocus={() => setText(value ? String(value / 100).replace('.', ',') : '')}
      onChange={(e) => {
        setText(e.target.value)
        onChange(parseMoney(e.target.value))
      }}
      onBlur={() => setText(null)}
    />
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer items-center rounded-full px-1 text-[11px] font-semibold transition-colors duration-200 ${
        checked ? 'bg-[var(--ok)] text-white' : 'bg-[var(--line-strong)] text-[var(--ink-2)]'
      }`}
    >
      <span className={`absolute ${checked ? 'left-2' : 'right-2'}`}>{checked ? 'ON' : 'OFF'}</span>
      <span className={`h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${checked ? 'translate-x-7' : 'translate-x-0'}`} />
    </button>
  )
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight">{title}</h1>
        {sub && <p className="mt-0.5 text-[13px] text-[var(--ink-3)]">{sub}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="text-[15px] font-medium">{title}</div>
      <p className="mt-1 max-w-sm text-[13px] text-[var(--ink-3)]">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: [T, string][] }) {
  return (
    <div role="tablist" className="no-print mb-4 flex gap-1 overflow-x-auto border-b border-[var(--line)]">
      {tabs.map(([k, label]) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={value === k}
          onClick={() => onChange(k)}
          className={`-mb-px cursor-pointer whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[14px] transition-colors duration-150 ${
            value === k ? 'border-[var(--primary)] font-medium text-[var(--ink)]' : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink)]'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** Jadval: sarlavha fonli, satrlar ingichka chiziqli. */
export const table = 'w-full text-[13px]'
export const th = 'bg-[var(--head)] px-3 py-2.5 text-left text-xs font-medium text-[var(--ink-2)] first:rounded-l-lg last:rounded-r-lg'
export const td = 'px-3 py-2.5 border-t border-[var(--line)]'
export const rowLink = 'cursor-pointer transition-colors duration-100 hover:bg-[var(--hover)]'

export function TableWrap({ children, min = 640 }: { children: ReactNode; min?: number }) {
  return (
    <div className="overflow-x-auto px-3 pb-3">
      <div style={{ minWidth: min }}>{children}</div>
    </div>
  )
}

export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const MONTHS_SHORT = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek']
const WEEKDAYS = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba']

/** "3-dekabr, payshanba" */
export function fmtLongDate(d: Date): string {
  return `${d.getDate()}-${MONTHS[d.getMonth()]}, ${WEEKDAYS[d.getDay()]}`
}

/** "2026-11" -> "Noyabr 2026" */
export function fmtPeriod(p: string): string {
  const [y, m] = p.split('-').map(Number)
  const name = MONTHS[m - 1] ?? ''
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`
}

export const monthShort = (p: string) => MONTHS_SHORT[Number(p.split('-')[1]) - 1] ?? p

export function monthRange(): [string, string] {
  const d = new Date()
  const z = (n: number) => String(n).padStart(2, '0')
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return [`${d.getFullYear()}-${z(d.getMonth() + 1)}-01`, `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(last)}`]
}

/** Kirim va chiqim ustunli grafik (SVG), legendasi va har bir ustun uchun maslahati bilan. */
export function FlowChart({ data }: { data: { label: string; inflow: Tiyin; outflow: Tiyin }[] }) {
  const peak = Math.max(0, ...data.flatMap((d) => [d.inflow, d.outflow]))
  if (peak === 0) {
    return (
      <div className="grid h-48 place-items-center rounded-xl border border-dashed border-[var(--line)] text-center text-[13px] text-[var(--ink-3)]">
        Bu davrda pul harakati yo'q.
        <br />
        Bank yoki kassa hujjati o'tkazilgach, grafik shu yerda paydo bo'ladi.
      </div>
    )
  }
  const max = peak
  const H = 180
  const W = Math.max(320, data.length * 64)
  const bw = 16
  const ticks = [0, 0.25, 0.5, 0.75, 1]
  return (
    <div>
      <div className="mb-2 flex items-center gap-4 text-xs text-[var(--ink-2)]">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--chart-in)]" /> Kirim
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--chart-out)]" /> Chiqim
        </span>
      </div>
      <svg viewBox={`0 0 ${W + 56} ${H + 28}`} className="h-auto w-full" role="img" aria-label="Oylar bo'yicha kirim va chiqim">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={56} x2={W + 56} y1={H - t * H + 4} y2={H - t * H + 4} stroke="var(--line)" strokeDasharray={t ? '4 4' : undefined} />
            <text x={50} y={H - t * H + 8} textAnchor="end" fontSize="11" fill="var(--ink-3)">
              {fmtShort(max * t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = 56 + (i + 0.5) * (W / data.length)
          const hi = (d.inflow / max) * H
          const ho = (d.outflow / max) * H
          return (
            <g key={d.label}>
              <rect className="chart-bar" style={{ animationDelay: `${i * 45}ms` }} x={cx - bw - 2} y={H - hi + 4} width={bw} height={Math.max(hi, 0)} rx={3} fill="var(--chart-in)">
                <title>{`${d.label}: kirim ${fmtMoney(d.inflow)}`}</title>
              </rect>
              <rect className="chart-bar" style={{ animationDelay: `${i * 45 + 25}ms` }} x={cx + 2} y={H - ho + 4} width={bw} height={Math.max(ho, 0)} rx={3} fill="var(--chart-out)">
                <title>{`${d.label}: chiqim ${fmtMoney(d.outflow)}`}</title>
              </rect>
              <text x={cx} y={H + 22} textAnchor="middle" fontSize="12" fill="var(--ink-2)">
                {d.label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
