import { useState, type ReactNode } from 'react'
import { BRAND } from '../brand'
import { LANGS, useI18n, type Lang } from '../i18n'

export function Logo({ dark }: { dark?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <img src="./favicon.svg" alt="" className="h-9 w-9" />
      <span className={`font-serif text-xl font-semibold ${dark ? 'text-white' : ''}`}>{BRAND.name}</span>
    </span>
  )
}

export function Modal({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div className="sheet-in w-full max-w-md rounded-t-3xl bg-cream p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-8" onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>
  )
}

export function Confirm({ title, text, yes, onYes, onNo }: { title: string; text: string; yes: string; onYes: () => void; onNo: () => void }) {
  const { t } = useI18n()
  return (
    <Modal onClose={onNo}>
      <h3 className="font-serif text-2xl font-semibold">{title}</h3>
      <p className="mt-2 text-muted">{text}</p>
      <div className="mt-6 flex gap-3">
        <button className="btn-ghost flex-1" onClick={onNo}>{t('cancel')}</button>
        <button className="btn-rose flex-1" onClick={onYes}>{yes}</button>
      </div>
    </Modal>
  )
}

export function LangPrompt({ onDone }: { onDone: () => void }) {
  const { lang, setLang } = useI18n()
  const [sel, setSel] = useState<Lang>(lang)
  const cur = LANGS.find(l => l.code === sel)!
  return (
    <Modal>
      <h3 className="mb-5 font-serif text-2xl font-semibold">{cur.title}</h3>
      <div className="space-y-2.5">
        {LANGS.map(l => (
          <button key={l.code} onClick={() => setSel(l.code)}
            className={`flex w-full items-center gap-3 rounded-2xl border bg-white px-4 py-3.5 text-left font-semibold transition ${sel === l.code ? 'border-rose ring-2 ring-rose/30' : 'border-line hover:border-ink/20'}`}>
            <span className="text-2xl leading-none">{l.flag}</span>
            <span className="flex-1">{l.native}</span>
            <span className={`grid h-6 w-6 place-items-center rounded-full border text-xs text-white ${sel === l.code ? 'border-rose bg-rose' : 'border-line'}`}>{sel === l.code ? '✓' : ''}</span>
          </button>
        ))}
      </div>
      <button className="btn-rose mt-6 w-full" onClick={() => { setLang(sel); onDone() }}>{cur.cont}</button>
    </Modal>
  )
}

export function LangSwitch() {
  const { lang, setLang } = useI18n()
  return (
    <label className="relative flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
      <select value={lang} onChange={e => setLang(e.target.value as Lang)} className="cursor-pointer appearance-none bg-transparent pr-4 outline-none" aria-label="Language">
        {LANGS.map(l => <option key={l.code} value={l.code}>{l.native}</option>)}
      </select>
      <span className="pointer-events-none absolute right-0 text-xs">▾</span>
    </label>
  )
}
