/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import type { Mascot, MuseumState } from '../media'
import { createMuseum, type MuseumHandle, type PeerView } from '../museum/scene'
import { RomanticMusic } from '../museum/music'
import { cap } from '../platform'
import { MascotPicker } from './Editor'
import { Modal } from './ui'

const COLORS = ['#e0485e', '#3d7be0', '#2f9e6e', '#e08a1e', '#8a4fd6', '#d6457f']
const NAME_KEY = 'galereyam:name'
const SOUND_KEY = 'galereyam:sound'
const MASCOTS: Mascot[] = ['penguin', 'person', 'none']

type ChatMsg = { key: string; who: string; text: string; me: boolean; color: string }
type Me = { name: string; mascot: Mascot; color: string }

function storedName() { try { return localStorage.getItem(NAME_KEY) ?? '' } catch { return '' } }

// Boshqa mehmondan kelgan presence — ishonchsiz ma'lumot: tekshirib olamiz.
function readPeer(key: string, p: Record<string, any>): (PeerView & { msg?: { id: string; text: string }; yes?: string }) | null {
  const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null)
  const x = num(p.x, -20, 20), z = num(p.z, -40, 5), yaw = num(p.yaw, -1e4, 1e4), y = num(p.y, 0, 20) ?? 0
  if (x === null || z === null || yaw === null) return null
  const name = typeof p.name === 'string' ? p.name.slice(0, 24) : ''
  const mascot = MASCOTS.includes(p.mascot) ? p.mascot : 'penguin'
  const color = typeof p.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.color) ? p.color : '#888888'
  const m = p.msg
  const msg = m && typeof m.id === 'string' && typeof m.text === 'string' ? { id: m.id.slice(0, 40), text: m.text.slice(0, 300) } : undefined
  const yes = p.yes && typeof p.yes.id === 'string' ? p.yes.id.slice(0, 40) : undefined
  return { key, name, mascot, color, x, y, z, yaw, msg, yes }
}

type Props = { state: MuseumState; canEdit: boolean; onEdit: () => void; onShare: () => void; onHome: () => void }

export function Museum({ state, canEdit, onEdit, onShare, onHome }: Props) {
  const { t } = useI18n()
  const host = useRef<HTMLDivElement>(null)
  const handle = useRef<MuseumHandle | null>(null)
  const roomRef = useRef<any>(null)
  const [me, setMe] = useState<Me | null>(state.id ? null : { name: '', mascot: state.mascot, color: COLORS[0] })
  const [ready, setReady] = useState(false)
  const [floor, setFloor] = useState<[number, number]>([0, 1])
  const [hint, setHint] = useState(true)
  const [duo, setDuo] = useState<'connecting' | 'on' | 'off'>(state.id ? 'connecting' : 'off')
  const [others, setOthers] = useState<PeerView[]>([])
  const [chat, setChat] = useState<ChatMsg[]>([])
  const [chatOpen, setChatOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([])
  const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0
  const chatOpenRef = useRef(chatOpen)
  chatOpenRef.current = chatOpen
  const marry = state.theme === 'marry'
  // Marry me: uzuk savoli, musiqa va bayram
  const [nearRing, setNearRing] = useState(false)
  const [answered, setAnswered] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [party, setParty] = useState(false)
  const [sound, setSound] = useState(() => { try { return localStorage.getItem(SOUND_KEY) !== 'off' } catch { return true } })
  const music = useRef<RomanticMusic | null>(null)
  const soundRef = useRef(sound)
  soundRef.current = sound

  const toast = (text: string) => {
    const id = Math.random()
    setToasts(l => [...l, { id, text }])
    setTimeout(() => setToasts(l => l.filter(x => x.id !== id)), 3500)
  }

  // 3D sahna
  useEffect(() => {
    if (!me) return
    setReady(false)
    const h = createMuseum(host.current!, {
      items: state.items, mainId: state.mainId, theme: state.theme,
      title: state.title.trim() || t('editor.default_name'),
      mascot: me.mascot, color: me.color, name: me.name, sign: state.sign?.trim() || t('marry.ph'),
      onReady: () => setReady(true),
      onFloor: (f, n) => setFloor([f, n]),
      onMove: s => roomRef.current?.presence(s).catch(() => {}),
      onRing: near => { setNearRing(near); if (!near) setDismissed(false) },
      onBurst: () => music.current?.pop(),
    })
    handle.current = h
    const tm = setTimeout(() => setHint(false), 7000)
    return () => { clearTimeout(tm); h.dispose(); handle.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, me])

  // Musiqa: brauzer ovozni faqat birinchi bosish/tugmadan keyin ruxsat beradi
  useEffect(() => {
    if (!marry) return
    const go = () => {
      if (!music.current) { try { music.current = new RomanticMusic() } catch { return } }
      music.current.setMuted(!soundRef.current)
      music.current.start()
    }
    // capture bosqichida tinglaymiz: joystik/oynalar hodisani to'xtatsa ham yetib keladi.
    // iPhone'da ovozga ruxsat touchend/click da beriladi — shuning uchun hammasini tinglaymiz.
    const evs = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const
    evs.forEach(e => window.addEventListener(e, go, { capture: true, passive: true }))
    if ((window as any).__museumDebug) (window as any).__music = () => music.current && { running: music.current.running }
    return () => {
      evs.forEach(e => window.removeEventListener(e, go, { capture: true }))
      music.current?.dispose(); music.current = null
    }
  }, [marry])
  useEffect(() => {
    music.current?.setMuted(!sound)
    try { localStorage.setItem(SOUND_KEY, sound ? 'on' : 'off') } catch { /* */ }
  }, [sound])
  useEffect(() => { music.current?.setMood(answered ? 'yes' : nearRing ? 'ring' : 'walk') }, [answered, nearRing])

  const celebrate = () => {
    handle.current?.celebrate()
    music.current?.celebrate()
    setParty(true)
    setTimeout(() => setParty(false), 10000)
  }
  function sayYes() {
    setAnswered(true)
    celebrate()
    roomRef.current?.presence({ yes: { id: Date.now().toString(36) } }).catch(() => {})
    send(t('ring.chat'))
  }

  // Birga sayr: har muzeyning o'z xonasi (room.join)
  useEffect(() => {
    if (!me || !state.id) return
    let alive = true
    let named: any = null
    const offs: (() => void)[] = []
    const lastMsg = new Map<string, string>()
    const lastYes = new Map<string, string>()
    const names = new Map<string, string>()
    const giveUp = setTimeout(() => alive && !named && setDuo('off'), 20000)
    ;(async () => {
      const room = await cap('room')
      if (!alive) return
      if (!room) { setDuo('off'); return }
      try { named = await room.join(`m-${state.id}`) } catch { setDuo('off'); return }
      if (!alive) { named.leave().catch(() => {}); return }
      clearTimeout(giveUp)
      roomRef.current = named
      setDuo('on')
      named.presence({ name: me.name, mascot: me.mascot, color: me.color }).catch(() => {})
      handle.current?.resend()
      offs.push(named.onPeers((ch: any) => {
        const list: PeerView[] = []
        for (const p of ch.peers) {
          if (p.sameTab || p.kind !== 'viewer') continue
          const v = readPeer(p.peer, p.presence)
          if (!v) continue
          list.push(v)
          if (v.name) names.set(p.peer, v.name)
          if (v.msg && lastMsg.get(p.peer) !== v.msg.id) {
            const first = !lastMsg.has(p.peer)
            lastMsg.set(p.peer, v.msg.id)
            if (!first) {
              setChat(c => [...c.slice(-99), { key: v.msg!.id + p.peer, who: v.name || '…', text: v.msg!.text, me: false, color: v.color }])
              handle.current?.bubble(p.peer, v.msg.text)
              if (!chatOpenRef.current) setUnread(u => u + 1)
            }
          } else if (!v.msg && !lastMsg.has(p.peer)) lastMsg.set(p.peer, '')
          if (v.yes && lastYes.get(p.peer) !== v.yes) {
            const first = !lastYes.has(p.peer)
            lastYes.set(p.peer, v.yes)
            if (!first) { celebrate(); setAnswered(true); toast(t('ring.peer_yes', { name: v.name || '…' })) }
          } else if (!v.yes && !lastYes.has(p.peer)) lastYes.set(p.peer, '')
        }
        for (const p of ch.joined) if (!p.sameTab && p.kind === 'viewer') {
          const n = typeof p.presence?.name === 'string' ? p.presence.name.slice(0, 24) : ''
          if (n) toast(t('duo.joined', { name: n }))
        }
        for (const p of ch.left) if (!p.sameTab) {
          const n = names.get(p.peer); if (n) toast(t('duo.left', { name: n }))
          lastMsg.delete(p.peer); lastYes.delete(p.peer)
        }
        setOthers(list)
        handle.current?.setPeers(list)
      }, () => setDuo('off')))
    })()
    return () => {
      alive = false; clearTimeout(giveUp)
      offs.forEach(f => f())
      named?.leave().catch(() => {})
      roomRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.id, me])

  // sahna qayta qurilganda mehmonlarni qayta qo'yish
  useEffect(() => { if (ready) handle.current?.setPeers(others) }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps

  function send(text: string) {
    const clean = text.replace(/[\u0000-\u001f\u007f​-‏‪-‮⁠-⁤﻿]/g, ' ').trim().slice(0, 300)
    if (!clean || !me) return
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
    roomRef.current?.presence({ msg: { id, text: clean } }).catch(() => {})
    setChat(c => [...c.slice(-99), { key: id, who: t('chat.you'), text: clean, me: true, color: me.color }])
    handle.current?.bubble('me', clean)
  }

  if (!me) return <JoinDialog state={state} onJoin={setMe} onHome={onHome} />

  const pill = 'shrink-0 rounded-full bg-white/90 px-3.5 py-2.5 text-sm font-bold text-ink shadow-lg backdrop-blur transition hover:bg-white'
  const status = duo === 'connecting' ? t('duo.connecting')
    : duo === 'off' ? (state.id ? t('duo.off') : null)
    : others.length ? t('duo.together', { names: others.map(o => o.name || '…').join(', ') }) : t('duo.alone')

  return (
    <div className="fixed inset-0 bg-ink">
      <div ref={host} className="absolute inset-0" />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center bg-paper text-muted">
          <div className="text-center"><div className="float mb-4 text-5xl">🏛️</div>{t('museum.loading')}</div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between gap-2 p-3 pt-[max(.75rem,env(safe-area-inset-top))] sm:p-4">
        <button className={`pointer-events-auto ${pill}`} onClick={canEdit ? onEdit : onHome}>{canEdit ? '✎' : '←'}<span className="hidden min-[380px]:inline"> {canEdit ? t('museum.edit') : t('load.home')}</span></button>
        <div className="flex gap-2">
          {marry && (
            <button className={`pointer-events-auto ${pill}`} onClick={() => setSound(s => !s)} aria-pressed={sound} aria-label={sound ? t('sound.off') : t('sound.on')} title={sound ? t('sound.off') : t('sound.on')}>{sound ? '♫' : '🔇'}</button>
          )}
          <button className={`pointer-events-auto ${pill}`} onClick={() => handle.current?.reset()} aria-label={t('museum.back')}>↺<span className="hidden sm:inline"> {t('museum.back')}</span></button>
          <button className="pointer-events-auto shrink-0 rounded-full bg-rose px-4 py-2.5 text-sm font-bold text-white shadow-lg hover:bg-rose-dark" onClick={onShare} aria-label={t('museum.share')}>♥<span className="hidden min-[380px]:inline"> {t('museum.share')}</span></button>
        </div>
      </div>

      {marry && (
        <a className="pointer-events-auto absolute bottom-[max(.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-white/45 hover:text-white/80" href="https://commons.wikimedia.org/wiki/File:Cuerno_de_Oro,_Estambul,_Turqu%C3%ADa,_2024-09-28,_DD_141-143_HDR.jpg" target="_blank" rel="noopener noreferrer">Fon: Diego Delso surati asosida, CC BY-SA 4.0</a>
      )}
      {status && (
        <div className="pointer-events-none absolute inset-x-0 top-16 flex justify-center px-4 sm:top-5">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
            <span className={`h-2 w-2 rounded-full ${duo === 'on' && others.length ? 'bg-emerald-400' : duo === 'on' ? 'pulse-dot bg-amber-300' : 'bg-white/40'}`} />
            <span className="max-w-[60vw] truncate">{status}</span>
            {duo === 'on' && others[0] && (
              <button className="rounded-full bg-white/20 px-2 py-0.5 hover:bg-white/30" onClick={() => handle.current?.goTo(others[0].x, others[0].y, others[0].z)}>{t('duo.go')}</button>
            )}
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute left-1/2 top-28 flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map(x => <div key={x.id} className="sheet-in rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-lg">{x.text}</div>)}
      </div>

      {hint && ready && !chatOpen && (
        <div className={`pointer-events-none absolute inset-x-0 flex justify-center px-4 ${touch ? 'bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+9.5rem)]' : 'bottom-24 sm:bottom-8'}`}>
          <p className="max-w-md rounded-2xl bg-ink/70 px-4 py-2 text-center text-sm text-white backdrop-blur">{(touch ? t('museum.hint_mob') : t('museum.hint_desk')) + (marry ? t('museum.hint_ring') : t('museum.hint_stairs'))}</p>
        </div>
      )}

      {ready && floor[1] > 1 && (
        <div className="pointer-events-none absolute bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4rem)] right-4 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
          ▲ {t('museum.floor', { n: String(floor[0] + 1), total: String(floor[1]) })}
        </div>
      )}

      {marry && nearRing && !answered && !dismissed && (
        <RingAsk question={state.sign?.trim() || t('marry.ph')} onYes={sayYes} onClose={() => setDismissed(true)} />
      )}

      {party && (
        <div className="congrats-life pointer-events-none absolute inset-x-0 top-[18%] flex justify-center px-4">
          <div className="text-center">
            <span className="sticker-bob inline-block"><span className="sticker sticker-slap text-[84px] sm:text-[104px]" aria-hidden>💍</span></span>
            <p className="congrats-title rise-in mt-3 font-serif text-5xl font-semibold italic leading-tight sm:text-7xl" style={{ animationDelay: '.35s' }}>{t('ring.yes_title')}</p>
            <p className="rise-in mx-auto mt-3 w-fit rounded-full bg-[#2a1426]/45 px-5 py-2 text-base font-semibold text-white shadow-lg ring-1 ring-white/35 backdrop-blur-md sm:text-lg" style={{ animationDelay: '.7s' }}>{t('ring.yes_sub')}</p>
          </div>
        </div>
      )}

      {ready && <Joystick onChange={(x, y) => handle.current?.setJoy(x, y)} />}

      {duo === 'on' && (
        <Chat open={chatOpen} unread={unread} msgs={chat} onSend={send}
          onToggle={() => { setChatOpen(o => !o); setUnread(0) }} />
      )}
    </div>
  )
}

// Uzuk yonidagi savol. "Yo'q" tugmasi qochib yuradi — o'yin.
function RingAsk({ question, onYes, onClose }: { question: string; onYes: () => void; onClose: () => void }) {
  const { t } = useI18n()
  const [tries, setTries] = useState(0)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const flee = (e: React.SyntheticEvent) => {
    e.preventDefault()
    setTries(n => n + 1)
    const a = Math.random() * Math.PI * 2, r = 70 + Math.random() * 60
    setPos({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.6 })
  }
  const gone = tries >= 5
  return (
    <div className="absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 flex justify-center px-3"
      onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
      <div className="sheet-in relative w-full max-w-sm rounded-3xl bg-cream/95 p-6 text-center shadow-2xl ring-1 ring-rose/20 backdrop-blur">
        <button onClick={onClose} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-paper" aria-label={t('close')}>✕</button>
        <div className="mb-1 mt-1"><span className="sticker sticker-slap text-5xl" aria-hidden>💍</span></div>
        <p className="mt-1 text-xs font-bold uppercase tracking-wider text-rose">{t('ring.title')}</p>
        <h3 className="mt-2 break-words font-serif text-2xl font-semibold italic">{question}</h3>
        <div className="relative mt-6 flex h-14 items-center justify-center gap-3">
          <button onClick={onYes} autoFocus
            className="btn-rose transition-transform" style={{ transform: `scale(${1 + Math.min(tries, 5) * 0.12})` }}>
            ❤ {t('ring.yes')}
          </button>
          {!gone && (
            <button onPointerEnter={e => e.pointerType === 'mouse' && flee(e)} onPointerDown={flee} onClick={flee}
              className="rounded-full bg-white px-5 py-3 font-bold text-ink shadow ring-1 ring-line transition-transform duration-200"
              style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
              {t(`ring.no${Math.min(tries, 4) + 1}` as any)}
            </button>
          )}
        </div>
        {gone && <p className="mt-3 text-sm text-muted">{t('ring.gone')}</p>}
      </div>
    </div>
  )
}

function JoinDialog({ state, onJoin, onHome }: { state: MuseumState; onJoin: (m: Me) => void; onHome: () => void }) {
  const { t } = useI18n()
  const [name, setName] = useState(storedName)
  const [mascot, setMascot] = useState<Mascot>(state.mascot)
  const [err, setErr] = useState(false)
  const [color, setColor] = useState(() => COLORS[Math.floor(Math.random() * COLORS.length)])
  useEffect(() => {
    cap('user').then(u => u?.me()).then(m => { if (m?.color && /^#[0-9a-fA-F]{6}$/.test(m.color)) setColor(m.color) }).catch(() => {})
  }, [])
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim().slice(0, 24)
    if (!n) { setErr(true); return }
    try { localStorage.setItem(NAME_KEY, n) } catch { /* */ }
    onJoin({ name: n, mascot, color })
  }
  return (
    <div className="min-h-dvh bg-paper">
      <Modal onClose={onHome}>
        <form onSubmit={submit} noValidate>
          <p className="text-sm font-bold text-rose">{t('join.kicker')}</p>
          <h3 className="mt-1 font-serif text-2xl font-semibold">{state.title || t('editor.default_name')}</h3>
          <p className="mt-2 text-sm text-muted">{t('join.text')}</p>
          <div className="mt-5"><MascotPicker value={mascot} onChange={setMascot} /></div>
          <label htmlFor="jname" className="mt-5 block text-sm font-bold">{t('join.name')}</label>
          <input id="jname" value={name} maxLength={24} autoComplete="nickname" placeholder={t('join.name_ph')}
            onChange={e => { setName(e.target.value); setErr(false) }}
            className={`mt-2 w-full rounded-xl border bg-white px-4 py-3 text-base outline-none focus:ring-2 focus:ring-rose/20 ${err ? 'border-rose' : 'border-line focus:border-rose'}`} />
          {err && <p className="mt-1 text-sm font-semibold text-rose-dark">{t('join.name_error')}</p>}
          <button className="btn-rose mt-5 w-full">{t('join.enter')}</button>
          <p className="mt-3 text-center text-xs text-muted">🔒 {t('join.private')}</p>
        </form>
      </Modal>
    </div>
  )
}

function Chat({ open, unread, msgs, onSend, onToggle }: { open: boolean; unread: number; msgs: ChatMsg[]; onSend: (s: string) => void; onToggle: () => void }) {
  const { t } = useI18n()
  const [text, setText] = useState('')
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => { list.current?.scrollTo({ top: 1e6 }) }, [msgs, open])
  if (!open) {
    return (
      <button onClick={onToggle} className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 flex items-center gap-2 rounded-full bg-white px-5 py-3 font-bold shadow-xl">
        💬 {t('chat.open')}
        {unread > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-rose px-1.5 text-xs text-white">{unread}</span>}
      </button>
    )
  }
  return (
    <div className="sheet-in absolute inset-x-3 bottom-[max(.75rem,env(safe-area-inset-bottom))] flex max-h-[45vh] flex-col overflow-hidden rounded-3xl bg-cream shadow-2xl sm:inset-x-auto sm:right-4 sm:w-96 sm:max-h-[60vh]"
      onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()} onKeyUp={e => e.stopPropagation()}>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h3 className="font-bold">{t('chat.title')}</h3>
        <button onClick={onToggle} className="grid h-8 w-8 place-items-center rounded-full hover:bg-paper" aria-label={t('close')}>✕</button>
      </div>
      <div ref={list} className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
        {!msgs.length && <p className="py-4 text-center text-sm text-muted">{t('chat.empty')}</p>}
        {msgs.map(m => (
          <div key={m.key} className={`flex flex-col ${m.me ? 'items-end' : 'items-start'}`}>
            <span className="text-xs font-bold" style={{ color: m.color }}>{m.who}</span>
            <span className={`max-w-[85%] break-words rounded-2xl px-3 py-2 text-sm ${m.me ? 'bg-rose text-white' : 'bg-white ring-1 ring-line'}`}>{m.text}</span>
          </div>
        ))}
      </div>
      <form className="flex gap-2 border-t border-line p-2" onSubmit={e => { e.preventDefault(); onSend(text); setText('') }}>
        <input value={text} onChange={e => setText(e.target.value)} maxLength={300} placeholder={t('chat.ph')} aria-label={t('chat.ph')}
          className="min-w-0 flex-1 rounded-full border border-line bg-white px-4 py-2.5 text-base outline-none focus:border-rose" />
        <button className="btn-rose !px-4 !py-2.5 text-sm" disabled={!text.trim()}>{t('chat.send')}</button>
      </form>
    </div>
  )
}

// Ekrandagi joystik: barmoq yoki sichqoncha bilan suriladi, qo'yib yuborilsa markazga qaytadi.
function Joystick({ onChange }: { onChange: (x: number, y: number) => void }) {
  const base = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const id = useRef(-1)
  const R = 44
  const move = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect()
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2)
    const d = Math.hypot(dx, dy)
    if (d > R) { dx = dx / d * R; dy = dy / d * R }
    setKnob({ x: dx, y: dy })
    onChange(dx / R, dy / R)
  }
  const end = () => { id.current = -1; setKnob({ x: 0, y: 0 }); onChange(0, 0) }
  return (
    <div ref={base} role="application" aria-label="Joystick"
      className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-5 h-32 w-32 touch-none select-none rounded-full bg-white/25 ring-2 ring-white/60 backdrop-blur-sm"
      onPointerDown={e => { e.stopPropagation(); id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); move(e) }}
      onPointerMove={e => e.pointerId === id.current && move(e)}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-white shadow-lg ring-1 ring-ink/10"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
    </div>
  )
}
