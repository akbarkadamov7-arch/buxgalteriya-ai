import * as THREE from 'three'
import type { Mascot, Media, Theme } from '../media'
import { makeAvatar, textSprite, type Avatar } from './avatars'
import { addDecor } from './decor'
import { pbr, envTexture } from './textures'
import { blobShadow, dust, visitors } from './life'
import { roundDot } from './decor'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { buildMuseum, groundAt, insideAny, pushOut, CH, FH, P, type Mats, type Spot } from './building'
import { makeArt, type Art } from './art'
import { buildProposal, type World } from './proposal'

const EYE = 1.65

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

// Bo'rtma (fasetli) rasm ramkasi: teshikli to'rtburchak, qirralari silliqlangan
function frameGeometry(pw: number, ph: number, b: number) {
  const W = pw / 2 + b, H = ph / 2 + b, w = pw / 2, h = ph / 2
  const sh = new THREE.Shape(); sh.moveTo(-W, -H); sh.lineTo(W, -H); sh.lineTo(W, H); sh.lineTo(-W, H); sh.lineTo(-W, -H)
  const hole = new THREE.Path(); hole.moveTo(-w, -h); hole.lineTo(-w, h); hole.lineTo(w, h); hole.lineTo(w, -h); hole.lineTo(-w, -h)
  sh.holes.push(hole)
  const bv = Math.min(0.022, b * 0.35)
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: bv, bevelSegments: 3, curveSegments: 1 })
  g.translate(0, 0, 0.02)
  return g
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

type Slot = { item?: Media; art?: Art; pos: THREE.Vector3; rotY: number; maxW: number; maxH: number }
type VideoSlot = { video: HTMLVideoElement; pos: THREE.Vector3 }

export type PeerView = { key: string; name: string; mascot: Mascot; color: string; x: number; y: number; z: number; yaw: number }
export type MoveState = { x: number; y: number; z: number; yaw: number }
export type MuseumHandle = {
  reset: () => void
  dispose: () => void
  setPeers: (peers: PeerView[]) => void
  setJoy: (x: number, y: number) => void // ekrandagi joystik: -1..1
  bubble: (key: string, text: string) => void // key 'me' — o'zimning personajim
  goTo: (x: number, y: number, z: number) => void
  resend: () => void // joriy joyni qayta yuborish (xonaga ulangandan keyin)
  celebrate: () => void // Marry me: "Ha" — mushaklar
}

export function createMuseum(
  host: HTMLElement,
  opts: {
    items: Media[]; mainId: string | null; title: string; theme: Theme; onReady?: () => void
    mascot: Mascot; color: string; name?: string; onMove?: (s: MoveState) => void; sign?: string
    onFloor?: (floor: number, floors: number) => void
    onRing?: (near: boolean) => void; onBurst?: () => void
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
  scene.fog = new THREE.Fog(pal.bg, pal.fog[0] * 1.8, pal.fog[1] * 1.6)
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 340)

  const disposables: { dispose: () => void }[] = []
  const track = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x)

  // --- Rasm/video yuklash (ikkala dunyo uchun umumiy) ---
  const loader = new THREE.TextureLoader()
  const videos: VideoSlot[] = []
  let pending = opts.items.length
  const done = () => { if (--pending <= 0) opts.onReady?.() }
  if (!pending) setTimeout(() => opts.onReady?.(), 0)
  const attach = (item: Media, mat: THREE.MeshBasicMaterial, obj: THREE.Object3D) => {
    if (item.kind === 'image') {
      loader.load(item.url, tex => {
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
        track(tex); mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true; done()
      }, undefined, done)
      return
    }
    const v = document.createElement('video')
    v.src = item.url; v.muted = true; v.loop = true; v.playsInline = true; v.crossOrigin = 'anonymous'
    const tex = track(new THREE.VideoTexture(v))
    tex.colorSpace = THREE.SRGBColorSpace
    mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true
    v.addEventListener('loadeddata', done, { once: true })
    v.addEventListener('error', done, { once: true })
    v.load()
    const wp = new THREE.Vector3(); obj.updateWorldMatrix(true, false); obj.getWorldPosition(wp)
    videos.push({ video: v, pos: wp })
  }

  const world: World = opts.theme === 'marry'
    ? buildProposal(scene, { items: opts.items, mainId: opts.mainId, sign: opts.sign, title: opts.title, attach, track, crowd: !!opts.onMove, onRing: opts.onRing, onBurst: opts.onBurst })
    : museumWorld()
  const F = world.floors
  let curFloor = -1
  const setFloor = (f: number) => {
    if (f === curFloor) return
    curFloor = f
    world.lights?.(f)
    opts.onFloor?.(f, F)
  }

  // Ko'p qavatli muzey binosi va uning rasmlari
    function museumWorld(): World {
    // --- Materiallar ---
    const fl = track(pbr(pal.floorKind === 'grass' ? 'grass' : pal.floorKind === 'marble' ? 'marble' : 'wood', pal.floor[0], pal.floor[1]))
    const wc = new THREE.Color(pal.wall), wl = '#' + wc.clone().offsetHSL(0, 0, 0.03).getHexString(), wd = '#' + wc.clone().offsetHSL(0, 0, -0.04).getHexString()
    const pl = track(pbr('plaster', wl, wd, 256))
    scene.environment = track(envTexture(pal.neon ? '#1a1c4a' : '#ffffff', '#' + new THREE.Color(pal.bg).getHexString(), '#' + new THREE.Color(pal.ground).getHexString(),
      [{ u: 0.25, v: 0.15, r: 60, c: 'rgba(255,250,235,1)' }, { u: 0.75, v: 0.15, r: 60, c: 'rgba(255,250,235,1)' }, { u: 0.5, v: 0.05, r: 90, c: 'rgba(255,255,255,.9)' }]))
    scene.environmentIntensity = 0.35
    const neon = (c: number, k: number) => (pal.neon ? { emissive: c, emissiveIntensity: k } : {})
    const mats: Mats = {
      wall: track(new THREE.MeshStandardMaterial({ map: pl.map, normalMap: pl.normalMap, roughnessMap: pl.roughnessMap, roughness: 1, normalScale: new THREE.Vector2(0.6, 0.6) })),
      floor: track(new THREE.MeshStandardMaterial({ map: fl.map, normalMap: fl.normalMap, roughnessMap: fl.roughnessMap, roughness: pal.floorKind === 'grass' ? 1 : 0.9, metalness: 0 })),
      ceil: track(new THREE.MeshStandardMaterial({ color: pal.ceil, roughness: 1 })),
      skirt: track(new THREE.MeshStandardMaterial({ color: pal.skirt, metalness: pal.metal * 0.5, roughness: 0.5, ...neon(pal.skirt, 0.8) })),
      stair: track(new THREE.MeshStandardMaterial({ color: pal.floorKind === 'grass' ? 0xd8cfbf : new THREE.Color(pal.floor[0]).getHex(), roughness: 0.45 })),
      rail: track(new THREE.MeshStandardMaterial({ color: pal.metal > 0.4 ? pal.frame : 0x8d939b, metalness: 0.8, roughness: 0.3, ...neon(pal.frame, 0.9) })),
      glass: track(new THREE.MeshStandardMaterial({ color: 0xdff3ff, transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false })),
      lamp: track(new THREE.MeshBasicMaterial({ color: pal.strip })),
      door: track(new THREE.MeshStandardMaterial({ color: opts.theme === 'space' ? 0x1d2148 : 0x5b3a26, roughness: 0.5 })),
      sky: track(new THREE.MeshBasicMaterial({ color: opts.theme === 'dark' ? 0x3d3128 : 0xf4fbff })),
    }
  
    // --- Joylashtirish ---
    const mainItem = opts.items.find(i => i.id === opts.mainId && i.kind === 'image') ?? opts.items.find(i => i.kind === 'image') ?? null
    const rest = opts.items.filter(i => i !== mainItem)
    const F = rest.length > 14 ? 3 : 2
    const bld = buildMuseum(scene, F, mats, !pal.ceiling, track)
    const arts = Array.from({ length: 10 }, (_, i) => makeArt(opts.theme, i))
    arts.forEach(a => track(a.tex))
  
    // Rasmlarni qavatlarga teng taqsimlash, bo'sh devorlarga bezak kartinalar
    const byFloor: Spot[][] = Array.from({ length: F }, () => [])
    bld.spots.slice().sort((a, b) => a.order - b.order).forEach(s => byFloor[s.floor].push(s))
    const slots: Slot[] = []
    let k = 0, artN = 0
    for (let f = 0; f < F; f++) {
      const list = byFloor[f]
      const q = Math.min(list.length, Math.floor(rest.length / F) + (f < rest.length % F ? 1 : 0))
      const used = new Set<number>()
      for (let i = 0; i < q; i++) {
        let idx = Math.min(list.length - 1, Math.floor((i + 0.5) * list.length / q))
        while (used.has(idx)) idx = (idx + 1) % list.length
        used.add(idx)
        slots.push({ item: rest[k++], ...list[idx] })
      }
      list.forEach((s, j) => { if (!used.has(j) && (j + f) % 3 !== 0) slots.push({ art: arts[artN++ % arts.length], ...s }) })
    }
    if (mainItem) slots.push({ item: mainItem, pos: bld.main.clone().setY(bld.top + 1.95), rotY: 0, maxW: 3.6, maxH: 2.4 })
  
    // Muzey nomi: atrium ichida, birinchi qavat balkoni chetida osilgan
    const signTex = track(signTexture(opts.title, pal.sign, pal.signBg))
    const sign = new THREE.Mesh(track(new THREE.PlaneGeometry(5.2, 0.97)), track(new THREE.MeshBasicMaterial({ map: signTex, transparent: true })))
    sign.position.copy(bld.banner); scene.add(sign)
  
    // --- Yorug'lik ---
    scene.add(new THREE.HemisphereLight(0xffffff, pal.ground, pal.amb))
    const sun = new THREE.DirectionalLight(0xffffff, pal.ceiling ? 0.35 : 0.9)
    sun.position.set(6, 30, 8); scene.add(sun)
    const roomLights = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(pal.lamp, pal.lampI * 1.5, 14, 1.4); scene.add(l); return l })
    const atriumTop = new THREE.PointLight(pal.lamp, pal.lampI * 1.2, 22, 1.2)
    atriumTop.position.set(0, F * FH - 1.2, -11); scene.add(atriumTop)
  
    // --- Bezaklar ---
    const decor = addDecor(scene, { theme: opts.theme, floors: F, FH, CH, top: bld.top, main: bld.main })
  
    // --- Rasmlar ---
    const frameMat = track(new THREE.MeshStandardMaterial({ color: pal.frame, roughness: 0.4, metalness: pal.metal, ...neon(pal.frame, 0.9) }))
    const glowTex = pal.glow ? track(glowTexture()) : null
    const glowMat = glowTex ? track(new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })) : null
    const lampBar = track(new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 0.8, roughness: 0.3 }))
    const unitBox = track(new THREE.BoxGeometry(1, 1, 1))
    const matBoard = track(new THREE.MeshStandardMaterial({ color: 0xf7f3ec, roughness: 0.95 }))
  
    for (const s of slots) {
      const ar = s.item ? s.item.w / s.item.h : s.art!.w / s.art!.h
      let pw = s.maxW, ph = pw / ar
      if (ph > s.maxH) { ph = s.maxH; pw = ph * ar }
      const g = new THREE.Group()
      g.position.copy(s.pos); g.rotation.y = s.rotY
      const border = s.item ? 0.08 : 0.06
      const frame = new THREE.Mesh(track(frameGeometry(pw, ph, border)), frameMat); g.add(frame)
      if (s.item) {
        // oq paspartu
        const mt = new THREE.Mesh(unitBox, matBoard); mt.scale.set(pw + 0.05, ph + 0.05, 0.01); mt.position.z = 0.045; g.add(mt)
      }
      const mat = track(new THREE.MeshBasicMaterial({ color: 0xdddddd }))
      const pic = new THREE.Mesh(track(new THREE.PlaneGeometry(pw, ph)), mat)
      pic.position.z = 0.056; g.add(pic)
      // rasm chirog'i
      const bar = new THREE.Mesh(unitBox, lampBar)
      bar.scale.set(Math.min(pw * 0.5, 1.1), 0.045, 0.06); bar.position.set(0, ph / 2 + border + 0.16, 0.16); g.add(bar)
      if (glowMat) {
        const gl = new THREE.Mesh(track(new THREE.PlaneGeometry(pw + 1.6, ph + 1.6)), glowMat)
        gl.position.set(0, 0.35, 0.004); g.add(gl)
      }
      scene.add(g)
  
      if (s.art) { mat.map = s.art.tex; mat.color.set(0xffffff); continue }
      attach(s.item!, mat, pic)
    }
  
    return {
    views: slots.filter(s => !!s.art || !!s.item).map(s => ({ pos: s.pos, rotY: s.rotY })),
    dust: { x0: -P.AX + 0.5, x1: P.AX - 0.5, y0: 0.3, y1: F * FH - 0.5, z0: P.GZ + 0.5, z1: P.AZ0 - 0.5 },
    floors: F, regions: bld.regions, solids: bld.solids, cam: bld.cam, obstacles: decor.obstacles,
    start: new THREE.Vector3(opts.onMove ? 1.2 + (Math.random() - 0.5) * 2 : 1.2, 0, -4),
    lights: f => bld.lights(f).forEach((p, i) => roomLights[i].position.copy(p)),
    update: decor.update, dispose: decor.dispose,
  }
  }

  // --- Boshqaruv ---
  let yaw = 0, pitch = 0, heading = 0
  // mehmonlar bir-birining ustiga tushmasin: kirish joyi biroz tasodifiy (world.start)
  const pos = world.start.clone() // y — oyoq balandligi
  let visY = 0
  const keys = new Set<string>()
  const third = opts.mascot !== 'none'
  if (third) pitch = -0.12
  const me: Avatar | null = third ? makeAvatar(opts.mascot, opts.color) : null
  if (me) { me.group.add(blobShadow(opts.mascot === 'person' ? 0.34 : 0.4)); scene.add(me.group) }

  // Jonlilik: chang zarralari va rasmlarni tomosha qiladigan mehmonlar (faqat muzeyda)
  const dustFx = world.dust ? dust(scene, world.dust, 700, opts.theme === 'space' ? 0x9fd8ff : 0xfff0d0, roundDot()) : null
  const crowd = world.views ? visitors(scene, world, world.views, F >= 3 ? 7 : 5, world.start) : null

  // Post-effekt: yorug' joylar atrofida yumshoq nur (bloom)
  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  const bloomCfg: Record<string, [number, number, number]> = {
    marry: [0.6, 0.5, 0.9], dark: [0.55, 0.5, 0.75], space: [0.8, 0.6, 0.6], classic: [0.45, 0.5, 0.8],
    light: [0.22, 0.4, 0.92], rose: [0.22, 0.4, 0.92], garden: [0.18, 0.4, 0.94],
  }
  const [bs, br, bt] = bloomCfg[opts.theme] ?? [0.3, 0.4, 0.9]
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), bs, br, bt)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  // Boshqa mehmonlar
  type Remote = { av: Avatar; label: ReturnType<typeof textSprite>; mascot: Mascot; color: string; name: string; x: number; y: number; z: number; yaw: number; tx: number; ty: number; tz: number; tyaw: number; speed: number }
  const remotes = new Map<string, Remote>()
  const bubbles = new Map<string, { sp: ReturnType<typeof textSprite>; until: number }>()
  function dropRemote(k: string) {
    const r = remotes.get(k); if (!r) return
    scene.remove(r.av.group); r.av.dispose(); r.label.dispose(); remotes.delete(k)
    const b = bubbles.get(k); if (b) { b.sp.sprite.removeFromParent(); b.sp.dispose(); bubbles.delete(k) }
  }
  const joy = { x: 0, y: 0 }
  const others: THREE.Vector3[] = []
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
    if (look.id < 0) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY })
  }
  const onMove = (e: PointerEvent) => {
    if (e.pointerId === look.id) {
      const k = isTouch(e) ? 0.006 : 0.004
      yaw -= (e.clientX - look.x) * k
      pitch = Math.max(-1.1, Math.min(1.1, pitch - (e.clientY - look.y) * k))
      look.x = e.clientX; look.y = e.clientY
    }
  }
  const onUp = (e: PointerEvent) => { if (e.pointerId === look.id) look.id = -1 }
  addEventListener('keydown', onKey); addEventListener('keyup', onKey)
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp)

  // Birinchi bosishda videolar ovozini yoqish (brauzer siyosati)
  const unmute = () => { videos.forEach(v => (v.video.muted = false)); el.removeEventListener('pointerdown', unmute) }
  el.addEventListener('pointerdown', unmute)

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight
    renderer.setSize(w, h); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize()

  const R = 0.35 // o'yinchi radiusi
  // Siljishga urinish: devor/to'siqdan itarib, ostida pol bo'lsa qabul qilinadi
  function attempt(x: number, z: number, y: number) {
    const p = { x, z }
    pushOut(p, y, R, world.solids, world.obstacles)
    const g = groundAt(world.regions, p.x, p.z, y)
    return g === null ? null : { x: p.x, z: p.z, y: g }
  }

  const clock = new THREE.Clock()
  let lastSent = 0, sent: MoveState = { x: NaN, y: NaN, z: NaN, yaw: NaN }
  let raf = 0, camK = 1
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), head = new THREE.Vector3(), want = new THREE.Vector3(), feet = new THREE.Vector3()
  setFloor(0)
  if ((window as any).__museumDebug) (window as any).__museumTeleport = (x: number, y: number, z: number, yw: number, pt = -0.12) => { pos.set(x, y, z); visY = y; yaw = yw; heading = yw; pitch = pt }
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
    const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len }
    fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw))
    right.set(Math.cos(yaw), 0, -Math.sin(yaw))
    const speed = 2.8
    const moving = Math.abs(mx) + Math.abs(my) > 0.1
    if (moving) {
      const dx = (fwd.x * -my + right.x * mx) * speed * dt, dz = (fwd.z * -my + right.z * mx) * speed * dt
      // personaj yuradigan tomonga qaraydi (orqaga yursa — orqaga)
      const target = Math.atan2(-dx, -dz)
      let dh = target - heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh))
      heading += dh * Math.min(1, dt * 12)
      const r = attempt(pos.x + dx, pos.z + dz, pos.y) ?? attempt(pos.x + dx, pos.z, pos.y) ?? attempt(pos.x, pos.z + dz, pos.y)
      if (r) pos.set(r.x, r.y, r.z)
    }
    visY += (pos.y - visY) * Math.min(1, dt * 14)
    setFloor(Math.max(0, Math.min(F - 1, Math.floor(pos.y / FH + 0.3))))
    const t = clock.elapsedTime
    if (me) {
      me.group.position.set(pos.x, visY, pos.z)
      me.group.rotation.y = heading + Math.PI
      me.animate(t, moving ? speed : 0)
      // kamera orqada va biroz yuqorida; devor/shiftga kirib ketmaydi
      head.set(pos.x, visY + 1.5, pos.z)
      want.copy(head).addScaledVector(fwd, -2.5); want.y += 0.45
      let free = 1
      for (let i = 1; i <= 14; i++) {
        const k = i / 14
        if (insideAny(head.x + (want.x - head.x) * k, head.y + (want.y - head.y) * k, head.z + (want.z - head.z) * k, world.cam, 0.2)) { free = (i - 1) / 14; break }
      }
      camK = free < camK ? free : camK + (free - camK) * Math.min(1, dt * 3)
      camera.position.copy(head).lerp(want, camK)
      me.group.visible = camK > 0.3
    } else {
      const bob = moving ? Math.sin(t * 9) * 0.025 : 0
      camera.position.set(pos.x, visY + EYE + bob, pos.z)
    }
    camera.rotation.set(pitch, yaw, 0, 'YXZ')

    // boshqa mehmonlarni silliq siljitish
    for (const r of remotes.values()) {
      const px = r.x, pz = r.z
      const k = 1 - Math.exp(-dt * 8)
      r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k; r.z += (r.tz - r.z) * k
      let dy = r.tyaw - r.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.yaw += dy * k
      r.speed = Math.hypot(r.x - px, r.z - pz) / Math.max(dt, 1e-3)
      r.av.group.position.set(r.x, r.y, r.z); r.av.group.rotation.y = r.yaw + Math.PI
      // kameraga juda yaqin turgan mehmon ko'rinishni to'smasin
      r.av.group.visible = Math.hypot(r.x - camera.position.x, r.y + 1.2 - camera.position.y, r.z - camera.position.z) > 0.9
      r.av.animate(t, r.speed > 0.3 ? r.speed : 0)
    }
    const now = performance.now()
    for (const [k, b] of bubbles) {
      if (now > b.until) { b.sp.sprite.removeFromParent(); b.sp.dispose(); bubbles.delete(k) }
    }

    let oi = 0
    for (const r of remotes.values()) { (others[oi] ??= new THREE.Vector3()).set(r.x, r.y, r.z); oi++ }
    others.length = oi
    world.update(t, dt, feet.set(pos.x, pos.y, pos.z), others)

    // o'z holatimni yuborish (~10 marta/s, faqat o'zgarsa)
    if (opts.onMove && now - lastSent > 100) {
      const st = { x: +pos.x.toFixed(2), y: +pos.y.toFixed(2), z: +pos.z.toFixed(2), yaw: +(me ? heading : yaw).toFixed(2) }
      if (st.x !== sent.x || st.y !== sent.y || st.z !== sent.z || st.yaw !== sent.yaw) { opts.onMove(st); sent = st; lastSent = now }
    }
    if (import.meta.env.DEV || (window as any).__museumDebug) (window as any).__museumPos = { x: pos.x, y: pos.y, z: pos.z, yaw, floor: curFloor, floors: F, cam: camera.position.toArray(), remotes: [...remotes.values()].map(r => [r.name, r.x, r.y, r.z]) }

    // Videolar 3 metrgacha yaqinlashganda o'zi qo'yiladi
    for (const v of videos) {
      const near = v.pos.distanceTo(camera.position) < 3.2
      if (near && v.video.paused) v.video.play().catch(() => {})
      else if (!near && !v.video.paused) v.video.pause()
    }
    dustFx?.update(t, dt); crowd?.update(t, dt, feet)
    composer.render()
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
          av.group.add(blobShadow(p.mascot === 'person' ? 0.34 : 0.4))
          const label = textSprite(p.name || '…', { color: p.color })
          label.sprite.position.y = av.height + 0.15
          av.group.add(label.sprite); scene.add(av.group)
          r = { av, label, mascot: p.mascot, color: p.color, name: p.name, x: p.x, y: p.y, z: p.z, yaw: p.yaw, tx: p.x, ty: p.y, tz: p.z, tyaw: p.yaw, speed: 0 }
          remotes.set(p.key, r)
        }
        r.tx = p.x; r.ty = p.y; r.tz = p.z; r.tyaw = p.yaw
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
    resend() { sent = { x: NaN, y: NaN, z: NaN, yaw: NaN } },
    celebrate() { world.celebrate?.() },
    goTo(x, y, z) {
      // sherigining yoniga: bo'sh joy topilguncha atrofini tekshiramiz
      for (const [ox, oz] of [[0, 1.2], [1.2, 0], [-1.2, 0], [0, -1.2], [0.8, 0.8], [-0.8, 0.8], [0, 0]]) {
        const g = groundAt(world.regions, x + ox, z + oz, y)
        if (g === null) continue
        const p = { x: x + ox, z: z + oz }
        pushOut(p, g, R, world.solids, world.obstacles)
        const g2 = groundAt(world.regions, p.x, p.z, g)
        if (g2 === null) continue
        pos.set(p.x, g2, p.z); visY = g2
        yaw = Math.atan2(-(x - p.x), -(z - p.z)); heading = yaw
        return
      }
    },
    reset() { pos.copy(world.start); visY = 0; yaw = 0; heading = 0; pitch = third ? -0.12 : 0 },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect()
      removeEventListener('keydown', onKey); removeEventListener('keyup', onKey)
      videos.forEach(v => { v.video.pause(); v.video.removeAttribute('src'); v.video.load() })
      disposables.forEach(d => d.dispose())
      world.dispose()
      for (const k of [...remotes.keys()]) dropRemote(k)
      for (const b of bubbles.values()) b.sp.dispose()
      me?.dispose(); dustFx?.dispose(); crowd?.dispose(); composer.dispose(); bloom.dispose()
      renderer.dispose(); el.remove()
    },
  }
}
