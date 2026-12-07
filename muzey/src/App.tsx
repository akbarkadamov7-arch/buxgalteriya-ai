import { lazy, Suspense, useState } from 'react'
import { Editor } from './components/Editor'
import { Home } from './components/Home'
import { Share } from './components/Share'
import { LangPrompt } from './components/ui'
import { LIMITS } from './brand'
import { langChosen, useI18n } from './i18n'
import { prepareFiles, revokeAll, type MuseumState } from './media'

const Museum = lazy(() => import('./components/Museum').then(m => ({ default: m.Museum })))

type View = 'home' | 'editor' | 'museum'
const EMPTY: MuseumState = { title: '', theme: 'light', items: [], mainId: null }

export default function App() {
  const { t } = useI18n()
  const [askLang, setAskLang] = useState(!langChosen())
  const [view, setView] = useState<View>('home')
  const [state, setState] = useState<MuseumState>(EMPTY)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)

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
      if (m) URL.revokeObjectURL(m.url)
      const items = s.items.filter(i => i.id !== id)
      if (!items.length) setView('home')
      return { ...s, items, mainId: s.mainId === id ? null : s.mainId }
    })
  }

  function reset() {
    revokeAll(state.items); setState(EMPTY); setNotice(null); setView('home')
  }

  return (
    <>
      {view === 'home' && <Home busy={busy} notice={notice} onFiles={add} />}
      {view === 'editor' && <Editor state={state} busy={busy} notice={notice} onChange={setState} onAdd={add}
        onRemove={remove} onEnter={() => setView('museum')} onReset={reset} />}
      {view === 'museum' && (
        <Suspense fallback={<div className="fixed inset-0 bg-paper" />}>
          <Museum state={state} onClose={() => setView('editor')} onShare={() => setSharing(true)} />
        </Suspense>
      )}
      {sharing && <Share title={state.title || t('editor.default_name')} onClose={() => setSharing(false)} />}
      {askLang && <LangPrompt onDone={() => setAskLang(false)} />}
    </>
  )
}
