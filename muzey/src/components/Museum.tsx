import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import type { MuseumState } from '../media'
import { createMuseum, type MuseumHandle } from '../museum/scene'

export function Museum({ state, onClose, onShare }: { state: MuseumState; onClose: () => void; onShare: () => void }) {
  const { t } = useI18n()
  const host = useRef<HTMLDivElement>(null)
  const handle = useRef<MuseumHandle | null>(null)
  const [ready, setReady] = useState(false)
  const [hint, setHint] = useState(true)
  const touch = matchMedia('(pointer: coarse)').matches

  useEffect(() => {
    setReady(false)
    const h = createMuseum(host.current!, {
      items: state.items, mainId: state.mainId, theme: state.theme,
      title: state.title.trim() || t('editor.default_name'),
      onReady: () => setReady(true),
    })
    handle.current = h
    const tm = setTimeout(() => setHint(false), 6000)
    return () => { clearTimeout(tm); h.dispose() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const pill = 'rounded-full bg-white/90 px-4 py-2.5 text-sm font-bold text-ink shadow-lg backdrop-blur transition hover:bg-white'
  return (
    <div className="fixed inset-0 bg-ink">
      <div ref={host} className="absolute inset-0" />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center bg-paper text-muted">
          <div className="text-center"><div className="float mb-4 text-5xl">🏛️</div>{t('museum.loading')}</div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <button className={`pointer-events-auto ${pill}`} onClick={onClose}>✎ {t('museum.edit')}</button>
        <div className="flex gap-2">
          <button className={`pointer-events-auto ${pill}`} onClick={() => handle.current?.reset()}>↺ {t('museum.back')}</button>
          <button className="pointer-events-auto rounded-full bg-rose px-4 py-2.5 text-sm font-bold text-white shadow-lg hover:bg-rose-dark" onClick={onShare}>♥ {t('museum.share')}</button>
        </div>
      </div>
      {hint && ready && (
        <div className="pointer-events-none absolute inset-x-0 bottom-8 flex justify-center px-4">
          <p className="rounded-full bg-ink/70 px-4 py-2 text-center text-sm text-white backdrop-blur">{touch ? t('museum.hint_mob') : t('museum.hint_desk')}</p>
        </div>
      )}
    </div>
  )
}
