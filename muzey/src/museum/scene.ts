import * as THREE from 'three'
import type { Mascot, Media, Theme } from '../media'
import { makeAvatar, textSprite, type Avatar } from './avatars'
import { addDecor } from './decor'

// Galereya o'lchamlari (metr)
const W = 6 // koridor kengligi
const H = 3.6 // shift balandligi
const STEP = 3.2 // devordagi rasmlar oralig'i
const EYE = 1.65
const DOOR = 2.2 // zal eshigi kengligi
const PER_HALL = 6 // har zaldagi rasmlar soni

type Pal = {
  wall: number; floor: [string, string]; floorKind: 'wood' | 'marble' | 'grass'; ceiling: boolean; ceil: number
  frame: number; metal: number; neon?: boolean; bg: number; fog: [number, number]; amb: number; ground: number
  sign: string; signBg: string; lamp: number; lampI: number; strip: number; glow: boolean; skirt: number
}
const PALETTE: Record<Theme, Pal> = {
  light: { wall: 0xf7f2ea, floor: ['#c9a27a', '#b88f66'], floorKind: 'wood', ceiling: true, ceil: 0xffffff, frame: 0xffffff, metal: 0, bg: 0xf6f1ea, fog: [10, 40], amb: 1.25, ground: 0xd8c8b4, sign: '#1f1b16', signBg: '#fbf8f3', lamp: 0xfff4e6, lampI: 6, strip: 0xffffff, glow: false, skirt: 0xe8ddcf },
  dark: { wall: 0x2b2420, floor: ['#3b2a1e', '#2f2118'], floorKind: 'wood', ceiling: true, ceil: 0x15110e, frame: 0xb98b4e, metal: 0.6, bg: 0x0c0907, fog: [10, 40], amb: 0.6, ground: 0x221a14, sign: '#f6e3c0', signBg: '#1a1411', lamp: 0xffc98a, lampI: 4, strip: 0x3a2e24, glow: true, skirt: 0x1a1411 },
  rose: { wall: 0xfbe3e7, floor: ['#e6c0b0', '#d9ad9c'], floorKind: 'wood', ceiling: true, ceil: 0xfff6f7, frame: 0xfffafa, metal: 0, bg: 0xfde7ea, fog: [10, 40], amb: 1.15, ground: 0xe8b8c0, sign: '#c23249', signBg: '#fff6f7', lamp: 0xfff0f2, lampI: 6, strip: 0xffffff, glow: false, skirt: 0xf3cdd4 },
  classic: { wall: 0x7a1f2b, floor: ['#f2efe9', '#2b2b2e'], floorKind: 'marble', ceiling: true, ceil: 0xf6efe2, frame: 0xc9a14a, metal: 0.8, bg: 0x1b0e10, fog: [12, 45], amb: 0.95, ground: 0x3a2020, sign: '#c9a14a', signBg: '#2a1014', lamp: 0xffe2b0, lampI: 6, strip: 0xfff3d6, glow: true, skirt: 0xc9a14a },
  garden: { wall: 0xdfe9d6, floor: ['#7fb069', '#6a9c58'], floorKind: 'grass', ceiling: false, ceil: 0xffffff, frame: 0xffffff, metal: 0, bg: 0xaed8f2, fog: [18, 70], amb: 1.45, ground: 0x7fb069, sign: '#2f5d2a', signBg: '#f6fbf2', lamp: 0xfffbe8, lampI: 3, strip: 0xffffff, glow: false, skirt: 0x8a6b4a },
  space: { wall: 0x1a1c3a, floor: ['#22265a', '#15173a'], floorKind: 'marble', ceiling: false, ceil: 0x000000, frame: 0x7df9ff, metal: 0.2, neon: true, bg: 0x05061a, fog: [25, 90], amb: 0.75, ground: 0x0a0b20, sign: '#7df9ff', signBg: '#0b0d2a', lamp: 0x9fb4ff, lampI: 5, strip: 0x7df9ff, glow: true, skirt: 0x7df9ff },
  marry: { wall: 0xfff3f0, floor: ['#f6e8e2', '#ead5cc'], floorKind: 'marble', ceiling: true, ceil: 0xfffafa, frame: 0xe8c68e, metal: 0.5, bg: 0xffeef1, fog: [10, 40], amb: 1.2, ground: 0xf0c8cf, sign: '#c23249', signBg: '#fffafa', lamp: 0xfff0e8, lampI: 6, strip: 0xffffff, glow: false, skirt: 0xe8c68e },
}

function floorTexture(a: string, b: string, kind: Pal['floorKind'] = 'wood') {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 512
  const g = c.getContext('2d')!
  if (kind !== 'wood') {
    if (kind === 'marble') {
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? b : a; g.fillRect(x * 128, y * 128, 128, 128) }
      g.strokeStyle = 'rgba(255,255,255,.08)'
      for (let k = 0; k < 30; k++) { g.beginPath(); g.moveTo(Math.random() * 512, Math.random() * 512); g.bezierCurveTo(Math.random() * 512, Math.random() * 512, Math.random() * 512, Math.random() * 512, Math.random() * 512, Math.random() * 512); g.stroke() }
    } else {
      g.fillStyle = a; g.fillRect(0, 0, 512, 512)
      for (let k = 0; k < 6000; k++) { g.fillStyle = Math.random() < 0.5 ? b : 'rgba(255,255,255,.12)'; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 5 + Math.random() * 6) }
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    return t
  }
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? a : b
    g.fillRect(0, i * 64, 512, 64)
    g.fillStyle = 'rgba(0,0,0,.08)'
    const off = (i * 173) % 512
    g.fillRect(off, i * 64, 2, 64)
    g.fillRect((off + 256) % 512, i * 64, 2, 64)
    for (let k = 0; k < 40; k++) {
      g.fillStyle = `rgba(0,0,0,${Math.random() * 0.04})`
      g.fillRect(Math.random() * 512, i * 64 + Math.random() * 64, 40 + Math.random() * 120, 1)
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(128, 60, 4, 128, 110, 150)
  r.addColorStop(0, 'rgba(255,220,160,0.75)')
  r.addColorStop(0.5, 'rgba(255,200,130,0.22)')
  r.addColorStop(1, 'rgba(255,200,130,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function signTexture(text: string, fg: string, bg: string) {
  const c = document.createElement('canvas')
  c.width = 1024; c.height = 192
  const g = c.getContext('2d')!
  g.fillStyle = bg
  g.beginPath(); g.roundRect(0, 0, 1024, 192, 28); g.fill()
  g.strokeStyle = fg; g.globalAlpha = 0.25; g.lineWidth = 4
  g.beginPath(); g.roundRect(14, 14, 996, 164, 20); g.stroke(); g.globalAlpha = 1
  g.fillStyle = fg
  let size = 96
  g.font = `600 ${size}px Fraunces, Georgia, serif`
  while (g.measureText(text).width > 900 && size > 40) { size -= 4; g.font = `600 ${size}px Fraunces, Georgia, serif` }
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(text, 512, 100)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

type Slot = { item: Media; pos: THREE.Vector3; rotY: number; maxW: number; maxH: number }
type VideoSlot = { video: HTMLVideoElement; pos: THREE.Vector3 }

export type PeerView = { key: string; name: string; mascot: Mascot; color: string; x: number; z: number; yaw: number }
export type MoveState = { x: number; z: number; yaw: number }
export type MuseumHandle = {
  reset: () => void
  dispose: () => void
  setPeers: (peers: PeerView[]) => void
  setJoy: (x: number, y: number) => void // ekrandagi joystik: -1..1
  bubble: (key: string, text: string) => void // key 'me' — o'zimning personajim
  goTo: (x: number, z: number) => void
  resend: () => void // joriy joyni qayta yuborish (xonaga ulangandan keyin)
}

export function createMuseum(
  host: HTMLElement,
  opts: {
    items: Media[]; mainId: string | null; title: string; theme: Theme; onReady?: () => void
    mascot: Mascot; color: string; name?: string; onMove?: (s: MoveState) => void; sign?: string
  },
): MuseumHandle {
  const pal = PALETTE[opts.theme]
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  host.appendChild(renderer.domElement)
  renderer.domElement.style.touchAction = 'none'

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(pal.bg)
  scene.fog = new THREE.Fog(pal.bg, pal.fog[0], pal.fog[1])
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 100)

  // --- Joylashtirish ---
  const mainItem = opts.items.find(i => i.id === opts.mainId && i.kind === 'image') ?? opts.items.find(i => i.kind === 'image') ?? null
  const rest = opts.items.filter(i => i !== mainItem)
  const ENTRY = 6 // kirish zali (nom yozilgan arka shu yerda)
  const halls = Math.max(1, Math.ceil(rest.length / PER_HALL))
  const slots: Slot[] = []
  const partitions: number[] = [-4.5] // birinchi arka
  let z = -ENTRY
  rest.forEach((item, i) => {
    const inHall = i % PER_HALL
    if (i > 0 && inHall === 0) { z -= 1.2; partitions.push(z); z -= 1.4 }
    if (inHall % 2 === 0) z -= STEP
    const left = inHall % 2 === 0
    slots.push({ item, pos: new THREE.Vector3(left ? -W / 2 + 0.02 : W / 2 - 0.02, 1.7, z), rotY: left ? Math.PI / 2 : -Math.PI / 2, maxW: 2.2, maxH: 1.7 })
  })
  const END = z - 6 // oxirgi zal to'ri
  if (halls > 0 && rest.length) partitions.push(z - 1.6)
  const marry = opts.theme === 'marry'
  if (mainItem) slots.push({ item: mainItem, pos: new THREE.Vector3(0, marry ? 2.25 : 1.85, END + 0.02), rotY: 0, maxW: marry ? 2.6 : 3.6, maxH: marry ? 1.45 : 2.4 })
  const LEN = -END

  // --- Bino ---
  const disposables: { dispose: () => void }[] = []
  const track = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x)
  const wallMat = track(new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.95 }))
  const ftex = track(floorTexture(pal.floor[0], pal.floor[1], pal.floorKind))
  ftex.repeat.set(W / 3, LEN / 3)
  const floorMat = track(new THREE.MeshStandardMaterial({ map: ftex, roughness: pal.floorKind === 'marble' ? 0.25 : pal.floorKind === 'grass' ? 1 : 0.6, metalness: 0.05 }))
  const ceilMat = track(new THREE.MeshStandardMaterial({ color: pal.ceil, roughness: 1 }))
  const plane = (w: number, h: number) => track(new THREE.PlaneGeometry(w, h))

  const floor = new THREE.Mesh(plane(W, LEN), floorMat)
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -LEN / 2); scene.add(floor)
  if (pal.ceiling) {
    const ceil = new THREE.Mesh(plane(W, LEN), ceilMat)
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -LEN / 2); scene.add(ceil)
  }
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(plane(LEN, H), wallMat)
    w.rotation.y = -s * Math.PI / 2; w.position.set(s * W / 2, H / 2, -LEN / 2); scene.add(w)
  }
  const endWall = new THREE.Mesh(plane(W, H), wallMat)
  endWall.position.set(0, H / 2, END); scene.add(endWall)
  const backWall = new THREE.Mesh(plane(W, H), wallMat)
  backWall.rotation.y = Math.PI; backWall.position.set(0, H / 2, 0); scene.add(backWall)

  // Plintus
  const skirtMat = track(new THREE.MeshStandardMaterial({ color: pal.skirt, metalness: pal.metal * 0.5, emissive: pal.neon ? pal.skirt : 0x000000, emissiveIntensity: pal.neon ? 0.8 : 0 }))
  for (const s of [-1, 1]) {
    const sk = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.12, LEN)), skirtMat)
    sk.position.set(s * (W / 2 - 0.02), 0.06, -LEN / 2); scene.add(sk)
  }

  // Zallar orasidagi arkalar
  const partGeo = track(new THREE.BoxGeometry((W - DOOR) / 2, H, 0.3))
  const lintelGeo = track(new THREE.BoxGeometry(DOOR, H - 2.6, 0.3))
  for (const pz of partitions) {
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(partGeo, wallMat)
      p.position.set(s * (DOOR / 2 + (W - DOOR) / 4), H / 2, pz); scene.add(p)
    }
    const l = new THREE.Mesh(lintelGeo, wallMat)
    l.position.set(0, 2.6 + (H - 2.6) / 2, pz); scene.add(l)
  }
  // Muzey nomi birinchi arka tepasida
  const signTex = track(signTexture(opts.title, pal.sign, pal.signBg))
  const sign = new THREE.Mesh(plane(2.4, 0.45), track(new THREE.MeshBasicMaterial({ map: signTex, transparent: true })))
  sign.position.set(0, 2.88, partitions[0] + 0.16); scene.add(sign)

  // --- Yorug'lik ---
  scene.add(new THREE.HemisphereLight(0xffffff, pal.ground, pal.amb))
  const lamps = Math.ceil(LEN / 6)
  const stripMat = track(new THREE.MeshBasicMaterial({ color: pal.strip }))
  const stripGeo = plane(1.2, 0.25)
  for (let i = 0; i < lamps; i++) {
    const lz = -3 - i * 6
    if (pal.ceiling) {
      const strip = new THREE.Mesh(stripGeo, stripMat)
      strip.rotation.x = Math.PI / 2; strip.position.set(0, H - 0.01, lz); scene.add(strip)
    }
    if (i < 8) {
      const pl = new THREE.PointLight(pal.lamp, pal.lampI, 9, 1.6)
      pl.position.set(0, H - 0.3, lz); scene.add(pl)
    }
  }

  // --- Bezaklar ---
  const pairZs = [...new Set(slots.filter(x => x.rotY !== 0).map(x => +x.pos.z.toFixed(2)))]
  const gaps = pairZs.map(z => z + STEP / 2).filter(g => partitions.every(p => Math.abs(g - p) > 0.8) && g < -2.5)
  if (pairZs.length) { const last = pairZs[pairZs.length - 1] - STEP / 2; if (partitions.every(p => Math.abs(last - p) > 0.8)) gaps.push(last) }
  const decor = addDecor(scene, { theme: opts.theme, W, H, END, LEN, partitions, gaps, sign: opts.sign })
  // ustun/daraxt/royalga kirib ketmaslik
  const obstacles: { x: number; z: number; r: number }[] = []
  if (opts.theme === 'classic' || opts.theme === 'garden') for (const g of gaps) for (const s2 of [-1, 1]) obstacles.push({ x: s2 * (W / 2 - (opts.theme === 'garden' ? 0.45 : 0.3)), z: g, r: opts.theme === 'garden' ? 0.35 : 0.25 })
  if (marry) obstacles.push({ x: -W / 2 + 1.3, z: END + 4.2 - 0.6, r: 0.95 })

  // --- Rasmlar ---
  const loader = new THREE.TextureLoader()
  const frameMat = track(new THREE.MeshStandardMaterial({ color: pal.frame, roughness: 0.4, metalness: pal.metal, emissive: pal.neon ? pal.frame : 0x000000, emissiveIntensity: pal.neon ? 0.9 : 0 }))
  const glowTex = pal.glow ? track(glowTexture()) : null
  const glowMat = glowTex ? track(new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })) : null
  const videos: VideoSlot[] = []
  const pictures: THREE.Mesh[] = []
  let pending = slots.length
  const done = () => { if (--pending <= 0) opts.onReady?.() }
  if (!pending) opts.onReady?.()

  for (const s of slots) {
    const ar = s.item.w / s.item.h
    let pw = s.maxW, ph = pw / ar
    if (ph > s.maxH) { ph = s.maxH; pw = ph * ar }
    const g = new THREE.Group()
    g.position.copy(s.pos); g.rotation.y = s.rotY
    const border = 0.08
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(pw + border * 2, ph + border * 2, 0.05)), frameMat)
    frame.position.z = 0.025; g.add(frame)
    const mat = track(new THREE.MeshBasicMaterial({ color: 0xdddddd }))
    const pic = new THREE.Mesh(plane(pw, ph), mat)
    pic.position.z = 0.052; g.add(pic); pictures.push(pic)
    if (glowMat) {
      const gl = new THREE.Mesh(plane(pw + 1.6, ph + 1.6), glowMat)
      gl.position.set(0, 0.35, 0.004); g.add(gl)
    }
    scene.add(g)

    if (s.item.kind === 'image') {
      loader.load(s.item.url, tex => {
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
        track(tex); mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true; done()
      }, undefined, done)
    } else {
      const v = document.createElement('video')
      v.src = s.item.url; v.muted = true; v.loop = true; v.playsInline = true; v.crossOrigin = 'anonymous'
      const tex = track(new THREE.VideoTexture(v))
      tex.colorSpace = THREE.SRGBColorSpace
      mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true
      v.addEventListener('loadeddata', done, { once: true })
      v.addEventListener('error', done, { once: true })
      v.load()
      const wp = new THREE.Vector3(); g.updateMatrixWorld(); pic.getWorldPosition(wp)
      videos.push({ video: v, pos: wp })
    }
  }

  // --- Boshqaruv ---
  let yaw = 0, pitch = 0, heading = 0
  const START_Z = -1.6
  // mehmonlar bir-birining ustiga tushmasin: kirishda biroz tasodifiy joy
  const START_X = opts.onMove ? (Math.random() - 0.5) * 1.2 : 0
  const pos = new THREE.Vector3(START_X, EYE, START_Z)
  const keys = new Set<string>()
  // Uchinchi shaxs: personaj tanlangan bo'lsa, kamera uning orqasidan kuzatadi
  const third = opts.mascot !== 'none'
  if (third) pitch = -0.12
  const me: Avatar | null = third ? makeAvatar(opts.mascot, opts.color) : null
  if (me) scene.add(me.group)

  // Boshqa mehmonlar
  type Remote = { av: Avatar; label: ReturnType<typeof textSprite>; mascot: Mascot; color: string; name: string; x: number; z: number; yaw: number; tx: number; tz: number; tyaw: number; speed: number }
  const remotes = new Map<string, Remote>()
  const bubbles = new Map<string, { sp: ReturnType<typeof textSprite>; until: number }>()
  function dropRemote(k: string) {
    const r = remotes.get(k); if (!r) return
    scene.remove(r.av.group); r.av.dispose(); r.label.dispose(); remotes.delete(k)
    const b = bubbles.get(k); if (b) { b.sp.sprite.removeFromParent(); b.sp.dispose(); bubbles.delete(k) }
  }
  const joy = { x: 0, y: 0 }
  const look = { id: -1, x: 0, y: 0 }
  const el = renderer.domElement

  const onKey = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase()
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'ц', 'ф', 'ы', 'в'].includes(k)) {
      e.preventDefault()
      e.type === 'keydown' ? keys.add(k) : keys.delete(k)
    }
  }
  const isTouch = (e: PointerEvent) => e.pointerType === 'touch'
  const onDown = (e: PointerEvent) => {
    el.setPointerCapture(e.pointerId)
    if (look.id < 0) {
      Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY })
    }
  }
  const onMove = (e: PointerEvent) => {
    if (e.pointerId === look.id) {
      const k = isTouch(e) ? 0.006 : 0.004
      yaw -= (e.clientX - look.x) * k
      pitch = Math.max(-1.1, Math.min(1.1, pitch - (e.clientY - look.y) * k))
      look.x = e.clientX; look.y = e.clientY
    }
  }
  const onUp = (e: PointerEvent) => {
    if (e.pointerId === look.id) look.id = -1
  }
  addEventListener('keydown', onKey); addEventListener('keyup', onKey)
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp)

  // Birinchi bosishda videolar ovozini yoqish (brauzer siyosati)
  const unmute = () => { videos.forEach(v => (v.video.muted = false)); el.removeEventListener('pointerdown', unmute) }
  el.addEventListener('pointerdown', unmute)

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize()

  const R = 0.45 // o'yinchi radiusi
  function collide(from: THREE.Vector3, to: THREE.Vector3) {
    to.x = Math.max(-W / 2 + R, Math.min(W / 2 - R, to.x))
    to.z = Math.max(END + R + 0.6, Math.min(-R, to.z))
    for (const o of obstacles) {
      const dx = to.x - o.x, dz = to.z - o.z, dd = Math.hypot(dx, dz), min = o.r + R * 0.8
      if (dd < min && dd > 1e-4) { to.x = o.x + dx / dd * min; to.z = o.z + dz / dd * min }
    }
    for (const pz of partitions) {
      const nearWall = Math.abs(to.z - pz) < 0.15 + R
      if (nearWall && Math.abs(to.x) > DOOR / 2 - R) {
        // eshik ochiqligidan tashqarida — arka devoriga kirmaslik
        // arka devoriga urildi: eshik tomonga sirpanib o'tadi
        if (Math.abs(from.z - pz) >= 0.15 + R) { to.z = from.z; to.x -= Math.sign(to.x) * Math.min(0.06, Math.abs(to.x) - (DOOR / 2 - R) + 0.01) }
        else to.x = Math.sign(to.x) * (DOOR / 2 - R)
      }
    }
  }

  const clock = new THREE.Clock()
  let lastSent = 0, sent: MoveState = { x: NaN, z: NaN, yaw: NaN }
  let raf = 0
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), next = new THREE.Vector3()
  function tick() {
    raf = requestAnimationFrame(tick)
    const dt = Math.min(clock.getDelta(), 0.05)
    let mx = joy.x, my = joy.y
    if (keys.has('w') || keys.has('arrowup') || keys.has('ц')) my -= 1
    if (keys.has('s') || keys.has('arrowdown') || keys.has('ы')) my += 1
    if (keys.has('a') || keys.has('ф')) mx -= 1
    if (keys.has('d') || keys.has('в')) mx += 1
    if (keys.has('arrowleft')) yaw += 1.8 * dt
    if (keys.has('arrowright')) yaw -= 1.8 * dt
    fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw))
    right.set(Math.cos(yaw), 0, -Math.sin(yaw))
    const speed = 2.6
    next.copy(pos).addScaledVector(fwd, -my * speed * dt).addScaledVector(right, mx * speed * dt)
    // personaj yuradigan tomonga qaraydi (orqaga yursa — orqaga)
    if (Math.abs(mx) + Math.abs(my) > 0.1) {
      const dx = next.x - pos.x, dz = next.z - pos.z
      const target = Math.atan2(-dx, -dz)
      let dh = target - heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh))
      heading += dh * Math.min(1, dt * 12)
    }
    collide(pos, next); pos.copy(next)
    const moving = Math.abs(mx) + Math.abs(my) > 0.1
    const t = clock.elapsedTime
    if (me) {
      me.group.position.set(pos.x, 0, pos.z)
      me.group.rotation.y = heading + Math.PI
      me.animate(t, moving ? speed : 0)
      // kamera orqada va biroz yuqorida; devor ichiga kirmasin
      const d = 2.1
      let cx = pos.x - fwd.x * d, cz = pos.z - fwd.z * d
      cx = Math.max(-W / 2 + 0.15, Math.min(W / 2 - 0.15, cx))
      cz = Math.max(END + 0.2, Math.min(-0.15, cz))
      camera.position.set(cx, 1.95, cz)
    } else {
      const bob = moving ? Math.sin(t * 9) * 0.025 : 0
      camera.position.set(pos.x, EYE + bob, pos.z)
    }
    camera.rotation.set(pitch, yaw, 0, 'YXZ')

    // boshqa mehmonlarni silliq siljitish
    for (const r of remotes.values()) {
      const px = r.x, pz = r.z
      const k = 1 - Math.exp(-dt * 8)
      r.x += (r.tx - r.x) * k; r.z += (r.tz - r.z) * k
      let dy = r.tyaw - r.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.yaw += dy * k
      r.speed = Math.hypot(r.x - px, r.z - pz) / Math.max(dt, 1e-3)
      r.av.group.position.set(r.x, 0, r.z); r.av.group.rotation.y = r.yaw + Math.PI
      // kameraga juda yaqin turgan mehmon ko'rinishni to'smasin
      r.av.group.visible = Math.hypot(r.x - camera.position.x, r.z - camera.position.z) > 0.9
      r.av.animate(t, r.speed > 0.3 ? r.speed : 0)
    }
    const now = performance.now()
    for (const [k, b] of bubbles) {
      if (now > b.until) { b.sp.sprite.removeFromParent(); b.sp.dispose(); bubbles.delete(k) }
    }

    decor.update(t, dt, pos)

    // o'z holatimni yuborish (~10 marta/s, faqat o'zgarsa)
    if (opts.onMove && now - lastSent > 100) {
      const st = { x: +pos.x.toFixed(2), z: +pos.z.toFixed(2), yaw: +(me ? heading : yaw).toFixed(2) }
      if (st.x !== sent.x || st.z !== sent.z || st.yaw !== sent.yaw) { opts.onMove(st); sent = st; lastSent = now }
    }
    if (import.meta.env.DEV || (window as any).__museumDebug) (window as any).__museumPos = { x: pos.x, z: pos.z, yaw, END, partitions, cam: camera.position.toArray(), remotes: [...remotes.values()].map(r => [r.name, r.x, r.z, r.tx, r.tz]) }

    // Videolar 3 metrgacha yaqinlashganda o'zi qo'yiladi
    for (const v of videos) {
      const near = v.pos.distanceTo(camera.position) < 3.2
      if (near && v.video.paused) v.video.play().catch(() => {})
      else if (!near && !v.video.paused) v.video.pause()
    }
    renderer.render(scene, camera)
  }
  tick()

  return {
    setPeers(list) {
      const seen = new Set<string>()
      for (const p of list) {
        seen.add(p.key)
        let r = remotes.get(p.key)
        if (r && (r.mascot !== p.mascot || r.color !== p.color || r.name !== p.name)) { dropRemote(p.key); r = undefined }
        if (!r) {
          const av = makeAvatar(p.mascot, p.color)
          const label = textSprite(p.name || '…', { color: p.color })
          label.sprite.position.y = av.height + 0.15
          av.group.add(label.sprite); scene.add(av.group)
          r = { av, label, mascot: p.mascot, color: p.color, name: p.name, x: p.x, z: p.z, yaw: p.yaw, tx: p.x, tz: p.z, tyaw: p.yaw, speed: 0 }
          remotes.set(p.key, r)
        }
        r.tx = p.x; r.tz = p.z; r.tyaw = p.yaw
      }
      for (const k of [...remotes.keys()]) if (!seen.has(k)) dropRemote(k)
    },
    bubble(key, text) {
      const host = key === 'me' ? me : remotes.get(key)?.av
      if (!host) return
      const old = bubbles.get(key); if (old) { old.sp.sprite.removeFromParent(); old.sp.dispose() }
      const sp = textSprite(text.slice(0, 140), { bubble: true })
      const lift = key === 'me' ? 0.15 : 0.15 + (remotes.get(key)?.label.height ?? 0) + 0.05
      sp.sprite.position.y = host.height + lift + sp.height / 2
      host.group.add(sp.sprite)
      bubbles.set(key, { sp, until: performance.now() + 7000 })
    },
    setJoy(x, y) { joy.x = Math.max(-1, Math.min(1, x)); joy.y = Math.max(-1, Math.min(1, y)) },
    resend() { sent = { x: NaN, z: NaN, yaw: NaN } },
    goTo(x, z) {
      const to = new THREE.Vector3(x, EYE, z + 1.2)
      to.x = Math.max(-W / 2 + R, Math.min(W / 2 - R, to.x))
      to.z = Math.max(END + R + 0.6, Math.min(-R, to.z))
      pos.copy(to); yaw = 0; heading = 0
    },
    reset() { pos.set(START_X, EYE, START_Z); yaw = 0; heading = 0; pitch = third ? -0.12 : 0 },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect()
      removeEventListener('keydown', onKey); removeEventListener('keyup', onKey)
      videos.forEach(v => { v.video.pause(); v.video.removeAttribute('src'); v.video.load() })
      disposables.forEach(d => d.dispose())
      decor.dispose()
      for (const k of [...remotes.keys()]) dropRemote(k)
      for (const b of bubbles.values()) b.sp.dispose()
      me?.dispose()
      renderer.dispose(); el.remove()
    },
  }
}
