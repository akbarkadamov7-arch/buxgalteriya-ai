import { useRef, useState } from 'react'
import { useI18n, type Key } from '../i18n'
import type { Mascot, Media, MuseumState, Theme } from '../media'
import { Confirm, LangSwitch, Logo } from './ui'

export const THEME_LOOK: { id: Theme; bg: string; frame: string }[] = [
  { id: 'light', bg: 'linear-gradient(#fffaf2,#e9dfd1)', frame: '#ffffff' },
  { id: 'dark', bg: 'linear-gradient(#3a2c22,#14100c)', frame: '#b98b4e' },
  { id: 'rose', bg: 'linear-gradient(#ffe9ec,#f2b9c3)', frame: '#fffafa' },
  { id: 'classic', bg: 'linear-gradient(#8a2633,#4a121a)', frame: '#c9a14a' },
  { id: 'garden', bg: 'linear-gradient(#aed8f2 55%,#7fb069 55%)', frame: '#ffffff' },
  { id: 'space', bg: 'radial-gradient(circle at 70% 30%,#3b3f8f,#05061a 70%)', frame: '#7df9ff' },
  { id: 'marry', bg: 'linear-gradient(#ffeef1,#f6c3cb)', frame: '#e8c68e' },
]

export const MASCOTS: { id: Mascot; icon: string }[] = [
  { id: 'penguin', icon: '🐧' },
  { id: 'person', icon: '🧍' },
  { id: 'none', icon: '✨' },
]

export function MascotPicker({ value, onChange }: { value: Mascot; onChange: (m: Mascot) => void }) {
  const { t } = useI18n()
  return (
    <div className="grid grid-cols-3 gap-3">
      {MASCOTS.map(m => (
        <button key={m.id} type="button" onClick={() => onChange(m.id)} aria-pressed={value === m.id}
          className={`flex flex-col items-center gap-1 rounded-2xl bg-cream px-2 py-4 transition ${value === m.id ? 'ring-2 ring-rose' : 'ring-1 ring-line hover:ring-ink/20'}`}>
          <span className="text-4xl leading-none">{m.icon}</span>
          <span className="text-sm font-semibold">{t(`mascot.${m.id}` as Key)}</span>
        </button>
      ))}
    </div>
  )
}

type Props = {
  state: MuseumState
  busy: boolean
  saving: string | null
  notice: string | null
  onChange: (s: MuseumState) => void
  onAdd: (f: File[]) => void
  onRemove: (id: string) => void
  onEnter: () => void
  onReset: () => void
}

export function Editor({ state, busy, saving, notice, onChange, onAdd, onRemove, onEnter, onReset }: Props) {
  const { t } = useI18n()
  const input = useRef<HTMLInputElement>(null)
  const [confirm, setConfirm] = useState(false)
  const set = (p: Partial<MuseumState>) => onChange({ ...state, ...p })
  const mainId = state.mainId ?? state.items.find(i => i.kind === 'image')?.id ?? null

  return (
    <div className="min-h-dvh pb-32">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-5 py-5">
        <button onClick={() => setConfirm(true)} aria-label={t('editor.start_over')}><Logo /></button>
        <LangSwitch />
      </header>
      <main className="mx-auto max-w-4xl space-y-6 px-5">
        <h1 className="font-serif text-4xl font-semibold">{t('editor.title')}</h1>

        <section className="card p-5">
          <label className="block text-sm font-bold" htmlFor="mname">{t('editor.name')}</label>
          <input id="mname" value={state.title} maxLength={40} placeholder={t('editor.name_ph')}
            onChange={e => set({ title: e.target.value })}
            className="mt-2 w-full rounded-xl border border-line bg-cream px-4 py-3 text-lg outline-none focus:border-rose focus:ring-2 focus:ring-rose/20" />
          <p className="mt-2 text-sm text-muted">{t('editor.name_hint')}</p>
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-bold">{t('editor.theme')}</h2>
          <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
            {THEME_LOOK.map(th => (
              <button key={th.id} onClick={() => set({ theme: th.id })}
                className={`rounded-2xl p-1.5 text-left transition ${state.theme === th.id ? 'ring-2 ring-rose' : 'ring-1 ring-line'}`}>
                <div className="relative grid h-16 place-items-center rounded-xl" style={{ background: th.bg }}>
                  {th.id === 'marry' ? <span className="font-serif text-lg italic text-rose-dark">♥</span>
                    : <span className="h-8 w-10 rounded-sm border-[3px] bg-white/40" style={{ borderColor: th.frame }} />}
                </div>
                <div className="px-1.5 pb-1 pt-2 text-sm font-semibold">{t(`themes.${th.id}` as Key)}</div>
              </button>
            ))}
          </div>
          {state.theme === 'marry' && (
            <div className="mt-4 rounded-2xl bg-rose-soft p-4">
              <label htmlFor="msign" className="block text-sm font-bold">{t('marry.label')}</label>
              <input id="msign" value={state.sign ?? ''} maxLength={60} placeholder={t('marry.ph')}
                onChange={e => set({ sign: e.target.value })}
                className="mt-2 w-full rounded-xl border border-line bg-white px-4 py-3 font-serif text-lg italic text-rose-dark outline-none focus:border-rose" />
              <p className="mt-2 text-sm text-muted">{t('marry.hint')}</p>
            </div>
          )}
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-bold">{t('mascot.title')}</h2>
          <p className="mb-3 mt-1 text-sm text-muted">{t('mascot.hint')}</p>
          <MascotPicker value={state.mascot} onChange={mascot => set({ mascot })} />
        </section>

        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{t('editor.images')} · {state.items.length}</h2>
            <button className="btn-ghost !py-1.5 text-sm" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? '…' : `+ ${t('editor.add')}`}
            </button>
            <input ref={input} type="file" multiple hidden accept="image/*,video/mp4,video/quicktime,video/webm"
              onChange={e => { onAdd([...(e.target.files ?? [])]); e.target.value = '' }} />
          </div>
          <p className="mt-1 text-sm text-muted">{t('editor.main_hint')}</p>
          {notice && <p role="alert" className="mt-3 rounded-xl bg-rose-soft px-3 py-2 text-sm font-semibold text-rose-dark">{notice}</p>}
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
            {state.items.map(m => <Thumb key={m.id} m={m} main={m.id === mainId} t={t} onMain={() => set({ mainId: m.id })} onRemove={() => onRemove(m.id)} />)}
          </div>
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-paper via-paper to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8">
        <button className="btn-rose w-full max-w-md py-4 text-lg" disabled={!state.items.length || !!saving} onClick={onEnter}>{saving ?? t('editor.enter')}</button>
      </div>

      {confirm && <Confirm title={t('start_over.title')} text={t('start_over.text')} yes={t('start_over.yes')}
        onYes={() => { setConfirm(false); onReset() }} onNo={() => setConfirm(false)} />}
    </div>
  )
}

function Thumb({ m, main, t, onMain, onRemove }: { m: Media; main: boolean; t: (k: Key) => string; onMain: () => void; onRemove: () => void }) {
  return (
    <div className={`group relative aspect-square overflow-hidden rounded-xl bg-paper ${main ? 'ring-2 ring-rose' : ''}`}>
      {m.kind === 'image'
        ? <img src={m.url} alt="" className="h-full w-full object-cover" />
        : <video src={m.url} muted playsInline className="h-full w-full object-cover" />}
      {m.kind === 'video' && <span className="absolute left-1.5 top-1.5 rounded-md bg-ink/70 px-1.5 text-xs text-white">▶</span>}
      {main && <span className="absolute bottom-1.5 left-1.5 rounded-md bg-rose px-1.5 text-xs font-bold text-white">★ {t('editor.main')}</span>}
      <div className="absolute right-1.5 top-1.5 flex gap-1">
        {m.kind === 'image' && !main && (
          <button onClick={onMain} title={t('editor.make_main')} className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-sm shadow">★</button>
        )}
        <button onClick={onRemove} aria-label="×" className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-sm shadow">✕</button>
      </div>
    </div>
  )
}
