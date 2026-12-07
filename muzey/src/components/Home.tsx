import { useRef, useState } from 'react'
import { BRAND, LIMITS, PRICING, REVIEWS } from '../brand'
import { fmtNum, useI18n, type Key } from '../i18n'
import type { MineEntry } from '../platform'
import { THEME_LOOK } from './Editor'
import { Confirm, LangSwitch, Logo } from './ui'

export function Header() {
  const { t } = useI18n()
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
      <a href="./"><Logo /></a>
      <div className="flex items-center gap-5">
        <LangSwitch />
        <button className="text-sm font-semibold text-muted hover:text-ink">{t('header.login')}</button>
      </div>
    </header>
  )
}

function Picker({ busy, onFiles }: { busy: boolean; onFiles: (f: File[]) => void }) {
  const { t } = useI18n()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div className="card p-3">
      <div
        onDragOver={e => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); onFiles([...e.dataTransfer.files]) }}
        className={`flex flex-col items-center rounded-[1.25rem] border-2 border-dashed px-6 py-12 text-center transition sm:py-16 ${over ? 'border-rose bg-rose-soft' : 'border-line bg-cream'}`}>
        <div className="float relative mb-8 h-24 w-40">
          <div className="absolute left-2 top-3 h-20 w-16 -rotate-12 rounded-md border-[3px] border-ink bg-[#f3c9a3]" />
          <div className="absolute left-12 top-0 h-20 w-16 rounded-md border-[3px] border-ink bg-[#9fb6cc]" />
          <div className="absolute left-[5.5rem] top-3 h-20 w-16 rotate-12 rounded-md border-[3px] border-ink bg-[#e8a0aa]" />
        </div>
        <button className="btn-rose" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? t('picker.preparing') : t('picker.button')}
        </button>
        <p className="mt-4 text-sm text-muted">
          <span className="hidden sm:inline">{t('picker.drop')} · </span>
          {t('picker.limits', { max: LIMITS.maxImages, mb: LIMITS.maxVideoMb })}
        </p>
        <input ref={input} type="file" multiple hidden accept="image/*,video/mp4,video/quicktime,video/webm"
          onChange={e => { onFiles([...(e.target.files ?? [])]); e.target.value = '' }} />
      </div>
    </div>
  )
}

function Reviews() {
  const { t } = useI18n()
  const list = [...REVIEWS, ...REVIEWS]
  return (
    <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
      <div className="marquee flex w-max gap-3 py-1">
        {list.map((r, i) => (
          <figure key={i} className="card flex w-64 shrink-0 flex-col p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm tracking-widest text-amber-400">{'★'.repeat(r.rating)}</span>
              {r.sample && <span className="rounded-full bg-paper px-2 py-0.5 text-[10px] font-bold uppercase text-muted">{t('reviews.sample')}</span>}
            </div>
            <blockquote className="mt-3 flex-1 text-[15px] leading-snug">“{r.text}”</blockquote>
            <figcaption className="mt-4 text-sm font-semibold text-muted">— {r.name}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}

function Mine({ list, onOpen, onDelete }: { list: MineEntry[]; onOpen: (id: string) => void; onDelete: (id: string) => void }) {
  const { t } = useI18n()
  const [del, setDel] = useState<string | null>(null)
  return (
    <section className="pb-16">
      <h2 className="mb-5 font-serif text-3xl font-semibold">{t('mine.title')}</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {list.map(m => (
          <div key={m.id} className="card overflow-hidden">
            <button className="block aspect-[4/3] w-full bg-paper" onClick={() => onOpen(m.id)} aria-label={t('mine.open')}>
              {m.cover && <img src={m.cover} alt="" className="h-full w-full object-cover" loading="lazy" />}
            </button>
            <div className="p-3">
              <p className="truncate font-bold">{m.title || t('editor.default_name')}</p>
              <p className="text-xs text-muted">{t('mine.files', { count: m.count })}</p>
              <div className="mt-2 flex gap-2">
                <button className="btn-rose flex-1 !px-3 !py-1.5 text-sm" onClick={() => onOpen(m.id)}>{t('mine.open')}</button>
                <button className="btn-ghost !px-3 !py-1.5 text-sm" onClick={() => setDel(m.id)} aria-label={t('mine.delete')}>🗑</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {del && <Confirm title={t('mine.delete_title')} text={t('mine.delete_text')} yes={t('mine.delete')}
        onYes={() => { onDelete(del); setDel(null) }} onNo={() => setDel(null)} />}
    </section>
  )
}

type HomeProps = {
  busy: boolean; notice: string | null; onFiles: (f: File[]) => void
  mine: MineEntry[] | null; onOpen: (id: string) => void; onDelete: (id: string) => void
}

export function Home({ busy, notice, onFiles, mine, onOpen, onDelete }: HomeProps) {
  const { t, lang } = useI18n()
  const steps: Key[] = ['steps.pick', 'steps.walk', 'steps.send']
  const fmt = (n: number) => fmtNum(n, lang) + (lang === 'en' || lang === 'tr' ? ' UZS' : lang === 'ru' ? ' сум' : ' so‘m')
  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Hero */}
        <section className="grid items-center gap-10 pb-16 pt-6 lg:grid-cols-2 lg:gap-16 lg:pt-14">
          <div>
            <span className="inline-block rounded-full bg-rose-soft px-3 py-1 text-sm font-bold text-rose">{t('hero.badge')}</span>
            <h1 className="mt-5 font-serif text-[2.75rem] font-semibold leading-[1.02] tracking-tight sm:text-6xl">
              {t('hero.title')} <em className="font-medium text-rose">{t('hero.accent')}</em> {t('hero.title_end')}
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">{t('hero.text')}</p>
            <ol className="mt-8 grid max-w-lg grid-cols-3 gap-3">
              {steps.map((k, i) => (
                <li key={k} className="flex items-center gap-2.5 text-sm font-semibold leading-tight">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-xs text-white">{i + 1}</span>
                  {t(k)}
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-4">
            <Picker busy={busy} onFiles={onFiles} />
            {notice && <p role="alert" className="rounded-2xl bg-rose-soft px-4 py-3 text-sm font-semibold text-rose-dark">{notice}</p>}
            {BRAND.audience > 0 && (
              <p className="mx-auto flex w-fit items-center gap-2 rounded-full bg-white px-4 py-2 text-sm ring-1 ring-line">
                <span className="pulse-dot h-2.5 w-2.5 rounded-full bg-rose" />
                {t('audience', { count: fmtNum(BRAND.audience, lang), brand: BRAND.name })}
              </p>
            )}
          </div>
        </section>

        {mine && mine.length > 0 && <Mine list={mine} onOpen={onOpen} onDelete={onDelete} />}

        {/* Sharhlar */}
        <section className="pb-20">
          <h2 className="mb-6 font-serif text-3xl font-semibold">{t('reviews.title')}</h2>
          <Reviews />
        </section>

        {/* Qanday ishlaydi */}
        <section className="pb-20">
          <h2 className="mb-6 font-serif text-3xl font-semibold">{t('how.title')}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {(['how.1', 'how.2', 'how.3'] as Key[]).map((k, i) => (
              <div key={k} className="card p-6">
                <div className="mb-4 text-3xl">{['🖼️', '🏛️', '💌'][i]}</div>
                <h3 className="font-bold">{t(steps[i])}</h3>
                <p className="mt-2 text-muted">{t(k)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Sahnalar */}
        <section className="pb-20">
          <h2 className="mb-6 font-serif text-3xl font-semibold">{t('themes.title')}</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {THEME_LOOK.map(th => {
              const dark = th.id === 'dark' || th.id === 'classic' || th.id === 'space'
              return (
                <div key={th.id} className={`overflow-hidden rounded-3xl p-5 ring-1 ring-ink/5 ${dark ? 'text-white' : 'text-ink'} ${th.id === 'marry' ? 'col-span-2' : ''}`} style={{ background: th.bg }}>
                  <div className="mb-5 flex h-20 items-end justify-center gap-2.5">
                    {th.id === 'marry'
                      ? <span className="font-serif text-4xl italic text-rose-dark">Marry me?</span>
                      : [14, 19, 14].map((h, i) => (
                        <div key={i} className="w-10 rounded-sm shadow-md" style={{ height: h * 4, background: ['#f3c9a3', '#9fb6cc', '#e8a0aa'][i], boxShadow: `0 0 0 4px ${th.frame}${th.id === 'space' ? ', 0 0 18px #7df9ff' : ''}` }} />
                      ))}
                  </div>
                  <h3 className="font-serif text-xl font-semibold">{t(`themes.${th.id}` as Key)}</h3>
                  <p className="mt-1 text-sm opacity-80">{t(`themes.${th.id}.text` as Key)}</p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Narxlar */}
        <section className="pb-20">
          <h2 className="mb-6 font-serif text-3xl font-semibold">{t('pricing.title')}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {(['simple', 'themed', 'wedding'] as const).map((k, i) => (
              <div key={k} className={`card p-6 ${i === 1 ? 'ring-2 ring-rose' : ''}`}>
                <h3 className="font-bold">{t(`pricing.${k}` as Key)}</h3>
                <div className="mt-4 space-y-2">
                  <div className="flex items-baseline justify-between border-b border-line pb-2">
                    <span className="text-muted">{t('pricing.days', { count: PRICING.days })}</span>
                    <span className="font-serif text-2xl font-semibold">{fmt(PRICING.plans[k].short)}</span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-muted">{t('pricing.year')}</span>
                    <span className="font-serif text-2xl font-semibold">{fmt(PRICING.plans[k].year)}</span>
                  </div>
                </div>
                <p className="mt-4 text-xs text-muted">{t('pricing.once')}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl pb-20">
          <h2 className="mb-6 font-serif text-3xl font-semibold">{t('faq.title')}</h2>
          <div className="space-y-3">
            {[1, 2, 3, 4].map(n => (
              <details key={n} className="card group p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between font-bold">
                  {t(`faq.q${n}` as Key)}
                  <span className="text-xl text-rose transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-muted">{t(`faq.a${n}` as Key, { days: PRICING.days, mb: LIMITS.maxVideoMb })}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}

export function Footer() {
  const { t } = useI18n()
  const s = BRAND.seller
  return (
    <footer className="mx-auto max-w-5xl px-5 pb-10 text-sm text-muted sm:px-8">
      <div className="flex flex-col justify-between gap-4 border-t border-line pt-8 sm:flex-row">
        <div className="space-y-1">
          <p className="font-bold text-ink">{s.name}</p>
          <p>{t('footer.tin')}: {s.tin} · {s.address}</p>
          <p><a className="underline" href={`mailto:${s.email}`}>{s.email}</a> · <a className="underline" href={`https://t.me/${s.telegram}`}>@{s.telegram}</a></p>
        </div>
        <div className="flex gap-4 font-semibold">
          <a className="underline" href="#oferta">{t('footer.offer')}</a>
          <a className="underline" href="#privacy">{t('footer.privacy')}</a>
        </div>
      </div>
      <div className="mt-6 border-t border-line pt-6">
        <p>{BRAND.paymentProvider}</p>
        <div className="mt-4 flex gap-2 text-[11px] font-black">
          {['VISA', 'MC', 'UZCARD', 'HUMO'].map(c => <span key={c} className="rounded-md bg-white px-2 py-1 ring-1 ring-line">{c}</span>)}
        </div>
      </div>
    </footer>
  )
}
