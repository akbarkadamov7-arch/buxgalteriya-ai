// Claude artifact platformasi imkoniyatlari: db (saqlash), assets (fayllar), room (birga sayr),
// user (kim ko'ryapti), downloads (QR yuklab olish). Oddiy brauzerda (npm run dev) ular yo'q:
// unda sayt mahalliy rejimda ishlaydi — muzey saqlanmaydi, birga sayr bo'lmaydi.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { THEMES, type Media, type MuseumState } from './media'

type Use = (name: string) => Promise<any>
const claudeUse: Use | null = (() => {
  try {
    const c = (window as any).claude
    return c && typeof c.use === 'function' ? (n: string) => c.use(n) : null
  } catch { return null }
})()

const memo = new Map<string, Promise<any>>()
export function cap<T = any>(name: string): Promise<T | null> {
  if (!claudeUse) return Promise.resolve(null)
  if (!memo.has(name)) memo.set(name, claudeUse(name).catch(() => null))
  return memo.get(name)!
}

let uidP: Promise<string | null> | null = null
export function myId(): Promise<string | null> {
  if (!uidP) uidP = cap('user').then(u => (u ? u.id() : null)).catch(() => null)
  return uidP
}

// --- Havola (hash) kodlash: #m-<egasi hex>-<muzey id>. Hash'da faqat harf, raqam va "-" bo'lishi mumkin.
const hex = (s: string) => Array.from(new TextEncoder().encode(s), b => b.toString(16).padStart(2, '0')).join('')
const unhex = (h: string) => new TextDecoder().decode(new Uint8Array((h.match(/../g) ?? []).map(x => parseInt(x, 16))))

export function museumHash(owner: string, id: string) { return `m-${hex(owner)}-${id}` }
export function parseHash(h: string): { owner: string; id: string } | null {
  const m = /^#?m-([0-9a-f]+)-([a-z0-9]{6,24})$/.exec(h)
  if (!m) return null
  try { return { owner: unhex(m[1]), id: m[2] } } catch { return null }
}
export function newId() {
  const a = 'abcdefghijkmnpqrstuvwxyz23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), b => a[b % a.length]).join('')
}

// --- Saqlash ---------------------------------------------------------------
// Yo'l: museums/<egasi id>/list/<muzey id>. Hamma o'qiydi, faqat egasi yozadi (declare qoidalari).

type StoredItem = { assetId: string; kind: 'image' | 'video'; w: number; h: number }
export type StoredMuseum = {
  title: string; theme: MuseumState['theme']; mascot: MuseumState['mascot']
  mainAsset: string | null; items: StoredItem[]; createdAt: number; updatedAt: number; sign?: string
}

const path = (owner: string, id: string) => `museums/${owner}/list/${id}`
const blobUrl = (assetId: string) => '/_blob/' + assetId

export type SaveProgress = (done: number, total: number) => void

export async function saveMuseum(s: MuseumState, onProgress?: SaveProgress): Promise<MuseumState> {
  const [db, assets, uid] = await Promise.all([cap('db'), cap('assets'), myId()])
  if (!db || !assets || !uid) throw new Error('unavailable')
  const toUpload = s.items.filter(m => !m.assetId && m.blob)
  let done = 0
  onProgress?.(0, toUpload.length)
  const items: Media[] = []
  for (const m of s.items) {
    if (!m.assetId && m.blob) {
      const res = await assets.upload(m.blob)
      items.push({ ...m, assetId: res.id })
      onProgress?.(++done, toUpload.length)
    } else items.push(m)
  }
  const id = s.id && s.owner === uid ? s.id : newId()
  const main = items.find(m => m.id === s.mainId)
  const now = Date.now()
  const prev = s.id && s.owner === uid ? await db.doc(path(uid, id)).get().catch(() => null) : null
  const body: StoredMuseum = {
    title: s.title.slice(0, 40), theme: s.theme, mascot: s.mascot, sign: (s.sign ?? '').slice(0, 60),
    mainAsset: main?.assetId ?? null,
    items: items.filter(m => m.assetId).map(m => ({ assetId: m.assetId!, kind: m.kind, w: m.w, h: m.h })),
    createdAt: (prev?.exists && (prev.data().createdAt as number)) || now, updatedAt: now,
  }
  await db.doc(path(uid, id)).set(body)
  return { ...s, items, id, owner: uid }
}

export function fromStored(owner: string, id: string, d: StoredMuseum): MuseumState {
  const items: Media[] = (Array.isArray(d.items) ? d.items : [])
    .filter(i => typeof i?.assetId === 'string' && /^[A-Za-z0-9_-]+$/.test(i.assetId))
    .slice(0, 40)
    .map(i => ({
      id: i.assetId, assetId: i.assetId, kind: i.kind === 'video' ? 'video' : 'image',
      url: blobUrl(i.assetId), w: Number(i.w) || 4, h: Number(i.h) || 3, name: '',
    }))
  const theme = THEMES.includes(d.theme) ? d.theme : 'light'
  const mascot = (['penguin', 'person', 'none'] as const).includes(d.mascot) ? d.mascot : 'penguin'
  const sign = typeof d.sign === 'string' ? d.sign.slice(0, 60) : ''
  return { title: String(d.title ?? '').slice(0, 40), theme, mascot, items, mainId: d.mainAsset ?? null, id, owner, sign }
}

export async function loadMuseum(owner: string, id: string): Promise<MuseumState | null> {
  const db = await cap('db')
  if (!db) return null
  const snap = await db.doc(path(owner, id)).get()
  return snap.exists ? fromStored(owner, id, snap.data() as StoredMuseum) : null
}

export type MineEntry = { id: string; title: string; count: number; cover: string | null; updatedAt: number }

// Mening muzeylarim ro'yxatiga obuna (bir marta). Qaytaradi: obunani bekor qilish.
export async function watchMine(cb: (list: MineEntry[] | null) => void): Promise<() => void> {
  const [db, uid] = await Promise.all([cap('db'), myId()])
  if (!db || !uid) { cb(null); return () => {} }
  return db.collection(`museums/${uid}/list`).orderBy('updatedAt', 'desc').limit(50).onSnapshot(
    (snap: any) => cb(snap.docs.map((d: any) => {
      const x = d.data() as StoredMuseum
      const first = x.mainAsset ?? x.items?.find(i => i.kind === 'image')?.assetId ?? null
      return { id: d.id, title: String(x.title ?? ''), count: x.items?.length ?? 0, cover: first ? blobUrl(first) : null, updatedAt: x.updatedAt ?? 0 }
    })),
    () => cb(null),
  )
}

export async function deleteMuseum(id: string) {
  const [db, uid] = await Promise.all([cap('db'), myId()])
  if (!db || !uid) return
  await db.doc(path(uid, id)).delete()
}

export async function saveFile(filename: string, data: Blob): Promise<boolean> {
  const d = await cap('downloads')
  if (!d) return false
  try { await d.save({ filename, data }); return true } catch { return false }
}
