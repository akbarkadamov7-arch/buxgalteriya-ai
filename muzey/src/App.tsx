import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Editor } from './components/Editor'
import { Home } from './components/Home'
import { Share } from './components/Share'
import { LangPrompt } from './components/ui'
import { LIMITS } from './brand'
import { langChosen, useI18n } from './i18n'
import { prepareFiles, revokeAll, type MuseumState } from './media'
import { cap, deleteMuseum, loadMuseum, museumHash, myId, parseHash, saveMuseum, watchMine, type MineEntry } from './platform'

const Museum = lazy(() => import('./components/Museum').then(m => ({ default: m.Museum })))

type View = 'home' | 'editor' | 'museum' | 'loading' | 'missing'
const EMPTY: MuseumState = { title: '', theme: 'light', mascot: 'penguin', items: [], mainId: null }

function setHash(h: string) {
  if (location.hash.slice(1) === h) return
  if (h) location.hash = h
  else history.replaceState(null, '', location.pathname + location.search)
}

export default function App() {
  const { t } = useI18n()
  const [askLang, setAskLang] = useState(!langChosen() && !parseHash(location.hash))
  const [view, setView] = useState<View>(() => (parseHash(location.hash) ? 'loading' : 'home'))
  const [state, setState] = useState<MuseumState>(EMPTY)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)
  const [uid, setUid] = useState<string | null>(null)
  const [mine, setMine] = useState<MineEntry[] | null>(null)
  const openId = useRef<string | null>(null) // hozir ochiq muzey (qayta yuklamaslik uchun)
  openId.current = view === 'museum' ? state.id ?? null : null

  useEffect(() => { myId().then(setUid) }, [])
  useEffect(() => {
    let off = () => {}
    let alive = true
    watchMine(l => alive && setMine(l)).then(f => (alive ? (off = f) : f()))
    return () => { alive = false; off() }
  }, [])

  // Havola (#m-...) bo'yicha muzeyni ochish
  useEffect(() => {
    async function route() {
      const p = parseHash(location.hash)
      if (!p) { setView(v => (v === 'museum' || v === 'loading' || v === 'missing' ? 'home' : v)); return }
      if (openId.current === p.id) return
      setView('loading')
      const s = await loadMuseum(p.owner, p.id).catch(() => null)
      if (!s) { setView('missing'); return }
      setState(s); setView('museum')
    }
    route()
    addEventListener('hashchange', route)
    return () => removeEventListener('hashchange', route)
  }, [])

  async function add(files: File[]) {
    if (!files.length) { setNotice(null); return }
    setBusy(true); setNotice(null)
    const res = await prepareFiles(files, state.items)
    setBusy(false)
    const msg = res.notices.map(n => t(`notice.${n}`, { max: LIMITS.maxImages, mb: LIMITS.maxVideoMb })).join(' ')
    setNotice(msg || null)
    if (!res.items.length) return
    setState(s => ({ ...s, items: [...s.items, ...res.items] }))
    setView('editor')
  }

  function remove(id: string) {
    setState(s => {
      const m = s.items.find(i => i.id === id)
      if (m?.url.startsWith('blob:')) URL.revokeObjectURL(m.url)
      const items = s.items.filter(i => i.id !== id)
      if (!items.length) setView('home')
      return { ...s, items, mainId: s.mainId === id ? null : s.mainId }
    })
  }

  function reset() {
    revokeAll(state.items); setState(EMPTY); setNotice(null); setHash(''); setView('home')
  }

  async function enter() {
    const db = await cap('db')
    if (!db) { setNotice(t('save.local')); setView('museum'); return }
    try {
      setSaving(t('save.saving', { done: 0, total: state.items.filter(m => !m.assetId).length }))
      const saved = await saveMuseum(state, (d, n) => setSaving(t('save.saving', { done: d, total: n })))
      setState(saved); setNotice(null)
      setHash(museumHash(saved.owner!, saved.id!))
      setView('museum')
    } catch {
      const can = await cap('user').then(u => u?.can('data.write')).catch(() => null)
      setNotice(can === false ? t('save.need_access') : t('save.failed'))
    } finally {
      setSaving(null)
    }
  }

  function open(id: string) { if (uid) setHash(museumHash(uid, id)) }
  async function del(id: string) {
    await deleteMuseum(id).catch(() => {})
    if (state.id === id) reset()
  }

  const canEdit = !state.id || (!!uid && state.owner === uid)
  const hash = state.id && state.owner ? museumHash(state.owner, state.id) : null

  return (
    <>
      {view === 'home' && <Home busy={busy} notice={notice} onFiles={add} mine={mine} onOpen={open} onDelete={del} />}
      {view === 'editor' && <Editor state={state} busy={busy} saving={saving} notice={notice} onChange={setState} onAdd={add}
        onRemove={remove} onEnter={enter} onReset={reset} />}
      {view === 'museum' && (
        <Suspense fallback={<div className="fixed inset-0 bg-paper" />}>
          <Museum state={state} canEdit={canEdit} onEdit={() => setView('editor')} onShare={() => setSharing(true)}
            onHome={() => { setState(EMPTY); setHash(''); setView('home') }} />
        </Suspense>
      )}
      {(view === 'loading' || view === 'missing') && (
        <div className="grid min-h-dvh place-items-center bg-paper p-6 text-center">
          <div>
            <div className="float mb-4 text-5xl">🏛️</div>
            <p className="text-muted">{view === 'loading' ? t('load.loading') : t('load.missing')}</p>
            {view === 'missing' && <button className="btn-rose mt-5" onClick={() => { setHash(''); setView('home') }}>{t('load.home')}</button>}
          </div>
        </div>
      )}
      {sharing && <Share title={state.title || t('editor.default_name')} hash={hash} onClose={() => setSharing(false)} />}
      {askLang && <LangPrompt onDone={() => setAskLang(false)} />}
    </>
  )
}
