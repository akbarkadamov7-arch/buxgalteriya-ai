// Galereyam — VPS uchun server (Node.js 18+, qo'shimcha paketsiz).
//   node server.mjs            → PORT (standart 8080) da ishlaydi
// Muhit o'zgaruvchilari:
//   PORT        — tinglanadigan port (hosting subdomeni shu portga yo'naltirilgan bo'lishi kerak)
//   HOST        — standart 0.0.0.0
//   DATA_DIR    — ma'lumotlar papkasi (standart ./data): muzeylar, yuklangan rasm/videolar
//   MAX_FILE_MB — bitta fayl chegarasi (standart 40)
//   MAX_DISK_MB — barcha yuklangan fayllar uchun umumiy chegara (standart 1100)
import http from 'node:http'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const WWW = path.join(here, 'www')
const DATA = path.resolve(process.env.DATA_DIR || path.join(here, 'data'))
const PORT = Number(process.env.PORT || 8080), HOST = process.env.HOST || '0.0.0.0'
const MAX_FILE = Number(process.env.MAX_FILE_MB || 40) * 1024 * 1024
const MAX_DISK = Number(process.env.MAX_DISK_MB || 1100) * 1024 * 1024
const BLOBS = path.join(DATA, 'blobs'), DOCS = path.join(DATA, 'docs'), USERS = path.join(DATA, 'users.json')
for (const d of [BLOBS, DOCS]) fs.mkdirSync(d, { recursive: true })

// --- foydalanuvchilar: uid → kalitning sha256 xeshi (birinchi yozishda ro'yxatga olinadi) ----------
let users = {}
try { users = JSON.parse(fs.readFileSync(USERS, 'utf8')) } catch { /* yangi */ }
const sha = s => crypto.createHash('sha256').update(s).digest('hex')
const ID_RE = /^[a-z0-9]{8,32}$/
function authed(req) {
  const uid = String(req.headers['x-uid'] || ''), token = String(req.headers['x-token'] || '')
  if (!ID_RE.test(uid) || token.length < 16 || token.length > 128) return null
  const h = sha(token)
  if (!users[uid]) { users[uid] = h; fs.writeFileSync(USERS, JSON.stringify(users)) }
  return users[uid] === h ? uid : null
}

// --- disk hisobi ---------------------------------------------------------------------------
let used = 0
for (const f of fs.readdirSync(BLOBS)) { try { used += fs.statSync(path.join(BLOBS, f)).size } catch { /* */ } }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2' }
const OK_UPLOAD = /^(image\/(jpeg|png|webp|gif|heic|heif|avif)|video\/(mp4|webm|quicktime))$/

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' })
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body))
}

// fayl berish (Range bilan — iPhone video uchun shart)
async function serveFile(req, res, file, type, cache) {
  let st
  try { st = await fsp.stat(file); if (!st.isFile()) throw 0 } catch { return send(res, 404, { error: 'not found' }) }
  const headers = { 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': cache, 'x-content-type-options': 'nosniff' }
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
  if (m) {
    let a = m[1] ? Number(m[1]) : st.size - Number(m[2]), b = m[1] && m[2] ? Number(m[2]) : st.size - 1
    if (!m[1]) b = st.size - 1
    if (isNaN(a) || a < 0 || a > b || b >= st.size) { res.writeHead(416, { 'content-range': `bytes */${st.size}` }); return res.end() }
    res.writeHead(206, { ...headers, 'content-range': `bytes ${a}-${b}/${st.size}`, 'content-length': b - a + 1 })
    if (req.method === 'HEAD') return res.end()
    return fs.createReadStream(file, { start: a, end: b }).pipe(res)
  }
  res.writeHead(200, { ...headers, 'content-length': st.size })
  if (req.method === 'HEAD') return res.end()
  fs.createReadStream(file).pipe(res)
}

function readBody(req, limit) {
  return new Promise((ok, no) => {
    const parts = []; let n = 0
    req.on('data', c => { n += c.length; if (n > limit) { no(Object.assign(new Error('too big'), { code: 413 })); req.destroy() } else parts.push(c) })
    req.on('end', () => ok(Buffer.concat(parts)))
    req.on('error', no)
  })
}

// --- muzey hujjatlari: museums/<egasi>/list/<id> ----------------------------------------------
const DOC_RE = /^museums\/([a-z0-9]{8,32})\/list\/([a-z0-9]{6,24})$/
const LIST_RE = /^museums\/([a-z0-9]{8,32})\/list$/
const docFile = (owner, id) => path.join(DOCS, owner, id + '.json')

async function handleDoc(req, res, url) {
  const m = DOC_RE.exec(url.searchParams.get('p') || '')
  if (!m) return send(res, 400, { error: 'bad path' })
  const [, owner, id] = m, file = docFile(owner, id)
  if (req.method === 'GET') {
    try { return send(res, 200, { data: JSON.parse(await fsp.readFile(file, 'utf8')) }) } catch { return send(res, 200, { data: null }) }
  }
  const uid = authed(req)
  if (uid !== owner) return send(res, 403, { error: 'forbidden' })
  if (req.method === 'PUT') {
    const body = await readBody(req, 64 * 1024)
    let data; try { data = JSON.parse(body.toString('utf8')) } catch { return send(res, 400, { error: 'bad json' }) }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return send(res, 400, { error: 'bad doc' })
    await fsp.mkdir(path.dirname(file), { recursive: true })
    await fsp.writeFile(file, JSON.stringify(data))
    return send(res, 200, { ok: true })
  }
  if (req.method === 'DELETE') { await fsp.rm(file, { force: true }); return send(res, 200, { ok: true }) }
  send(res, 405, { error: 'method' })
}

async function handleList(res, url) {
  const m = LIST_RE.exec(url.searchParams.get('p') || '')
  if (!m) return send(res, 400, { error: 'bad path' })
  const dir = path.join(DOCS, m[1]), field = url.searchParams.get('f') === 'createdAt' ? 'createdAt' : 'updatedAt'
  const desc = url.searchParams.get('d') !== 'asc', n = Math.min(100, Number(url.searchParams.get('n')) || 50)
  let docs = []
  try {
    for (const f of await fsp.readdir(dir)) {
      if (!f.endsWith('.json')) continue
      try { docs.push({ id: f.slice(0, -5), data: JSON.parse(await fsp.readFile(path.join(dir, f), 'utf8')) }) } catch { /* */ }
    }
  } catch { /* hali yo'q */ }
  docs.sort((a, b) => ((a.data[field] || 0) - (b.data[field] || 0)) * (desc ? -1 : 1))
  send(res, 200, { docs: docs.slice(0, n) })
}

// --- fayl yuklash ---------------------------------------------------------------------------
async function handleUpload(req, res) {
  if (!authed(req)) return send(res, 403, { error: 'forbidden' })
  const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()
  if (!OK_UPLOAD.test(type)) return send(res, 415, { error: 'type' })
  const len = Number(req.headers['content-length'] || 0)
  if (len > MAX_FILE) return send(res, 413, { error: 'too big' })
  if (used + (len || MAX_FILE) > MAX_DISK) return send(res, 507, { error: 'disk full' })
  const body = await readBody(req, MAX_FILE)
  const id = crypto.randomBytes(15).toString('base64url')
  await fsp.writeFile(path.join(BLOBS, id), body)
  await fsp.writeFile(path.join(BLOBS, id + '.type'), type)
  used += body.length
  send(res, 200, { id })
}

async function handleBlob(req, res, id) {
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(id)) return send(res, 404, { error: 'not found' })
  let type = 'application/octet-stream'
  try { type = (await fsp.readFile(path.join(BLOBS, id + '.type'), 'utf8')).trim() } catch { /* */ }
  serveFile(req, res, path.join(BLOBS, id), type, 'public, max-age=31536000, immutable')
}

// --- "birga sayr" xonalari: SSE orqali hamma ishtirokchilarning holati ------------------------
const rooms = new Map() // nom → { peers: Map<peer, {presence, res}>, timer }
function broadcast(name) {
  const r = rooms.get(name); if (!r || r.timer) return
  r.timer = setTimeout(() => {
    r.timer = null
    const list = [...r.peers].map(([peer, p]) => ({ peer, presence: p.presence }))
    const msg = `event: peers\ndata: ${JSON.stringify(list)}\n\n`
    for (const p of r.peers.values()) p.res.write(msg)
  }, 80)
}
async function handleRoom(req, res, name, url) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(name)) return send(res, 400, { error: 'bad room' })
  const peer = url.searchParams.get('peer') || ''
  if (!/^[a-z0-9]{4,16}$/.test(peer)) return send(res, 400, { error: 'bad peer' })
  let r = rooms.get(name)
  if (req.method === 'GET') {
    if (!r) rooms.set(name, r = { peers: new Map(), timer: null })
    if (r.peers.size >= 12) return send(res, 429, { error: 'room full' })
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' })
    res.write('retry: 2000\n\n')
    r.peers.set(peer, { presence: r.peers.get(peer)?.presence || {}, res })
    broadcast(name)
    const ping = setInterval(() => res.write(': ping\n\n'), 15000)
    req.on('close', () => {
      clearInterval(ping)
      if (r.peers.get(peer)?.res === res) r.peers.delete(peer)
      if (!r.peers.size) { clearTimeout(r.timer); rooms.delete(name) } else broadcast(name)
    })
    return
  }
  if (req.method === 'POST') {
    const p = r?.peers.get(peer)
    if (!p) return send(res, 404, { error: 'not joined' })
    let data; try { data = JSON.parse((await readBody(req, 4096)).toString('utf8')) } catch { return send(res, 400, { error: 'bad json' }) }
    if (data && typeof data === 'object' && !Array.isArray(data)) { Object.assign(p.presence, data); broadcast(name) }
    return send(res, 200, { ok: true })
  }
  if (req.method === 'DELETE') {
    const p = r?.peers.get(peer)
    if (p) { p.res.end(); r.peers.delete(peer); if (r.peers.size) broadcast(name) }
    return send(res, 200, { ok: true })
  }
  send(res, 405, { error: 'method' })
}

// --- yo'naltirish -----------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x')
    const p = decodeURIComponent(url.pathname)
    if (p === '/api/doc') return await handleDoc(req, res, url)
    if (p === '/api/list') return await handleList(res, url)
    if (p === '/api/upload' && req.method === 'POST') return await handleUpload(req, res)
    if (p.startsWith('/api/room/')) return await handleRoom(req, res, p.slice(10), url)
    if (p.startsWith('/_blob/')) return await handleBlob(req, res, p.slice(7))
    if (p.startsWith('/api/')) return send(res, 404, { error: 'not found' })
    // sayt fayllari
    const rel = p === '/' ? 'index.html' : p.slice(1)
    const file = path.join(WWW, rel)
    if (!file.startsWith(WWW + path.sep)) return send(res, 403, { error: 'forbidden' })
    const ext = path.extname(file).toLowerCase()
    const cache = rel === 'index.html' ? 'no-cache' : rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=86400'
    if (!fs.existsSync(file)) return serveFile(req, res, path.join(WWW, 'index.html'), TYPES['.html'], 'no-cache')
    return await serveFile(req, res, file, TYPES[ext] || 'application/octet-stream', cache)
  } catch (e) {
    if (!res.headersSent) send(res, e.code === 413 ? 413 : 500, { error: e.code === 413 ? 'too big' : 'server' })
    else res.end()
  }
})
server.requestTimeout = 0 // SSE oqimlari uzoq yashaydi
server.listen(PORT, HOST, () => console.log(`Galereyam: http://${HOST}:${PORT}  (ma'lumotlar: ${DATA})`))
