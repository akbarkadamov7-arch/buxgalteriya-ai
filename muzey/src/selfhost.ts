// O'z serverida (VPS) ishlash rejimi: Claude platformasining imkoniyatlari (window.claude.use) o'rniga
// selfhost/server.mjs bilan gaplashadigan kichik moslama. Faqat `npm run build:selfhost` yig'ilmasida
// ulanadi (VITE_SELFHOST=1); claude.ai'dagi artifact versiyasiga ta'sir qilmaydi.
//   db        — muzeylarni saqlash (/api/doc, /api/list)
//   assets    — rasm/video yuklash (/api/upload), ko'rish: /_blob/<id>
//   user      — brauzerda saqlanadigan tasodifiy id + maxfiy kalit (egasini tanish uchun)
//   room      — "birga sayr": SSE oqimi (/api/room/<nom>) va holat yuborish (POST)
//   downloads — faylni yuklab olish (oddiy <a download>)
/* eslint-disable @typescript-eslint/no-explicit-any */

const KEY = 'galereyam:selfhost-id'
let idMemo: { uid: string; token: string } | null = null
const ident = () => idMemo ??= (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (saved && typeof saved.uid === 'string' && typeof saved.token === 'string') return saved as { uid: string; token: string }
  } catch { /* */ }
  const rnd = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('')
  const v = { uid: 'u' + rnd(15), token: rnd(32) }
  try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* */ }
  return v
})()

const api = (p: string) => new URL('api/' + p, document.baseURI).href
const auth = () => ({ 'x-uid': ident().uid, 'x-token': ident().token })

async function j(r: Response) {
  if (!r.ok) throw new Error('http ' + r.status)
  return r.json()
}

// --- db -------------------------------------------------------------------
const snap = (data: any) => ({ exists: data != null, data: () => data })
const db = {
  doc(path: string) {
    return {
      get: async () => snap((await j(await fetch(api('doc?p=' + encodeURIComponent(path))))).data ?? null),
      set: async (body: any) => { await j(await fetch(api('doc?p=' + encodeURIComponent(path)), { method: 'PUT', headers: { ...auth(), 'content-type': 'application/json' }, body: JSON.stringify(body) })) },
      delete: async () => { await j(await fetch(api('doc?p=' + encodeURIComponent(path)), { method: 'DELETE', headers: auth() })) },
    }
  },
  collection(path: string) {
    let field = 'updatedAt', dir = 'desc', lim = 50
    const q = {
      orderBy(f: string, d = 'asc') { field = f; dir = d; return q },
      limit(n: number) { lim = n; return q },
      onSnapshot(cb: (s: any) => void, err?: (e: any) => void) {
        let alive = true, last = ''
        const tick = async () => {
          try {
            const r = await j(await fetch(api(`list?p=${encodeURIComponent(path)}&f=${field}&d=${dir}&n=${lim}`)))
            const key = JSON.stringify(r.docs)
            if (alive && key !== last) { last = key; cb({ docs: r.docs.map((d: any) => ({ id: d.id, data: () => d.data })) }) }
          } catch (e) { if (alive && !last) err?.(e) }
        }
        tick(); const iv = setInterval(tick, 4000)
        return () => { alive = false; clearInterval(iv) }
      },
    }
    return q
  },
}

// --- assets -----------------------------------------------------------------
const assets = {
  async upload(blob: Blob) {
    return j(await fetch(api('upload'), { method: 'POST', headers: { ...auth(), 'content-type': blob.type || 'application/octet-stream' }, body: blob }))
  },
}

// --- user -------------------------------------------------------------------
const user = {
  id: async () => ident().uid,
  me: async () => ({ id: ident().uid }),
  can: async () => true,
}

// --- room (birga sayr) ------------------------------------------------------
const room = {
  async join(name: string) {
    const peer = Math.random().toString(36).slice(2, 12)
    const url = api(`room/${encodeURIComponent(name)}?peer=${peer}`)
    const listeners = new Set<{ cb: (ch: any) => void; err?: () => void }>()
    let known = new Map<string, any>()
    const es = new EventSource(url)
    es.addEventListener('peers', (ev: MessageEvent) => {
      const list: { peer: string; presence: any }[] = JSON.parse(ev.data)
      const now = new Map(list.map(p => [p.peer, p.presence]))
      const mk = (id: string, pr: any) => ({ peer: id, presence: pr, sameTab: id === peer, kind: 'viewer' })
      const ch = {
        peers: list.map(p => mk(p.peer, p.presence)),
        joined: list.filter(p => !known.has(p.peer)).map(p => mk(p.peer, p.presence)),
        left: [...known.keys()].filter(id => !now.has(id)).map(id => mk(id, known.get(id))),
      }
      known = now
      listeners.forEach(l => l.cb(ch))
    })
    let fails = 0
    es.onerror = () => { if (++fails > 6) listeners.forEach(l => l.err?.()) }
    es.onopen = () => { fails = 0 }
    // holat yuborish: tez-tez keladigan harakatlar birlashtiriladi (eng ko'pi ~8 marta/soniya)
    let pending: any = null, timer = 0
    const flush = () => {
      timer = 0; const body = pending; pending = null
      if (body) fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {})
    }
    return {
      async presence(data: any) { pending = { ...(pending || {}), ...data }; if (!timer) timer = window.setTimeout(flush, 120) },
      onPeers(cb: (ch: any) => void, err?: () => void) { const l = { cb, err }; listeners.add(l); return () => listeners.delete(l) },
      async leave() { listeners.clear(); es.close(); fetch(url, { method: 'DELETE', keepalive: true }).catch(() => {}) },
    }
  },
}

// --- downloads --------------------------------------------------------------
const downloads = {
  async save({ filename, data }: { filename: string; data: Blob }) {
    const u = URL.createObjectURL(data), a = document.createElement('a')
    a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(u), 4000)
  },
}

const caps: Record<string, any> = { db, assets, user, room, downloads }
if (import.meta.env.VITE_SELFHOST === '1') (window as any).claude = { use: async (n: string) => { if (!(n in caps)) throw new Error('no ' + n); return caps[n] } }
