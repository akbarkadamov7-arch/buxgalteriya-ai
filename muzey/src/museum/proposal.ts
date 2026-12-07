import * as THREE from 'three'
import type { Media } from '../media'
import type { Box, Circle, Region } from './building'
import { roundDot } from './decor'

// "Marry me" — muzey emas: kechki shahar ustidagi tom terrasasi.
// Shamlar yo'lagi va gulbarglar, chiroqchalar osilgan simlar, ipga qisqich bilan
// ilingan polaroid rasmlar, yurak shaklidagi shamlar, gul arkasi, neon yozuv va uzuk.

export type World = {
  floors: number
  regions: Region[]; solids: Box[]; cam: Box[]; obstacles: Circle[]
  start: THREE.Vector3
  lights?: (floor: number) => void
  update: (t: number, dt: number, player: THREE.Vector3) => void
  dispose: () => void
}

type Tr = <T extends { dispose: () => void }>(x: T) => T
type Opts = {
  items: Media[]; mainId: string | null; sign?: string; title: string
  attach: (item: Media, mat: THREE.MeshBasicMaterial, obj: THREE.Object3D) => void
  track: Tr; crowd: boolean
}

const HX = 6.5, Z0 = 0.5, Z1 = -24.5 // terrasa chegarasi
const POLES = [-1, -5, -9, -13, -17, -21]
const ARCH_Z = -21.6, HEART_Z = -18.2

function heartShape(s: number) {
  const h = new THREE.Shape()
  h.moveTo(0, -0.55 * s)
  h.bezierCurveTo(-0.15 * s, -0.35 * s, -0.65 * s, -0.05 * s, -0.62 * s, 0.25 * s)
  h.bezierCurveTo(-0.6 * s, 0.6 * s, -0.15 * s, 0.68 * s, 0, 0.38 * s)
  h.bezierCurveTo(0.15 * s, 0.68 * s, 0.6 * s, 0.6 * s, 0.62 * s, 0.25 * s)
  h.bezierCurveTo(0.65 * s, -0.05 * s, 0.15 * s, -0.35 * s, 0, -0.55 * s)
  return h
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

function fitFont(g: CanvasRenderingContext2D, text: string, max: number, start: number, font: (s: number) => string) {
  let s = start; g.font = font(s)
  while (g.measureText(text).width > max && s > 30) { s -= 4; g.font = font(s) }
  return s
}

export function buildProposal(scene: THREE.Scene, o: Opts): World {
  const tr = o.track
  const up: ((t: number, dt: number, p: THREE.Vector3) => void)[] = []
  const obs: Circle[] = []

  // --- Osmon: quyosh botayotgan payt, yulduzlar, pastda shahar chiroqlari ---
  scene.background = new THREE.Color(0x1a1236)
  scene.fog = new THREE.Fog(0x4a2a5e, 45, 170)
  const skyTex = tr(canvasTex(16, 512, g => {
    const gr = g.createLinearGradient(0, 0, 0, 512)
    ;[[0, '#0f0b2e'], [0.28, '#2c1d5c'], [0.4, '#6b3378'], [0.47, '#d9667a'], [0.5, '#ffb070'], [0.515, '#5a2f56'], [0.6, '#1d1430'], [1, '#0c0918']]
      .forEach(([k, c]) => gr.addColorStop(k as number, c as string))
    g.fillStyle = gr; g.fillRect(0, 0, 16, 512)
  }))
  const sky = new THREE.Mesh(tr(new THREE.SphereGeometry(160, 32, 24)), tr(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })))
  sky.position.y = -12; sky.renderOrder = -1; scene.add(sky)

  const starN = 700, sp = new Float32Array(starN * 3)
  for (let i = 0; i < starN; i++) {
    const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) * 0.9 + 0.12
    v.normalize().multiplyScalar(140); sp.set([v.x, v.y - 12, v.z], i * 3)
  }
  const starG = tr(new THREE.BufferGeometry()); starG.setAttribute('position', new THREE.BufferAttribute(sp, 3))
  const stars = new THREE.Points(starG, tr(new THREE.PointsMaterial({ color: 0xffffff, size: 0.9, map: roundDot(), transparent: true, depthWrite: false, fog: false })))
  scene.add(stars)

  // shahar: qorong'i binolar va ularning derazalari
  const winTex = tr(canvasTex(64, 128, g => {
    g.fillStyle = '#140f22'; g.fillRect(0, 0, 64, 128)
    for (let y = 4; y < 128; y += 8) for (let x = 4; x < 64; x += 8) if (Math.random() < 0.38) {
      g.fillStyle = ['#ffd58a', '#ffe9c4', '#ffb46b', '#cfe3ff'][Math.floor(Math.random() * 4)]; g.fillRect(x, y, 4, 5)
    }
  }))
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping
  const bMat = tr(new THREE.MeshBasicMaterial({ map: winTex }))
  const unit = tr(new THREE.BoxGeometry(1, 1, 1))
  const city = new THREE.InstancedMesh(unit, bMat, 110)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3()
  for (let i = 0; i < 110; i++) {
    const a = Math.random() * Math.PI * 2, r = 32 + Math.random() * 90
    const w = 5 + Math.random() * 9, h = 18 + Math.random() * 30
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI)
    m4.compose(v3.set(Math.cos(a) * r, -34 + h / 2, Math.sin(a) * r - 12), q, s3.set(w, h, w))
    city.setMatrixAt(i, m4)
  }
  scene.add(city)
  const cityN = 1400, cp = new Float32Array(cityN * 3), cc = new Float32Array(cityN * 3)
  const cityCols = [0xffd58a, 0xffb46b, 0xfff1d6, 0xff8fb0].map(c => new THREE.Color(c))
  for (let i = 0; i < cityN; i++) {
    const a = Math.random() * Math.PI * 2, r = 28 + Math.random() * 130
    cp.set([Math.cos(a) * r, -33.5 + Math.random() * 1.5, Math.sin(a) * r - 12], i * 3)
    const c = cityCols[i % 4]; cc.set([c.r, c.g, c.b], i * 3)
  }
  const cityG = tr(new THREE.BufferGeometry())
  cityG.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cityG.setAttribute('color', new THREE.BufferAttribute(cc, 3))
  scene.add(new THREE.Points(cityG, tr(new THREE.PointsMaterial({ size: 0.7, vertexColors: true, map: roundDot(), transparent: true, depthWrite: false }))))

  // --- Terrasa: taxta pol, shisha panjara ---
  const plank = tr(canvasTex(512, 512, g => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#a9744f' : '#b8835c'; g.fillRect(i * 64, 0, 64, 512)
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(i * 64, 0, 2, 512)
      const off = (i * 173) % 512; g.fillRect(i * 64, off, 64, 2)
      for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(60,30,10,${Math.random() * 0.08})`; g.fillRect(i * 64 + Math.random() * 64, Math.random() * 512, 1, 60 + Math.random() * 120) }
    }
  }))
  plank.wrapS = plank.wrapT = THREE.RepeatWrapping; plank.repeat.set((2 * HX) / 3, (Z0 - Z1) / 3)
  const deck = new THREE.Mesh(tr(new THREE.PlaneGeometry(2 * HX, Z0 - Z1)), tr(new THREE.MeshStandardMaterial({ map: plank, roughness: 0.7 })))
  deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0, (Z0 + Z1) / 2); scene.add(deck)
  const stone = tr(new THREE.MeshStandardMaterial({ color: 0x3a2a3e, roughness: 0.9 }))
  const base = new THREE.Mesh(unit, stone); base.scale.set(2 * HX + 0.4, 1.2, Z0 - Z1 + 0.4); base.position.set(0, -0.63, (Z0 + Z1) / 2); scene.add(base)

  const wood = tr(new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.55 }))
  const glass = tr(new THREE.MeshStandardMaterial({ color: 0xe8f3ff, transparent: true, opacity: 0.14, roughness: 0.05, depthWrite: false }))
  const metal = tr(new THREE.MeshStandardMaterial({ color: 0x2b2530, metalness: 0.6, roughness: 0.4 }))
  const box = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const b = new THREE.Mesh(unit, m); b.scale.set(w, h, d); b.position.set(x, y, z); scene.add(b); return b
  }
  for (const s of [-1, 1]) {
    box(glass, s * HX, 0.55, (Z0 + Z1) / 2, 0.03, 0.95, Z0 - Z1)
    box(wood, s * HX, 1.06, (Z0 + Z1) / 2, 0.1, 0.07, Z0 - Z1)
  }
  for (const z of [Z0, Z1]) { box(glass, 0, 0.55, z, 2 * HX, 0.95, 0.03); box(wood, 0, 1.06, z, 2 * HX, 0.07, 0.1) }

  // --- Ustunchalar va chiroqchali simlar ---
  const poleG = tr(new THREE.CylinderGeometry(0.045, 0.06, 3.9, 10))
  const PX = HX - 0.35
  for (const z of POLES) for (const s of [-1, 1]) {
    const p = new THREE.Mesh(poleG, metal); p.position.set(s * PX, 1.95, z); scene.add(p)
    obs.push({ x: s * PX, z, r: 0.08, y0: 0, y1: 4 })
  }
  const wireM = tr(new THREE.LineBasicMaterial({ color: 0x2a2228 }))
  const bulbPts: THREE.Vector3[] = []
  const sag = (a: THREE.Vector3, b: THREE.Vector3, d: number, n: number) => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push(a.clone().lerp(b, u).setY(a.y + (b.y - a.y) * u - d * 4 * u * (1 - u))) }
    return pts
  }
  const wire = (pts: THREE.Vector3[]) => scene.add(new THREE.Line(tr(new THREE.BufferGeometry().setFromPoints(pts)), wireM))
  POLES.forEach((z, i) => {
    const L = new THREE.Vector3(-PX, 3.85, z), Rr = new THREE.Vector3(PX, 3.85, z)
    const across = sag(L, Rr, 0.55, 30); wire(across); across.forEach((p, k) => k % 2 === 0 && k && k < 30 && bulbPts.push(p))
    if (i < POLES.length - 1) {
      // diagonal sim (zigzag)
      const zig = sag(i % 2 ? Rr : L, new THREE.Vector3(i % 2 ? -PX : PX, 3.85, POLES[i + 1]), 0.6, 34)
      wire(zig); zig.forEach((p, k) => k % 2 === 1 && k < 34 && bulbPts.push(p))
    }
  })
  const bulbs = new THREE.InstancedMesh(tr(new THREE.SphereGeometry(0.045, 10, 8)), tr(new THREE.MeshBasicMaterial({ color: 0xffe2a8 })), bulbPts.length)
  bulbPts.forEach((p, i) => { m4.makeTranslation(p.x, p.y - 0.06, p.z); bulbs.setMatrixAt(i, m4) })
  scene.add(bulbs)
  const halo = new THREE.Points(tr(new THREE.BufferGeometry().setFromPoints(bulbPts.map(p => p.clone().setY(p.y - 0.06)))),
    tr(new THREE.PointsMaterial({ color: 0xffc97a, size: 0.5, map: roundDot(), transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })))
  scene.add(halo)

  // --- Polaroid rasmlar: yon tomonlardagi iplarda ---
  const mainItem = o.items.find(i => i.id === o.mainId && i.kind === 'image') ?? o.items.find(i => i.kind === 'image') ?? null
  const rest = o.items.filter(i => i !== mainItem)
  const rows = rest.length > 20 ? 2 : 1
  const rowY = rows === 2 ? [2.5, 1.6] : [2.15]
  const LX = HX - 0.6
  const lineY = (y: number, z: number) => {
    // ustunlar orasida biroz osilgan ip
    const i = Math.max(0, Math.min(POLES.length - 2, Math.floor((POLES[0] - z) / 4)))
    const u = (POLES[i] - z) / 4
    return y - 0.18 * 4 * u * (1 - u)
  }
  for (const s of [-1, 1]) for (const y of rowY) {
    const pts: THREE.Vector3[] = []
    for (let z = POLES[0]; z >= POLES[POLES.length - 1]; z -= 0.25) pts.push(new THREE.Vector3(s * LX, lineY(y, z), z))
    wire(pts)
    for (const z of POLES) box(metal, s * (LX + PX) / 2, y, z, PX - LX, 0.03, 0.03)
  }
  const cardM = tr(new THREE.MeshStandardMaterial({ color: 0xfbf8f2, roughness: 0.8 }))
  const pinM = tr(new THREE.MeshStandardMaterial({ color: 0xc89a6a, roughness: 0.6 }))
  const swing: { g: THREE.Group; ph: number }[] = []
  const perSide = Math.ceil(rest.length / 2), cols = Math.max(1, Math.ceil(perSide / rows))
  const span = 18.4, zA = POLES[0] - 0.8
  rest.forEach((item, i) => {
    const s = i % 2 ? 1 : -1, j = Math.floor(i / 2), row = j % rows, col = Math.floor(j / rows)
    const z = zA - (col + 0.5) * span / cols + (row ? span / cols / 2 : 0)
    const y = lineY(rowY[row], z)
    const ar = item.w / item.h, M = rows === 2 ? 0.62 : 0.85
    let pw = M, ph = M / ar; if (ph > M) { ph = M; pw = M * ar }
    const g = new THREE.Group(); g.position.set(s * LX, y, z); g.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2
    const cw = pw + 0.08, ch = ph + 0.2
    const card = new THREE.Mesh(unit, cardM); card.scale.set(cw, ch, 0.008); card.position.set(0, -ch / 2 - 0.03, 0); g.add(card)
    const mat = tr(new THREE.MeshBasicMaterial({ color: 0xdddddd }))
    const pic = new THREE.Mesh(tr(new THREE.PlaneGeometry(pw, ph)), mat); pic.position.set(0, -0.03 - 0.04 - ph / 2, 0.006); g.add(pic)
    const pin = new THREE.Mesh(unit, pinM); pin.scale.set(0.025, 0.09, 0.03); pin.position.set(0, -0.02, 0.008); g.add(pin)
    g.rotation.z = (Math.random() - 0.5) * 0.12
    scene.add(g); swing.push({ g, ph: Math.random() * 6 })
    o.attach(item, mat, pic)
  })

  // --- Shamlar yo'lagi va gulbarglar ---
  const candleM = tr(new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.6, emissive: 0x553322, emissiveIntensity: 0.3 }))
  const jarM = tr(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.05, depthWrite: false }))
  const candleG = tr(new THREE.CylinderGeometry(0.05, 0.05, 1, 14)), jarG = tr(new THREE.CylinderGeometry(0.08, 0.08, 1, 16, 1, true))
  const flamePts: THREE.Vector3[] = []
  const candle = (x: number, z: number, h: number) => {
    const c = new THREE.Mesh(candleG, candleM); c.scale.y = h; c.position.set(x, h / 2, z); scene.add(c)
    const j = new THREE.Mesh(jarG, jarM); j.scale.y = h + 0.08; j.position.set(x, (h + 0.08) / 2, z); scene.add(j)
    flamePts.push(new THREE.Vector3(x, h + 0.04, z))
  }
  for (let z = -2.6; z > HEART_Z + 1.6; z -= 1.25) for (const s of [-1, 1]) candle(s * (1.05 + Math.random() * 0.08), z + (Math.random() - 0.5) * 0.15, 0.12 + Math.random() * 0.18)
  // yurak shaklida shamlar (shu yerda turib taklif qilinadi)
  const heartPt = (t: number, k: number) => new THREE.Vector3(16 * Math.sin(t) ** 3 * k, 0, HEART_Z - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * k)
  for (let i = 0; i < 26; i++) { const p = heartPt(i / 26 * Math.PI * 2, 0.085); candle(p.x, p.z, 0.1 + (i % 3) * 0.06) }
  const flameTex = tr(canvasTex(64, 64, g => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.25, 'rgba(255,190,90,.9)'); gr.addColorStop(1, 'rgba(255,120,40,0)')
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
  }))
  const flameG = tr(new THREE.BufferGeometry().setFromPoints(flamePts))
  const flameM = tr(new THREE.PointsMaterial({ size: 0.16, map: flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
  scene.add(new THREE.Points(flameG, flameM))
  const glowM = tr(new THREE.PointsMaterial({ size: 0.9, map: flameTex, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }))
  scene.add(new THREE.Points(flameG, glowM))

  // polda gulbarglar: yo'lak bo'ylab va yurak ichida
  const petalN = 900
  const petals = new THREE.InstancedMesh(tr(new THREE.CircleGeometry(0.035, 7)), tr(new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide })), petalN)
  const pc = [0xc8102e, 0xe0405a, 0xf25c7a, 0xffffff].map(c => new THREE.Color(c))
  const e = new THREE.Euler()
  for (let i = 0; i < petalN; i++) {
    let x: number, z: number
    if (i < 520) { x = (Math.random() - 0.5) * 1.8; z = -2 - Math.random() * (-(HEART_Z + 1.2) - 2) }
    else { const t = Math.random() * Math.PI * 2, k = 0.08 * Math.sqrt(Math.random()); const p = heartPt(t, k); x = p.x; z = p.z }
    e.set(-Math.PI / 2 + (Math.random() - 0.5) * 0.3, 0, Math.random() * 6)
    m4.compose(v3.set(x, 0.006 + Math.random() * 0.004, z), q.setFromEuler(e), s3.set(1 + Math.random() * 0.6, 0.6 + Math.random() * 0.5, 1))
    petals.setMatrixAt(i, m4); petals.setColorAt(i, pc[i % 4])
  }
  scene.add(petals)

  // --- Gul arkasi ---
  const Y0 = 0, arcR = 2.1, arcY = 1.9
  const greenM = tr(new THREE.MeshStandardMaterial({ color: 0x4f7d45, roughness: 0.9 }))
  const arc = new THREE.Mesh(tr(new THREE.TorusGeometry(arcR, 0.07, 8, 48, Math.PI)), greenM); arc.position.set(0, Y0 + arcY, ARCH_Z); scene.add(arc)
  const legG = tr(new THREE.CylinderGeometry(0.07, 0.07, arcY, 8))
  for (const s of [-1, 1]) { const l = new THREE.Mesh(legG, greenM); l.position.set(s * arcR, arcY / 2, ARCH_Z); scene.add(l); obs.push({ x: s * arcR, z: ARCH_Z, r: 0.2, y0: 0, y1: 2 }) }
  const roseG = tr(new THREE.IcosahedronGeometry(0.12, 1)), leafG = tr(new THREE.IcosahedronGeometry(0.1, 0))
  const roseMs = [0xc8102e, 0xf25c7a, 0xffffff, 0xff9eb5].map(c => tr(new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, flatShading: true })))
  const leafM = tr(new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.9, flatShading: true }))
  const roses = (x: number, y: number, z: number, i: number) => {
    const r = new THREE.Mesh(roseG, roseMs[i % 4]); r.position.set(x, y, z); r.scale.setScalar(0.8 + Math.random() * 0.7); r.rotation.set(Math.random() * 3, Math.random() * 3, 0); scene.add(r)
    if (i % 2) { const l = new THREE.Mesh(leafG, leafM); l.position.set(x + (Math.random() - 0.5) * 0.2, y - 0.08, z + (Math.random() - 0.5) * 0.2); scene.add(l) }
  }
  for (let i = 0; i <= 56; i++) { const a = i / 56 * Math.PI; roses(Math.cos(a) * arcR + (Math.random() - 0.5) * 0.12, arcY + Math.sin(a) * arcR, ARCH_Z + (Math.random() - 0.5) * 0.2, i) }
  for (let i = 0; i < 18; i++) for (const s of [-1, 1]) roses(s * arcR + (Math.random() - 0.5) * 0.14, (i / 18) * arcY + 0.12, ARCH_Z + (Math.random() - 0.5) * 0.2, i + (s > 0 ? 1 : 0))
  // arka yonidagi gul butalari
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) roses(s * (arcR + 0.5 + Math.random() * 0.6), 0.15 + Math.random() * 0.7, ARCH_Z + (Math.random() - 0.5) * 0.9, i)

  // --- Asosiy rasm molbertda ---
  const easel = new THREE.Group(); easel.position.set(0, 0, ARCH_Z - 0.55); scene.add(easel)
  for (const [x, rz] of [[-0.55, -0.1], [0.55, 0.1]]) { const l = box(wood, 0, 0, 0, 0.06, 2.5, 0.06); easel.add(l); l.position.set(x, 1.22, 0.05); l.rotation.set(-0.08, 0, rz) }
  const back = box(wood, 0, 0, 0, 0.06, 2.4, 0.06); easel.add(back); back.position.set(0, 1.15, -0.35); back.rotation.x = 0.28
  const ledge = box(wood, 0, 0, 0, 1.5, 0.06, 0.14); easel.add(ledge); ledge.position.set(0, 0.62, 0.12)
  obs.push({ x: 0, z: ARCH_Z - 0.55, r: 0.75, y0: 0, y1: 2.5 })
  if (mainItem) {
    const ar = mainItem.w / mainItem.h, MW = 1.6, MH = 1.25
    let pw = MW, ph = MW / ar; if (ph > MH) { ph = MH; pw = MH * ar }
    const g = new THREE.Group(); g.position.set(0, 0.65 + ph / 2 + 0.08, 0.16); g.rotation.x = -0.08; easel.add(g)
    const gold = tr(new THREE.MeshStandardMaterial({ color: 0xe8c68e, metalness: 0.85, roughness: 0.28 }))
    const fr = new THREE.Mesh(unit, gold); fr.scale.set(pw + 0.16, ph + 0.16, 0.06); g.add(fr)
    const mat = tr(new THREE.MeshBasicMaterial({ color: 0xdddddd }))
    const pic = new THREE.Mesh(tr(new THREE.PlaneGeometry(pw, ph)), mat); pic.position.z = 0.032; g.add(pic)
    o.attach(mainItem, mat, pic)
  }

  // --- Neon yozuv arka tepasida ---
  const text = (o.sign || 'Marry me?').slice(0, 60)
  const neonTex = tr(canvasTex(1600, 320, g => {
    fitFont(g, text, 1480, 170, s => `italic 600 ${s}px Fraunces, Georgia, serif`)
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.shadowColor = '#ff2d87'; g.lineJoin = 'round'
    for (const [blur, w, col] of [[60, 16, 'rgba(255,60,140,.55)'], [30, 9, '#ff5aa5'], [10, 4, '#ffd1e6']] as const) {
      g.shadowBlur = blur; g.lineWidth = w; g.strokeStyle = col; g.strokeText(text, 800, 165)
    }
    g.shadowBlur = 0; g.fillStyle = 'rgba(255,240,248,.9)'; g.fillText(text, 800, 165)
  }))
  const neon = new THREE.Mesh(tr(new THREE.PlaneGeometry(4.6, 0.92)), tr(new THREE.MeshBasicMaterial({ map: neonTex, transparent: true, depthWrite: false, toneMapped: false })))
  neon.position.set(0, arcY + arcR + 0.75, ARCH_Z - 0.1); scene.add(neon)

  // --- Uzuk qutichasi ---
  const ringG = new THREE.Group(); ringG.position.set(0, 0, HEART_Z); scene.add(ringG)
  const ped = new THREE.Mesh(tr(new THREE.CylinderGeometry(0.2, 0.26, 0.85, 28)), tr(new THREE.MeshStandardMaterial({ color: 0xfaf6f2, roughness: 0.4 })))
  ped.position.y = 0.425; ringG.add(ped)
  obs.push({ x: 0, z: HEART_Z, r: 0.32, y0: 0, y1: 1 })
  const velvet = tr(new THREE.MeshStandardMaterial({ color: 0xa3122e, roughness: 0.85 }))
  const rb = new THREE.Mesh(unit, velvet); rb.scale.set(0.16, 0.08, 0.16); rb.position.y = 0.89; ringG.add(rb)
  const lidP = new THREE.Group(); lidP.position.set(0, 0.93, -0.08); lidP.rotation.x = -1.9; ringG.add(lidP)
  const lid = new THREE.Mesh(unit, velvet); lid.scale.set(0.16, 0.04, 0.16); lid.position.set(0, 0.02, 0.08); lidP.add(lid)
  const ring = new THREE.Group(); ring.position.set(0, 0.98, 0.01); ringG.add(ring)
  const goldR = tr(new THREE.MeshStandardMaterial({ color: 0xf2c94c, metalness: 1, roughness: 0.18 }))
  ring.add(new THREE.Mesh(tr(new THREE.TorusGeometry(0.035, 0.007, 10, 32)), goldR))
  const gem = new THREE.Mesh(tr(new THREE.OctahedronGeometry(0.018, 0)), tr(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.2, roughness: 0, emissive: 0xbfe6ff, emissiveIntensity: 0.6 })))
  gem.position.y = 0.045; ring.add(gem)
  const sparkle = new THREE.Points(tr(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.045, 0)])), tr(new THREE.PointsMaterial({ size: 0.25, map: roundDot(), color: 0xdff4ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })))
  ring.add(sparkle)

  // --- Ikki kishilik stol ---
  const table = new THREE.Group(); table.position.set(3.9, 0, -11.8); scene.add(table)
  const cloth = tr(new THREE.MeshStandardMaterial({ color: 0xfffaf5, roughness: 0.9 }))
  const top = new THREE.Mesh(tr(new THREE.CylinderGeometry(0.62, 0.72, 0.74, 32, 1, true)), cloth); top.position.y = 0.37; table.add(top)
  const disk = new THREE.Mesh(tr(new THREE.CircleGeometry(0.62, 32)), cloth); disk.rotation.x = -Math.PI / 2; disk.position.y = 0.741; table.add(disk)
  const glassM = tr(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05 }))
  const V = (x: number, y: number) => new THREE.Vector2(x, y)
  const wine = tr(new THREE.LatheGeometry([V(0, 0), V(0.035, 0.003), V(0.006, 0.012), V(0.006, 0.11), V(0.045, 0.15), V(0.05, 0.25)], 16))
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(wine, glassM); w.position.set(s * 0.22, 0.745, 0.12); table.add(w)
    const chair = new THREE.Group(); chair.position.set(s * 0.95, 0, 0); chair.rotation.y = s * Math.PI / 2; table.add(chair)
    const seat = new THREE.Mesh(unit, wood); seat.scale.set(0.45, 0.05, 0.45); seat.position.y = 0.46; chair.add(seat)
    const bk = new THREE.Mesh(unit, wood); bk.scale.set(0.45, 0.5, 0.04); bk.position.set(0, 0.72, 0.21); chair.add(bk)
    for (const [lx, lz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) { const l = new THREE.Mesh(unit, metal); l.scale.set(0.035, 0.46, 0.035); l.position.set(lx, 0.23, lz); chair.add(l) }
  }
  const vase = new THREE.Mesh(tr(new THREE.CylinderGeometry(0.05, 0.04, 0.16, 16)), glassM); vase.position.set(0, 0.83, -0.1); table.add(vase)
  const rose1 = new THREE.Mesh(roseG, roseMs[0]); rose1.position.set(0, 0.98, -0.1); rose1.scale.setScalar(0.7); table.add(rose1)
  const tc = new THREE.Mesh(candleG, candleM); tc.scale.y = 0.14; tc.position.set(0.05, 0.81, 0.08); table.add(tc)
  table.updateMatrixWorld()
  flamePts.push(table.localToWorld(new THREE.Vector3(0.05, 0.9, 0.08)))
  flameG.setFromPoints(flamePts)
  obs.push({ x: 3.9, z: -11.8, r: 1.35, y0: 0, y1: 1.2 })

  // --- Royal ---
  const piano = new THREE.Group()
  const black = tr(new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.15, metalness: 0.3 }))
  const white = tr(new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.4 }))
  const shape = new THREE.Shape()
  shape.moveTo(-0.75, 0); shape.lineTo(0.75, 0); shape.lineTo(0.75, 0.9)
  shape.bezierCurveTo(0.75, 1.6, 0.1, 1.5, -0.1, 1.9); shape.lineTo(-0.75, 1.9); shape.lineTo(-0.75, 0)
  const body = new THREE.Mesh(tr(new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: false })), black)
  body.rotation.x = -Math.PI / 2; body.position.y = 0.62; piano.add(body)
  const hinge = new THREE.Group(); hinge.position.set(0.75, 0.95, 0); hinge.rotation.z = 0.55; piano.add(hinge)
  const pl = new THREE.Mesh(tr(new THREE.ShapeGeometry(shape)), tr(new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.15, metalness: 0.3, side: THREE.DoubleSide })))
  pl.rotation.x = -Math.PI / 2; pl.position.x = -0.75; hinge.add(pl)
  const keys = new THREE.Mesh(tr(new THREE.BoxGeometry(1.4, 0.05, 0.2)), white); keys.position.set(0, 0.8, 0.12); piano.add(keys)
  for (let i = 0; i < 14; i++) {
    if ([2, 6, 9, 13].includes(i)) continue
    const k = new THREE.Mesh(unit, black); k.scale.set(0.05, 0.03, 0.12); k.position.set(-0.66 + i * 0.1, 0.83, 0.08); piano.add(k)
  }
  const legG2 = tr(new THREE.CylinderGeometry(0.04, 0.05, 0.62, 8))
  for (const [x, z] of [[-0.65, -0.05], [0.65, -0.05], [-0.4, -1.7]]) { const l = new THREE.Mesh(legG2, black); l.position.set(x, 0.31, z); piano.add(l) }
  piano.position.set(-3.6, 0, -14.6); piano.rotation.y = Math.PI * 0.62
  scene.add(piano); piano.updateMatrixWorld()
  const pcn = piano.localToWorld(new THREE.Vector3(0, 0, -0.9))
  obs.push({ x: pcn.x, z: pcn.z, r: 1.0, y0: 0, y1: 1.5 })

  // --- Yurak shaklidagi sharlar ---
  const hGeo = tr(new THREE.ExtrudeGeometry(heartShape(0.5), { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 18 }))
  hGeo.center()
  const balMs = [0xe0405a, 0xff9eb5, 0xc8102e, 0xffd1dc].map(c => tr(new THREE.MeshStandardMaterial({ color: c, roughness: 0.2, metalness: 0.35 })))
  const strM = tr(new THREE.LineBasicMaterial({ color: 0xdddddd }))
  const balloons: { g: THREE.Group; y: number; ph: number }[] = []
  const spots: [number, number][] = [[-2.7, -20.8], [-3.1, -21.4], [-2.4, -21.9], [2.7, -20.8], [3.1, -21.4], [2.4, -21.9], [-5.2, -3], [5.2, -3], [-5.3, -8.5], [5.3, -16], [-1.6, -23], [1.6, -23], [0, -23.4], [4.6, -10.6], [3.2, -12.8]]
  spots.forEach(([x, z], i) => {
    const h = 2.1 + (i % 3) * 0.35 + Math.random() * 0.2
    const g = new THREE.Group(); g.position.set(x, h, z)
    const b = new THREE.Mesh(hGeo, balMs[i % 4]); b.scale.setScalar(0.9 + Math.random() * 0.3); g.add(b)
    g.add(new THREE.Line(tr(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0, -h + 0.05, 0)])), strM))
    const wgt = new THREE.Mesh(roseG, roseMs[i % 4]); wgt.scale.setScalar(0.5); wgt.position.y = -h + 0.05; g.add(wgt)
    scene.add(g); balloons.push({ g, y: h, ph: Math.random() * 6 })
  })

  // --- Kirishdagi lavha (sahna nomi) ---
  const titleTex = tr(canvasTex(1200, 240, g => {
    g.fillStyle = '#fff7ef'; g.beginPath(); g.roundRect(0, 0, 1200, 240, 40); g.fill()
    g.strokeStyle = '#e8c68e'; g.lineWidth = 8; g.beginPath(); g.roundRect(18, 18, 1164, 204, 28); g.stroke()
    fitFont(g, o.title, 1060, 110, s => `italic 600 ${s}px Fraunces, Georgia, serif`)
    g.fillStyle = '#c23249'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.title, 600, 125)
  }))
  const tl = new THREE.Mesh(tr(new THREE.PlaneGeometry(3.2, 0.64)), tr(new THREE.MeshBasicMaterial({ map: titleTex, transparent: true })))
  tl.position.set(0, 3.05, POLES[1] + 0.05); scene.add(tl)
  for (const s of [-1, 1]) wire([new THREE.Vector3(s * 1.4, 3.37, POLES[1] + 0.05), new THREE.Vector3(s * 1.2, 3.75, POLES[1] + 0.05)])

  // --- Havoda suzib yurgan uchqunlar va yog'ayotgan gulbarglar ---
  const fireN = 90, fp = new Float32Array(fireN * 3), fph = new Float32Array(fireN)
  for (let i = 0; i < fireN; i++) { fp.set([(Math.random() - 0.5) * 11, 0.6 + Math.random() * 3, -1 - Math.random() * 22], i * 3); fph[i] = Math.random() * 6 }
  const fireG = tr(new THREE.BufferGeometry()); fireG.setAttribute('position', new THREE.BufferAttribute(fp, 3))
  const fireM = tr(new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.09, map: roundDot(), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }))
  scene.add(new THREE.Points(fireG, fireM))

  const fallN = 420, fallP = new Float32Array(fallN * 3), vel = new Float32Array(fallN)
  const resetPetal = (i: number, topY: boolean) => {
    fallP[i * 3] = (Math.random() - 0.5) * 9; fallP[i * 3 + 1] = topY ? 4.6 : Math.random() * 4.6
    fallP[i * 3 + 2] = -13 - Math.random() * 10; vel[i] = 0.3 + Math.random() * 0.45
  }
  for (let i = 0; i < fallN; i++) resetPetal(i, false)
  const fallG = tr(new THREE.BufferGeometry()); fallG.setAttribute('position', new THREE.BufferAttribute(fallP, 3))
  const fallM = tr(new THREE.PointsMaterial({ color: 0xf25c7a, size: 0.09, transparent: true, opacity: 0, map: roundDot(), depthWrite: false }))
  scene.add(new THREE.Points(fallG, fallM))

  // --- Yorug'lik ---
  scene.add(new THREE.HemisphereLight(0xffd6ea, 0x2a1838, 0.85))
  const sun = new THREE.DirectionalLight(0xffa77a, 0.7); sun.position.set(-10, 6, -60); scene.add(sun)
  const fill = new THREE.DirectionalLight(0xffc4dc, 0.55); fill.position.set(4, 10, 20); scene.add(fill)
  const pts: [number, number, number, number, number, number][] = [
    [0, 3.4, -5, 0xffd7a0, 5, 11], [0, 3.4, -12, 0xffd7a0, 5, 11], [0, 2.8, -19.6, 0xff6fa8, 9, 9], [3.9, 1.6, -11.8, 0xffb46b, 3, 4],
  ]
  for (const [x, y, z, c, i, d] of pts) { const l = new THREE.PointLight(c, i, d, 1.3); l.position.set(x, y, z); scene.add(l) }

  up.push((t, dt, p) => {
    stars.rotation.y = t * 0.002
    for (const s of swing) s.g.rotation.x = Math.sin(t * 1.3 + s.ph) * 0.04
    for (const b of balloons) { b.g.position.y = b.y + Math.sin(t * 0.9 + b.ph) * 0.1; b.g.rotation.y = Math.sin(t * 0.5 + b.ph) * 0.5 }
    flameM.size = 0.15 + Math.sin(t * 23) * 0.01 + Math.sin(t * 13.7) * 0.012
    glowM.opacity = 0.2 + Math.sin(t * 9) * 0.03
    ring.rotation.y = t * 0.8
    ;(sparkle.material as THREE.PointsMaterial).size = 0.18 + Math.max(0, Math.sin(t * 3)) * 0.2
    const a = fireG.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < fireN; i++) { a.setY(i, a.getY(i) + Math.sin(t * 0.8 + fph[i]) * 0.003); a.setX(i, a.getX(i) + Math.cos(t * 0.5 + fph[i]) * 0.002) }
    a.needsUpdate = true
    fireM.opacity = 0.6 + Math.sin(t * 2) * 0.2
    const near = p.z < -10
    fallM.opacity += ((near ? 0.95 : 0) - fallM.opacity) * Math.min(1, dt * 1.5)
    if (fallM.opacity > 0.01) {
      for (let i = 0; i < fallN; i++) {
        fallP[i * 3 + 1] -= vel[i] * dt; fallP[i * 3] += Math.sin(t * 1.5 + i) * 0.003
        if (fallP[i * 3 + 1] < 0.02) resetPetal(i, true)
      }
      fallG.attributes.position.needsUpdate = true
    }
  })

  return {
    floors: 1,
    regions: [{ x0: -HX + 0.35, x1: HX - 0.35, z0: Z1 + 0.35, z1: Z0 - 0.35, h: 0 }],
    solids: [], cam: [], obstacles: obs,
    start: new THREE.Vector3(o.crowd ? (Math.random() - 0.5) * 1.2 : 0, 0, -1.6),
    update: (t, dt, p) => up.forEach(u => u(t, dt, p)),
    dispose: () => {},
  }
}
