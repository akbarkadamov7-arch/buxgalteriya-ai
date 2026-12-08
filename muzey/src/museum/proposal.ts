import * as THREE from 'three'
import type { Media } from '../media'
import type { Box, Circle, Region } from './building'
import { roundDot } from './decor'
import { buildIstanbul } from './istanbul'
import { crescentTexture, flagTexture, flagGeometry, wavingMaterial, mosaicTexture, kilimTexture, teaGlassGeometry, teaGeometry } from './turkish'
import { pbr, boxUV, envTexture } from './textures'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// "Marry me" — muzey emas: kechki shahar ustidagi tom terrasasi.
// Shamlar yo'lagi va gulbarglar, chiroqchalar osilgan simlar, ipga qisqich bilan
// ilingan polaroid rasmlar, yurak shaklidagi shamlar, gul arkasi, neon yozuv va uzuk.

export type World = {
  floors: number
  regions: Region[]; solids: Box[]; cam: Box[]; obstacles: Circle[]
  start: THREE.Vector3
  lights?: (floor: number) => void
  update: (t: number, dt: number, player: THREE.Vector3, others: THREE.Vector3[]) => void
  dispose: () => void
  celebrate?: () => void // "Ha" — mushaklar va yurakchalar
  views?: { pos: THREE.Vector3; rotY: number }[] // rasmlar (mehmonlar tomosha qilishi uchun)
  dust?: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
}

type Tr = <T extends { dispose: () => void }>(x: T) => T
type Opts = {
  items: Media[]; mainId: string | null; sign?: string; title: string
  attach: (item: Media, mat: THREE.MeshBasicMaterial, obj: THREE.Object3D) => void
  track: Tr; crowd: boolean
  onRing?: (near: boolean) => void // uzuk yoniga keldi / uzoqlashdi
  onBurst?: () => void // har bir mushak portlashida (ovoz uchun)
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

// Atirgul boshi: o'rtada g'uncha va to'lqinsimon chetli uch qavat gulbarg kosachalari
function bowl(rTop: number, h: number, lobes: number, phase: number) {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(new THREE.Vector2(0.004 + rTop * Math.pow(u, 0.55), h * u)) }
  const g = new THREE.LatheGeometry(pts, 32)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x), u = y / h
    const k = 1 + 0.2 * Math.cos(lobes * a + phase) * u
    pos.setXYZ(i, x * k, y + 0.014 * Math.cos(lobes * a + phase) * u, z * k)
  }
  g.computeVertexNormals()
  return g
}
function roseGeometry() {
  const bud = new THREE.SphereGeometry(0.032, 12, 10); bud.scale(1, 1.35, 1); bud.translate(0, 0.05, 0)
  const g = mergeGeometries([bud, bowl(0.05, 0.075, 3, 0), bowl(0.08, 0.07, 5, 0.7), bowl(0.115, 0.055, 5, 1.6)])!
  g.translate(0, -0.035, 0)
  return g
}
function petalGeometry() {
  const s = new THREE.Shape()
  s.moveTo(0, -0.04); s.bezierCurveTo(0.042, -0.03, 0.046, 0.03, 0.013, 0.046)
  s.quadraticCurveTo(0, 0.034, -0.013, 0.046); s.bezierCurveTo(-0.046, 0.03, -0.042, -0.03, 0, -0.04)
  return new THREE.ShapeGeometry(s, 6)
}

export function buildProposal(scene: THREE.Scene, o: Opts): World {
  const tr = o.track
  const up: ((t: number, dt: number, p: THREE.Vector3, others: THREE.Vector3[]) => void)[] = []
  const obs: Circle[] = []

  // --- Osmon: quyosh botayotgan payt, yulduzlar, pastda shahar chiroqlari ---
  scene.background = new THREE.Color(0x1a1236)
  scene.fog = new THREE.Fog(0x4a2a5e, 80, 280)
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

  // Istanbul: Bosfor, masjidlar, ko'prik, Galata minorasi
  const unit = tr(new THREE.BoxGeometry(1, 1, 1))
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3()
  const ist = buildIstanbul(scene, tr)
  up.push((t, dt) => ist.update(t, dt))

  // --- Terrasa: taxta pol, shisha panjara ---
  const dk = tr(pbr('deck', '#c08a60', '#8a5434'))
  const deckG = tr(new THREE.PlaneGeometry(2 * HX, Z0 - Z1))
  { const uv = deckG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * HX / 2.6, uv.getY(i) * (Z0 - Z1) / 2.6) }
  const deck = new THREE.Mesh(deckG, tr(new THREE.MeshStandardMaterial({ map: dk.map, normalMap: dk.normalMap, roughnessMap: dk.roughnessMap, roughness: 1 })))
  deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0, (Z0 + Z1) / 2); scene.add(deck)
  const st = tr(pbr('stone', '#4a3a4e', '#2e2232', 256))
  const stone = tr(new THREE.MeshStandardMaterial({ map: st.map, normalMap: st.normalMap, roughnessMap: st.roughnessMap }))
  const base = new THREE.Mesh(tr(boxUV(2 * HX + 0.4, 1.2, Z0 - Z1 + 0.4, 1.5)), stone); base.position.set(0, -0.63, (Z0 + Z1) / 2); scene.add(base)
  // aks va yaltirash uchun kechki osmon muhiti
  scene.environment = tr(envTexture('#3a2a6a', '#ff9a8a', '#2a1a30', [
    { u: 0.5, v: 0.52, r: 120, c: 'rgba(255,190,140,1)' }, { u: 0.2, v: 0.3, r: 30, c: 'rgba(255,245,230,1)' },
    { u: 0.8, v: 0.25, r: 50, c: 'rgba(255,200,170,.8)' }, { u: 0.35, v: 0.2, r: 40, c: 'rgba(255,220,180,.7)' },
  ]))
  scene.environmentIntensity = 0.5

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
  const lanterns: { g: THREE.Group; ph: number }[] = []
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
  const swing: { g: THREE.Group; ph: number; x: number; z: number; a: number; v: number }[] = []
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
    scene.add(g); swing.push({ g, ph: Math.random() * 6, x: s * LX, z, a: 0, v: 0 })
    o.attach(item, mat, pic)
  })

  // --- Shamlar yo'lagi va gulbarglar ---
  const candleM = tr(new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.55, emissive: 0x663311, emissiveIntensity: 0.35 }))
  const jarM = tr(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.02, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide }))
  const V2 = (x: number, y: number) => new THREE.Vector2(x, y)
  // sham: yuqorisi erib botgan, chetida tomchilar; balandligi 1 (scale.y bilan)
  const candleG = tr(new THREE.LatheGeometry([V2(0, 0), V2(0.05, 0), V2(0.05, 0.9), V2(0.053, 0.95), V2(0.047, 1), V2(0.03, 0.985), V2(0.005, 0.97), V2(0, 0.97)], 18))
  // shisha banka: qalin tagi, yuqorida gardishi
  const jarG = tr(new THREE.LatheGeometry([V2(0, 0.005), V2(0.072, 0.005), V2(0.08, 0.03), V2(0.082, 0.5), V2(0.078, 0.92), V2(0.084, 0.96), V2(0.086, 1), V2(0.081, 1)], 22))
  const wickM = tr(new THREE.MeshBasicMaterial({ color: 0x221a14 }))
  const wickG = tr(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 4))
  const flamePts: THREE.Vector3[] = []
  const candle = (x: number, z: number, h: number) => {
    const c = new THREE.Mesh(candleG, candleM); c.scale.y = h; c.position.set(x, 0, z); c.rotation.y = Math.random() * 6; scene.add(c)
    const wk = new THREE.Mesh(wickG, wickM); wk.position.set(x, h + 0.01, z); scene.add(wk)
    const j = new THREE.Mesh(jarG, jarM); j.scale.y = h + 0.1; j.position.set(x, 0, z); scene.add(j)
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

  // shamlar ostidagi iliq yorug'lik dog'lari
  const pool = new THREE.InstancedMesh(tr(new THREE.PlaneGeometry(1, 1)), tr(new THREE.MeshBasicMaterial({ map: flameTex, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })), flamePts.length)
  flamePts.forEach((f, i) => { m4.compose(v3.set(f.x, 0.012, f.z), q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), s3.set(1.1, 1.1, 1)); pool.setMatrixAt(i, m4) })
  scene.add(pool)

  // polda gulbarglar: yo'lak bo'ylab va yurak ichida — yurganda oyoq ostidan uchib tarqaladi
  const petalN = 1000
  const petals = new THREE.InstancedMesh(tr(petalGeometry()), tr(new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide })), petalN)
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const pc = [0xc8102e, 0xe0405a, 0xf25c7a, 0xffffff, 0xa30d2a].map(c => new THREE.Color(c))
  const P_ = new Float32Array(petalN * 3), V_ = new Float32Array(petalN * 3), ROT = new Float32Array(petalN), TILT = new Float32Array(petalN), SPIN = new Float32Array(petalN), SC = new Float32Array(petalN)
  const awake = new Uint8Array(petalN)
  const e = new THREE.Euler()
  const setPetal = (i: number) => {
    e.set(-Math.PI / 2 + TILT[i], 0, ROT[i])
    m4.compose(v3.set(P_[i * 3], P_[i * 3 + 1], P_[i * 3 + 2]), q.setFromEuler(e), s3.set(SC[i], SC[i], 1))
    petals.setMatrixAt(i, m4)
  }
  for (let i = 0; i < petalN; i++) {
    let x: number, z: number
    if (i < 600) { x = (Math.random() - 0.5) * 1.8; z = -2 - Math.random() * (-(HEART_Z + 1.2) - 2) }
    else { const t = Math.random() * Math.PI * 2, k = 0.08 * Math.sqrt(Math.random()); const p = heartPt(t, k); x = p.x; z = p.z }
    P_.set([x, 0.006 + Math.random() * 0.004, z], i * 3)
    ROT[i] = Math.random() * 6.28; TILT[i] = (Math.random() - 0.5) * 0.3; SC[i] = 0.8 + Math.random() * 0.6
    setPetal(i); petals.setColorAt(i, pc[i % pc.length])
  }
  scene.add(petals)
  const movers: { x: number; z: number; vx: number; vz: number }[] = []
  const prev = new Map<number, { x: number; z: number }>()
  function kickPetals(dt: number) {
    let changed = false
    for (let i = 0; i < petalN; i++) {
      const ix = i * 3
      for (const m of movers) {
        if (m.vx * m.vx + m.vz * m.vz < 0.09) continue
        const dx = P_[ix] - m.x, dz = P_[ix + 2] - m.z, d2 = dx * dx + dz * dz
        if (d2 > 0.42 * 0.42) continue
        const d = Math.sqrt(d2) || 0.01, f = 1 - d / 0.42
        V_[ix] += (dx / d * 2.6 + m.vx * 0.9) * f * dt * 9
        V_[ix + 2] += (dz / d * 2.6 + m.vz * 0.9) * f * dt * 9
        if (P_[ix + 1] < 0.03) V_[ix + 1] += (0.8 + Math.random() * 1.2) * f * dt * 10
        SPIN[i] = (Math.random() - 0.5) * 14
        awake[i] = 1
      }
      if (!awake[i]) continue
      changed = true
      V_[ix + 1] -= 3.2 * dt
      const ground = P_[ix + 1] <= 0.007
      const drag = Math.exp(-dt * (ground ? 7 : 1.6))
      V_[ix] *= drag; V_[ix + 2] *= drag
      P_[ix] = Math.max(-HX + 0.3, Math.min(HX - 0.3, P_[ix] + V_[ix] * dt))
      P_[ix + 1] = P_[ix + 1] + V_[ix + 1] * dt
      P_[ix + 2] = Math.max(Z1 + 0.3, Math.min(Z0 - 0.3, P_[ix + 2] + V_[ix + 2] * dt))
      if (P_[ix + 1] < 0.006) { P_[ix + 1] = 0.006; V_[ix + 1] = 0; TILT[i] *= 0.6 }
      else TILT[i] += SPIN[i] * dt * 0.5
      ROT[i] += SPIN[i] * dt * Math.min(1, Math.hypot(V_[ix], V_[ix + 2]))
      SPIN[i] *= Math.exp(-dt * 2)
      if (P_[ix + 1] <= 0.006 && Math.hypot(V_[ix], V_[ix + 2]) < 0.02) awake[i] = 0
      setPetal(i)
    }
    if (changed) petals.instanceMatrix.needsUpdate = true
  }

  // yo'lak chetidagi gullar: yonidan o'tganda egilib, keyin qaytadi
  const roseG = tr(roseGeometry())
  const stemG = tr(new THREE.CylinderGeometry(0.008, 0.012, 1, 6)), leaf2G = tr(new THREE.SphereGeometry(1, 8, 6))
  const stemM = tr(new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.8 }))
  const flowerMs = [0xc8102e, 0xf25c7a, 0xffffff, 0xffb38a, 0xc9a0dc, 0xff9eb5].map(c => tr(new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide })))
  const flowers: { g: THREE.Group; x: number; z: number; ax: number; az: number; vx: number; vz: number; ph: number }[] = []
  const flower = (x: number, z: number, i: number) => {
    const h = 0.32 + Math.random() * 0.3
    const g = new THREE.Group(); g.position.set(x, 0, z)
    const st = new THREE.Mesh(stemG, stemM); st.scale.y = h; st.position.y = h / 2; g.add(st)
    const lf = new THREE.Mesh(leaf2G, stemM); lf.scale.set(0.05, 0.012, 0.022); lf.position.set(0.03, h * 0.45, 0); lf.rotation.z = 0.5; g.add(lf)
    const hd = new THREE.Mesh(roseG, flowerMs[i % flowerMs.length]); hd.position.y = h + 0.02; hd.scale.setScalar(0.75 + Math.random() * 0.3); hd.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4); g.add(hd)
    scene.add(g); flowers.push({ g, x, z, ax: 0, az: 0, vx: 0, vz: 0, ph: Math.random() * 6 })
  }
  let fi = 0
  for (let z = -3.2; z > HEART_Z + 2; z -= 2.5) for (const s of [-1, 1]) for (let k = 0; k < 7; k++) {
    flower(s * (1.55 + Math.random() * 0.7), z + (Math.random() - 0.5) * 0.9, fi++)
  }
  for (let i = 0; i < 22; i++) { const p = heartPt(i / 22 * Math.PI * 2 + 0.1, 0.11); flower(p.x, p.z, fi++) }
  function bendFlowers(t: number, dt: number) {
    for (const f of flowers) {
      let tx = Math.sin(t * 1.1 + f.ph) * 0.05, tz = Math.cos(t * 0.9 + f.ph) * 0.05
      for (const m of movers) {
        const dx = f.x - m.x, dz = f.z - m.z, d = Math.hypot(dx, dz)
        if (d > 0.6 || d < 1e-3) continue
        const k = (1 - d / 0.6) * 1.1
        tx += dz / d * k; tz += -dx / d * k
      }
      f.vx += ((tx - f.ax) * 60 - f.vx * 7) * dt; f.vz += ((tz - f.az) * 60 - f.vz * 7) * dt
      f.ax += f.vx * dt; f.az += f.vz * dt
      f.g.rotation.x = f.ax; f.g.rotation.z = f.az
    }
  }

  // --- Gul arkasi ---
  const Y0 = 0, arcR = 2.1, arcY = 1.9
  const greenM = tr(new THREE.MeshStandardMaterial({ color: 0x4f7d45, roughness: 0.9 }))
  const arc = new THREE.Mesh(tr(new THREE.TorusGeometry(arcR, 0.07, 8, 48, Math.PI)), greenM); arc.position.set(0, Y0 + arcY, ARCH_Z); scene.add(arc)
  const legG = tr(new THREE.CylinderGeometry(0.07, 0.07, arcY, 8))
  for (const s of [-1, 1]) { const l = new THREE.Mesh(legG, greenM); l.position.set(s * arcR, arcY / 2, ARCH_Z); scene.add(l); obs.push({ x: s * arcR, z: ARCH_Z, r: 0.2, y0: 0, y1: 2 }) }
  const leafG = tr(new THREE.IcosahedronGeometry(0.09, 0))
  const roseMs = [0xc8102e, 0xf25c7a, 0xffffff, 0xff9eb5].map(c => tr(new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide })))
  const leafM = tr(new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.9, flatShading: true }))
  const roses = (x: number, y: number, z: number, i: number) => {
    const r = new THREE.Mesh(roseG, roseMs[i % 4]); r.position.set(x, y, z); r.scale.setScalar(1.0 + Math.random() * 0.6); r.rotation.set((Math.random() - 0.5) * 2.4 + 0.9, Math.random() * 6, (Math.random() - 0.5) * 1.2); scene.add(r)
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
  // marmar ustuncha: profilli asos va qopqoq
  const mb = tr(pbr('marble', '#fbf7f2', '#f1e9e2', 256))
  const pedP = [[0, 0], [0.27, 0], [0.27, 0.05], [0.24, 0.07], [0.24, 0.1], [0.2, 0.13], [0.17, 0.18], [0.16, 0.7], [0.18, 0.74], [0.2, 0.78], [0.24, 0.8], [0.24, 0.85], [0, 0.85]].map(([x, y]) => new THREE.Vector2(x, y))
  const ped = new THREE.Mesh(tr(new THREE.LatheGeometry(pedP, 40)), tr(new THREE.MeshStandardMaterial({ map: mb.map, normalMap: mb.normalMap, roughnessMap: mb.roughnessMap, roughness: 0.7 })))
  ringG.add(ped)
  obs.push({ x: 0, z: HEART_Z, r: 0.32, y0: 0, y1: 1 })
  const vv = tr(pbr('fabric', '#b0163a', '#7a0c24', 256))
  const velvet = tr(new THREE.MeshPhysicalMaterial({ map: vv.map, normalMap: vv.normalMap, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xff6b8a), sheenRoughness: 0.4 }))
  const RB = (w: number, h: number, d: number) => tr(new RoundedBoxGeometry(w, h, d, 3, 0.015))
  const rb = new THREE.Mesh(RB(0.16, 0.08, 0.16), velvet); rb.position.y = 0.89; ringG.add(rb)
  const cushion = new THREE.Mesh(RB(0.13, 0.02, 0.13), tr(new THREE.MeshStandardMaterial({ color: 0xfff4ee, roughness: 0.8 }))); cushion.position.y = 0.925; ringG.add(cushion)
  const lidP = new THREE.Group(); lidP.position.set(0, 0.93, -0.08); ringG.add(lidP)
  const lid = new THREE.Mesh(RB(0.16, 0.045, 0.16), velvet); lid.position.set(0, 0.02, 0.08); lidP.add(lid)
  const goldTrim = new THREE.Mesh(RB(0.165, 0.008, 0.165), tr(new THREE.MeshStandardMaterial({ color: 0xe8c068, metalness: 1, roughness: 0.25 }))); goldTrim.position.y = 0.93; ringG.add(goldTrim)
  const ring = new THREE.Group(); ring.position.set(0, 0.98, 0.01); ringG.add(ring)
  const goldR = tr(new THREE.MeshStandardMaterial({ color: 0xf2c94c, metalness: 1, roughness: 0.18 }))
  ring.add(new THREE.Mesh(tr(new THREE.TorusGeometry(0.035, 0.007, 10, 32)), goldR))
  // olmos: brilliant kesim (toj + pavilyon)
  const gemG = tr(new THREE.LatheGeometry([V2(0, -0.018), V2(0.016, 0), V2(0.012, 0.006), V2(0.007, 0.009), V2(0, 0.009)], 8))
  gemG.computeVertexNormals()
  const gem = new THREE.Mesh(gemG, tr(new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0, ior: 2.4, transmission: 0.6, thickness: 0.02, emissive: 0xbfe6ff, emissiveIntensity: 0.5, flatShading: true })))
  gem.position.y = 0.05; ring.add(gem)
  for (const s of [-1, 1]) { const pr = new THREE.Mesh(tr(new THREE.CylinderGeometry(0.0018, 0.0018, 0.016, 4)), goldR); pr.position.set(s * 0.008, 0.044, 0); pr.rotation.z = s * 0.4; ring.add(pr) }
  const sparkle = new THREE.Points(tr(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.045, 0)])), tr(new THREE.PointsMaterial({ size: 0.25, map: roundDot(), color: 0xdff4ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })))
  ring.add(sparkle)

  // --- Ikki kishilik stol ---
  const table = new THREE.Group(); table.position.set(3.9, 0, -11.8); scene.add(table)
  const cl = tr(pbr('fabric', '#fffbf6', '#f3ebe2', 256))
  cl.map.repeat.set(3, 3); cl.normalMap.repeat.set(3, 3)
  const cloth = tr(new THREE.MeshStandardMaterial({ map: cl.map, normalMap: cl.normalMap, roughness: 0.92, side: THREE.DoubleSide }))
  // dasturxon: tepadan pastga tushgan sari burmalari ko'payadi
  const drape = tr(new THREE.CylinderGeometry(0.64, 0.74, 0.74, 96, 8, true))
  { const pa = drape.attributes.position
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), a = Math.atan2(z, x), k = (0.37 - y) / 0.74
      const r = Math.hypot(x, z) + Math.sin(a * 14) * 0.03 * k * k + 0.012 * k
      pa.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r)
    }
    drape.computeVertexNormals() }
  const top = new THREE.Mesh(drape, cloth); top.position.y = 0.37; table.add(top)
  const disk = new THREE.Mesh(tr(new THREE.CircleGeometry(0.64, 48)), cloth); disk.rotation.x = -Math.PI / 2; disk.position.y = 0.741; table.add(disk)
  // runner (ingichka qizil yo'lak)
  const run = new THREE.Mesh(unit, velvet); run.scale.set(1.3, 0.004, 0.22); run.position.y = 0.744; table.add(run)
  const glassM = tr(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05 }))
  const V = (x: number, y: number) => new THREE.Vector2(x, y)
  const goldC = tr(new THREE.MeshStandardMaterial({ color: 0xe0b860, metalness: 1, roughness: 0.3 }))
  const teaGlassG = tr(teaGlassGeometry()), teaG = tr(teaGeometry())
  const teaM = tr(new THREE.MeshStandardMaterial({ color: 0xa8300c, roughness: 0.1, emissive: 0x4a1004, transparent: true, opacity: 0.9 }))
  const saucerG = tr(new THREE.LatheGeometry([V(0, 0), V(0.05, 0), V(0.065, 0.01), V(0.068, 0.014), V(0, 0.006)], 24))
  const saucerM = tr(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, emissive: 0x111111 }))
  // stol ostidagi kilim
  const kilim = new THREE.Mesh(tr(new THREE.PlaneGeometry(2.7, 2.7)), tr(new THREE.MeshStandardMaterial({ map: tr(kilimTexture()), roughness: 0.95 })))
  kilim.rotation.x = -Math.PI / 2; kilim.position.set(0, 0.006, 0); table.add(kilim)
  const cushM = tr(new THREE.MeshStandardMaterial({ color: 0xfff1f3, roughness: 0.85 }))
  const rodG = tr(new THREE.CylinderGeometry(0.011, 0.011, 1, 8))
  for (const s of [-1, 1]) {
    // turk choy stakani, likopchasi va choy
    const tg = new THREE.Group(); tg.position.set(s * 0.22, 0.745, 0.14); table.add(tg)
    const sc = new THREE.Mesh(saucerG, saucerM); tg.add(sc)
    const tea = new THREE.Mesh(teaG, teaM); tea.position.y = 0.012; tg.add(tea)
    const gl = new THREE.Mesh(teaGlassG, glassM); gl.position.y = 0.01; tg.add(gl)
    const chair = new THREE.Group(); chair.position.set(s * 0.95, 0, 0); chair.rotation.y = s * Math.PI / 2; table.add(chair)
    // to'y stuli (oltin, ingichka tayoqchali) va yumshoq o'rindiq
    const cush = new THREE.Mesh(RB(0.42, 0.05, 0.4), cushM); cush.position.y = 0.48; chair.add(cush)
    const rail = (x: number, y: number, z: number, len: number, rx = 0, rz = 0) => { const m = new THREE.Mesh(rodG, goldC); m.scale.y = len; m.position.set(x, y, z); m.rotation.set(rx, 0, rz); chair.add(m) }
    for (const lx of [-0.19, 0.19]) {
      rail(lx, 0.23, -0.18, 0.47, 0.04); rail(lx, 0.64, 0.19, 0.95, -0.06)
      rail(lx, 0.12, 0, 0.36, Math.PI / 2)
    }
    rail(0, 0.45, -0.19, 0.38, 0, Math.PI / 2); rail(0, 0.45, 0.19, 0.38, 0, Math.PI / 2)
    for (const by of [0.66, 0.86, 1.06]) rail(0, by, 0.2 + (by - 0.64) * 0.06, 0.38, 0, Math.PI / 2)
    for (const bx of [-0.09, 0, 0.09]) rail(bx, 0.76, 0.205, 0.2, -0.06)
  }
  const vase = new THREE.Mesh(tr(new THREE.CylinderGeometry(0.05, 0.04, 0.16, 16)), glassM); vase.position.set(0, 0.83, -0.1); table.add(vase)
  const rose1 = new THREE.Mesh(roseG, roseMs[0]); rose1.position.set(0, 0.98, -0.1); rose1.scale.setScalar(0.7); table.add(rose1)
  const tc = new THREE.Mesh(candleG, candleM); tc.scale.y = 0.14; tc.position.set(0.05, 0.745, 0.08); table.add(tc)
  const plateG = tr(new THREE.LatheGeometry([V2(0, 0), V2(0.1, 0), V2(0.13, 0.012), V2(0.135, 0.016), V2(0, 0.006)], 32))
  const plateM = tr(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }))
  for (const s of [-1, 1]) { const pt = new THREE.Mesh(plateG, plateM); pt.position.set(s * 0.38, 0.745, 0); table.add(pt) }
  table.updateMatrixWorld()
  flamePts.push(table.localToWorld(new THREE.Vector3(0.05, 0.925, 0.08)))
  flameG.setFromPoints(flamePts)
  obs.push({ x: 3.9, z: -11.8, r: 1.35, y0: 0, y1: 1.2 })

  // --- Royal ---
  const piano = new THREE.Group()
  const black = tr(new THREE.MeshStandardMaterial({ color: 0x060608, roughness: 0.22, metalness: 0, envMapIntensity: 0.12 }))
  const white = tr(new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.35 }))
  const brass = tr(new THREE.MeshStandardMaterial({ color: 0xd9b25a, metalness: 1, roughness: 0.3 }))
  // royal korpusi: egri yon tomoni bilan, qirralari silliq
  const shape = new THREE.Shape()
  shape.moveTo(-0.75, 0); shape.lineTo(0.75, 0); shape.lineTo(0.75, 0.9)
  shape.bezierCurveTo(0.75, 1.6, 0.1, 1.5, -0.1, 1.9); shape.quadraticCurveTo(-0.2, 2.02, -0.4, 2.02); shape.lineTo(-0.75, 2.02); shape.lineTo(-0.75, 0)
  const body = new THREE.Mesh(tr(new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 24 })), black)
  body.rotation.x = -Math.PI / 2; body.position.y = 0.6; piano.add(body)
  // ichki oltin rang (qopqoq ochiq turgani ko'rinsin)
  // ichki qism: oltin rama, torlar va qizil namat
  const harpTex = tr(canvasTex(256, 512, g => {
    g.fillStyle = '#2a0f12'; g.fillRect(0, 0, 256, 512)
    g.fillStyle = '#c9a24e'; g.beginPath(); g.moveTo(20, 500); g.lineTo(236, 500); g.lineTo(236, 300); g.bezierCurveTo(236, 120, 120, 120, 60, 30); g.lineTo(20, 30); g.closePath(); g.fill()
    g.fillStyle = '#8a1424'; g.fillRect(20, 440, 216, 30)
    g.strokeStyle = 'rgba(240,230,210,.85)'; g.lineWidth = 1
    for (let x = 28; x < 232; x += 5) { g.beginPath(); g.moveTo(x, 470); g.lineTo(x, x < 120 ? 40 : 300 - (x - 120) * 0.2 - (232 - x) * 1.2); g.stroke() }
  }))
  harpTex.repeat.set(1 / 1.5, 1 / 2.02); harpTex.offset.set(0.5, 0)
  const inner = new THREE.Mesh(tr(new THREE.ShapeGeometry(shape, 24)), tr(new THREE.MeshStandardMaterial({ map: harpTex, roughness: 0.5, metalness: 0.3 }))); inner.scale.set(0.95, 0.95, 1); inner.rotation.x = -Math.PI / 2; inner.position.set(0, 0.926, -0.05); piano.add(inner)
  const hinge = new THREE.Group(); hinge.position.set(0.77, 0.93, 0); hinge.rotation.z = 0.5; piano.add(hinge)
  const pl = new THREE.Mesh(tr(new THREE.ExtrudeGeometry(shape, { depth: 0.015, bevelEnabled: false, curveSegments: 24 })), black)
  pl.rotation.x = -Math.PI / 2; pl.position.x = -0.77; hinge.add(pl)
  // qopqoq tirgovuchi
  const prop = new THREE.Mesh(tr(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 6)), black); prop.position.set(-0.05, 1.18, -1.15); prop.rotation.z = -0.35; piano.add(prop)
  // klaviatura bloki
  const kb = new THREE.Mesh(tr(new RoundedBoxGeometry(1.5, 0.1, 0.3, 2, 0.02)), black); kb.position.set(0, 0.75, 0.14); piano.add(kb)
  const keyW = tr(new RoundedBoxGeometry(0.036, 0.022, 0.15, 1, 0.004)), keyB = tr(new RoundedBoxGeometry(0.022, 0.025, 0.09, 1, 0.004))
  for (let i = 0; i < 36; i++) { const k = new THREE.Mesh(keyW, white); k.position.set(-0.665 + i * 0.038, 0.808, 0.2); piano.add(k) }
  for (let i = 0; i < 35; i++) {
    if ([2, 6].includes(i % 7)) continue
    const k = new THREE.Mesh(keyB, black); k.position.set(-0.646 + i * 0.038, 0.825, 0.165); piano.add(k)
  }
  // nota tokchasi
  const stand = new THREE.Mesh(tr(new RoundedBoxGeometry(0.7, 0.24, 0.02, 2, 0.008)), black); stand.position.set(0, 0.98, 0.0); stand.rotation.x = -0.25; piano.add(stand)
  const sheet = new THREE.Mesh(tr(new THREE.PlaneGeometry(0.4, 0.2)), tr(new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 1 }))); sheet.position.set(0, 0.99, 0.013); sheet.rotation.x = -0.25; piano.add(sheet)
  // oyoqlar (silliq, pastida mis g'ildirak)
  const legG2 = tr(new THREE.LatheGeometry([V2(0, 0), V2(0.03, 0), V2(0.035, 0.05), V2(0.045, 0.08), V2(0.04, 0.3), V2(0.06, 0.55), V2(0.07, 0.6), V2(0, 0.6)], 14))
  const caster = tr(new THREE.SphereGeometry(0.03, 10, 8))
  for (const [x, z] of [[-0.65, -0.05], [0.65, -0.05], [-0.45, -1.75]]) {
    const l = new THREE.Mesh(legG2, black); l.position.set(x, 0.02, z); piano.add(l)
    const c = new THREE.Mesh(caster, brass); c.position.set(x, 0.03, z); piano.add(c)
  }
  // pedallar
  const lyre = new THREE.Mesh(unit, black); lyre.scale.set(0.12, 0.5, 0.05); lyre.position.set(0, 0.32, -0.25); piano.add(lyre)
  for (const px of [-0.04, 0, 0.04]) { const pd = new THREE.Mesh(unit, brass); pd.scale.set(0.022, 0.012, 0.1); pd.position.set(px, 0.08, -0.2); piano.add(pd) }
  // o'rindiq
  const bench = new THREE.Mesh(tr(new RoundedBoxGeometry(0.75, 0.08, 0.36, 3, 0.03)), tr(new THREE.MeshStandardMaterial({ color: 0x1b1418, roughness: 0.7 }))); bench.position.set(0, 0.5, 0.75); piano.add(bench)
  for (const bx of [-0.32, 0.32]) for (const bz of [0.6, 0.9]) { const l = new THREE.Mesh(unit, black); l.scale.set(0.04, 0.46, 0.04); l.position.set(bx, 0.23, bz); piano.add(l) }
  piano.position.set(-3.6, 0, -14.6); piano.rotation.y = Math.PI * 0.62
  scene.add(piano); piano.updateMatrixWorld()
  const pcn = piano.localToWorld(new THREE.Vector3(0, 0, -0.9))
  const pbn = piano.localToWorld(new THREE.Vector3(0, 0, 0.75)); obs.push({ x: pbn.x, z: pbn.z, r: 0.3, y0: 0, y1: 0.6 })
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

  // --- Terrasadagi turk bayroqlari ---
  const fTime = { value: 0 }
  const flagM = tr(wavingMaterial(tr(flagTexture()), fTime)), flagG = tr(flagGeometry())
  for (const [fx, fz, sz, ph] of [[HX - 0.45, Z1 + 0.6, 1.5, 6.2]] as const) {
    const pole = new THREE.Mesh(tr(new THREE.CylinderGeometry(0.035, 0.045, ph, 10)), metal); pole.position.set(fx, ph / 2, fz); scene.add(pole)
    const knob = new THREE.Mesh(tr(new THREE.SphereGeometry(0.07, 12, 8)), goldR); knob.position.set(fx, ph + 0.05, fz); scene.add(knob)
    const f = new THREE.Mesh(flagG, flagM); f.scale.setScalar(sz); f.position.set(fx, ph - sz * 0.55, fz); scene.add(f)
    obs.push({ x: fx, z: fz, r: 0.1, y0: 0, y1: ph })
  }

  // --- Turk mozaik fonarlari (simlarga osilgan) ---
  const V2l = (x: number, y: number) => new THREE.Vector2(x, y)
  const lanternG = tr(new THREE.LatheGeometry([V2l(0.02, -0.2), V2l(0.07, -0.17), V2l(0.13, -0.08), V2l(0.15, 0.02), V2l(0.12, 0.1), V2l(0.06, 0.16), V2l(0.02, 0.18)], 16))
  const capG = tr(new THREE.ConeGeometry(0.05, 0.14, 12))
  const brassM = tr(new THREE.MeshStandardMaterial({ color: 0xc9a24e, metalness: 1, roughness: 0.35 }))
  const lanternMs = [0.95, 0.58, 0.1, 0.33, 0.8].map(h => tr(new THREE.MeshBasicMaterial({ map: tr(mosaicTexture(h)), side: THREE.DoubleSide })))
  const lGlowPts: THREE.Vector3[] = [], lGlowCols: number[] = []
  const chain: THREE.Vector3[] = []
  POLES.forEach((z, i) => {
    for (const lx of [-2.6, 0, 2.6]) {
      const top = 3.85 - 0.55 * 4 * (0.5 + lx / (2 * PX)) * (0.5 - lx / (2 * PX)) - 0.02
      const y = top - 0.55 - (lx === 0 ? 0.15 : 0)
      const g = new THREE.Group(); g.position.set(lx, y, z)
      const k = (i * 3 + (lx + 2.6) / 2.6) % lanternMs.length
      const body = new THREE.Mesh(lanternG, lanternMs[k]); g.add(body)
      const cap = new THREE.Mesh(capG, brassM); cap.position.y = 0.22; g.add(cap)
      const tip = new THREE.Mesh(capG, brassM); tip.scale.set(0.5, 0.6, 0.5); tip.rotation.x = Math.PI; tip.position.y = -0.24; g.add(tip)
      scene.add(g); lanterns.push({ g, ph: Math.random() * 6 })
      chain.push(new THREE.Vector3(lx, top, z), new THREE.Vector3(lx, y + 0.28, z))
      lGlowPts.push(new THREE.Vector3(lx, y, z)); const c = new THREE.Color().setHSL([0.95, 0.58, 0.1, 0.33, 0.8][k], 0.9, 0.6); lGlowCols.push(c.r, c.g, c.b)
    }
  })
  scene.add(new THREE.LineSegments(tr(new THREE.BufferGeometry().setFromPoints(chain)), wireM))
  const lgG = tr(new THREE.BufferGeometry().setFromPoints(lGlowPts)); lgG.setAttribute('color', new THREE.Float32BufferAttribute(lGlowCols, 3))
  const lGlowM = tr(new THREE.PointsMaterial({ size: 1.1, map: flameTex, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }))
  scene.add(new THREE.Points(lgG, lGlowM))
  up.push((t, dt) => {
    fTime.value += dt
    for (const l of lanterns) { l.g.rotation.z = Math.sin(t * 1.1 + l.ph) * 0.05; l.g.rotation.y = t * 0.15 + l.ph }
    lGlowM.opacity = 0.5 + Math.sin(t * 5) * 0.04
  })

  // --- Yorug'lik ---
  scene.add(new THREE.HemisphereLight(0xffd6ea, 0x2a1838, 0.85))
  const sun = new THREE.DirectionalLight(0xffa77a, 0.7); sun.position.set(-10, 6, -60); scene.add(sun)
  const fill = new THREE.DirectionalLight(0xffc4dc, 0.55); fill.position.set(4, 10, 20); scene.add(fill)
  const pts: [number, number, number, number, number, number][] = [
    [0, 3.4, -5, 0xffd7a0, 5, 11], [0, 3.4, -12, 0xffd7a0, 5, 11], [0, 2.8, -19.6, 0xff6fa8, 9, 9], [3.9, 1.6, -11.8, 0xffb46b, 3, 4],
  ]
  for (const [x, y, z, c, i, d] of pts) { const l = new THREE.PointLight(c, i, d, 1.3); l.position.set(x, y, z); scene.add(l) }

  // --- Oy va uchar yulduzlar ---
  // hilol oy va yulduz — bayroqdagidek
  const moonTex = tr(crescentTexture())
  const moon = new THREE.Sprite(tr(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false, transparent: true })))
  moon.position.set(-30, 38, -110); moon.scale.setScalar(34); scene.add(moon)
  const shootG = tr(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]))
  const shootM = tr(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, fog: false }))
  scene.add(new THREE.Line(shootG, shootM))
  let shootT = -1, nextShoot = 4
  const sFrom = new THREE.Vector3(), sDir = new THREE.Vector3()

  // --- "Ha" dan keyin: mushaklar va yurakcha konfetti ---
  const FWN = 1400
  const fwP = new Float32Array(FWN * 3), fwV = new Float32Array(FWN * 3), fwC = new Float32Array(FWN * 3), fwB = new Float32Array(FWN * 3), fwL = new Float32Array(FWN)
  for (let i = 0; i < FWN; i++) fwP[i * 3 + 1] = -100
  const fwG = tr(new THREE.BufferGeometry())
  fwG.setAttribute('position', new THREE.BufferAttribute(fwP, 3)); fwG.setAttribute('color', new THREE.BufferAttribute(fwC, 3))
  const fw = new THREE.Points(fwG, tr(new THREE.PointsMaterial({ size: 0.65, vertexColors: true, map: roundDot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })))
  fw.frustumCulled = false; scene.add(fw)
  let fwI = 0, fwLive = 0
  const fwCols = [0xff5aa5, 0xffd166, 0xff8fb8, 0xffffff, 0xc9a0dc, 0xff4d6d, 0x9ad7ff].map(c => new THREE.Color(c))
  function burst() {
    const cx = (Math.random() - 0.5) * 26, cy = 10 + Math.random() * 8, cz = -34 - Math.random() * 14
    const c1 = fwCols[Math.floor(Math.random() * fwCols.length)], c2 = fwCols[Math.floor(Math.random() * fwCols.length)]
    const heart = Math.random() < 0.4, n = 130, sp = 4 + Math.random() * 2.5
    for (let k = 0; k < n; k++) {
      const i = fwI; fwI = (fwI + 1) % FWN
      let vx: number, vy: number, vz: number
      if (heart) {
        const t = k / n * Math.PI * 2
        vx = 16 * Math.sin(t) ** 3 / 16; vy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16; vz = (Math.random() - 0.5) * 0.15
      } else {
        const u = Math.random() * 2 - 1, th = Math.random() * 6.283, r = Math.sqrt(1 - u * u)
        vx = r * Math.cos(th); vy = u; vz = r * Math.sin(th)
      }
      const s = sp * (heart ? 1 : 0.85 + Math.random() * 0.3)
      fwP.set([cx, cy, cz], i * 3); fwV.set([vx * s, vy * s, vz * s], i * 3)
      const c = k % 3 ? c1 : c2
      fwB.set([c.r, c.g, c.b], i * 3); fwL[i] = 1.6 + Math.random() * 0.8
    }
    fwLive = 3
    o.onBurst?.()
  }
  const confN = 220
  const conf = new THREE.InstancedMesh(tr(hGeo.clone().scale(0.22, 0.22, 0.22)), tr(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), confN)
  conf.instanceMatrix.setUsage(THREE.DynamicDrawUsage); conf.frustumCulled = false; conf.visible = false
  const cP = new Float32Array(confN * 3), cV = new Float32Array(confN), cR = new Float32Array(confN * 2)
  for (let i = 0; i < confN; i++) conf.setColorAt(i, pc[i % 3])
  scene.add(conf)
  let party = -1, nextBurst = 0, confT = 0
  const player0 = new THREE.Vector3()
  function celebrate() {
    party = 0; nextBurst = 0; confT = 12
    conf.visible = true
    for (let i = 0; i < confN; i++) {
      cP.set([player0.x + (Math.random() - 0.5) * 9, 3 + Math.random() * 6, player0.z + (Math.random() - 0.5) * 9], i * 3)
      cV[i] = 0.5 + Math.random() * 0.6; cR[i * 2] = Math.random() * 6; cR[i * 2 + 1] = (Math.random() - 0.5) * 5
    }
  }

  // uzuk yonida: qutini ochish va savol
  let ringNear = false, lidA = 0
  const lidE = new THREE.Euler()

  up.push((t, dt, p, others) => {
    player0.copy(p)
    // harakatlanayotganlar (o'yinchi va boshqalar) — gulbarg va gullar uchun
    const all = [p, ...others]
    movers.length = 0
    all.forEach((m, i) => {
      const pr = prev.get(i)
      const vx = pr ? (m.x - pr.x) / Math.max(dt, 1e-3) : 0, vz = pr ? (m.z - pr.z) / Math.max(dt, 1e-3) : 0
      if (pr) { pr.x = m.x; pr.z = m.z } else prev.set(i, { x: m.x, z: m.z })
      movers.push({ x: m.x, z: m.z, vx: Math.abs(vx) > 20 ? 0 : vx, vz: Math.abs(vz) > 20 ? 0 : vz })
    })
    kickPetals(Math.min(dt, 0.05))
    bendFlowers(t, Math.min(dt, 0.05))

    stars.rotation.y = t * 0.002
    for (const s of swing) {
      for (const m of movers) {
        const sp = Math.hypot(m.vx, m.vz)
        if (sp > 0.3 && Math.abs(m.z - s.z) < 0.6 && Math.abs(m.x - s.x) < 1.4) s.v += sp * dt * 1.8 * Math.sign(m.vz || 1)
      }
      s.v += (-s.a * 9 - s.v * 1.4) * dt; s.a += s.v * dt
      s.g.rotation.x = Math.sin(t * 1.3 + s.ph) * 0.04 + s.a
    }
    for (const b of balloons) { b.g.position.y = b.y + Math.sin(t * 0.9 + b.ph) * 0.1; b.g.rotation.y = Math.sin(t * 0.5 + b.ph) * 0.5 }
    flameM.size = 0.15 + Math.sin(t * 23) * 0.01 + Math.sin(t * 13.7) * 0.012
    glowM.opacity = 0.2 + Math.sin(t * 9) * 0.03
    ;(pool.material as THREE.MeshBasicMaterial).opacity = 0.26 + Math.sin(t * 7) * 0.04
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

    // uzuk qutisi yaqinlashganda ochiladi
    const d = Math.hypot(p.x, p.z - HEART_Z)
    const openT = Math.max(0, Math.min(1, (3.5 - d) / 2)) || (party >= 0 ? 1 : 0)
    lidA += (openT - lidA) * Math.min(1, dt * 4)
    lidE.set(-1.9 * lidA, 0, 0); lidP.rotation.copy(lidE)
    ring.position.y = 0.98 + lidA * (0.04 + Math.sin(t * 2) * 0.01)
    if (!ringNear && d < 1.5) { ringNear = true; o.onRing?.(true) }
    else if (ringNear && d > 2.2) { ringNear = false; o.onRing?.(false) }

    // uchar yulduz
    if (shootT < 0 && t > nextShoot) { shootT = 0; sFrom.set(-30 + Math.random() * 60, 40 + Math.random() * 15, -90 - Math.random() * 30); sDir.set(Math.random() < 0.5 ? -1 : 1, -0.45, 0).normalize() }
    if (shootT >= 0) {
      shootT += dt
      const k = shootT / 0.9, pa = shootG.attributes.position as THREE.BufferAttribute
      const h = sFrom.clone().addScaledVector(sDir, k * 45), tl = h.clone().addScaledVector(sDir, -7)
      pa.setXYZ(0, h.x, h.y, h.z); pa.setXYZ(1, tl.x, tl.y, tl.z); pa.needsUpdate = true
      shootM.opacity = Math.sin(Math.min(1, k) * Math.PI)
      if (k >= 1) { shootT = -1; shootM.opacity = 0; nextShoot = t + 6 + Math.random() * 10 }
    }

    // bayram
    if (party >= 0) {
      party += dt
      if (party > nextBurst) { burst(); if (Math.random() < 0.5) burst(); nextBurst = party + (party < 15 ? 0.5 + Math.random() * 0.7 : 3 + Math.random() * 5) }
      const pulse = 0.75 + Math.sin(t * 6) * 0.25
      ;(neon.material as THREE.MeshBasicMaterial).color.setScalar(pulse * 1.3)
    }
    if (fwLive > 0) {
      fwLive -= dt
      for (let i = 0; i < FWN; i++) {
        if (fwL[i] <= 0) continue
        const ix = i * 3
        fwL[i] -= dt
        fwV[ix + 1] -= 2.2 * dt
        const dr = Math.exp(-dt * 1.3)
        fwV[ix] *= dr; fwV[ix + 1] *= dr; fwV[ix + 2] *= dr
        fwP[ix] += fwV[ix] * dt; fwP[ix + 1] += fwV[ix + 1] * dt; fwP[ix + 2] += fwV[ix + 2] * dt
        const f = Math.max(0, Math.min(1, fwL[i] / 1.2)) * (0.7 + Math.random() * 0.3)
        fwC[ix] = fwB[ix] * f; fwC[ix + 1] = fwB[ix + 1] * f; fwC[ix + 2] = fwB[ix + 2] * f
      }
      fwG.attributes.position.needsUpdate = true; fwG.attributes.color.needsUpdate = true
    }
    if (confT > 0) {
      confT -= dt
      for (let i = 0; i < confN; i++) {
        const ix = i * 3
        cP[ix + 1] -= cV[i] * dt; cP[ix] += Math.sin(t * 2 + i) * dt * 0.3
        if (cP[ix + 1] < 0.02) { if (confT > 2) { cP[ix + 1] = 6 + Math.random() * 2; cP[ix] = p.x + (Math.random() - 0.5) * 9; cP[ix + 2] = p.z + (Math.random() - 0.5) * 9 } else cP[ix + 1] = 0.02 }
        cR[i * 2] += cR[i * 2 + 1] * dt
        e.set(cP[ix + 1] > 0.03 ? cR[i * 2] : -Math.PI / 2, cR[i * 2] * 0.7, 0)
        m4.compose(v3.set(cP[ix], cP[ix + 1], cP[ix + 2]), q.setFromEuler(e), s3.set(1, 1, 1))
        conf.setMatrixAt(i, m4)
      }
      conf.instanceMatrix.needsUpdate = true
    }
  })

  return {
    floors: 1,
    regions: [{ x0: -HX + 0.35, x1: HX - 0.35, z0: Z1 + 0.35, z1: Z0 - 0.35, h: 0 }],
    solids: [], cam: [], obstacles: obs,
    start: new THREE.Vector3(o.crowd ? (Math.random() - 0.5) * 1.2 : 0, 0, -1.6),
    update: (t, dt, p, others) => up.forEach(u => u(t, dt, p, others)),
    celebrate,
    dispose: () => {},
  }
}
