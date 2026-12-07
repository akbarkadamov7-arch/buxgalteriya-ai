import * as THREE from 'three'
import type { Theme } from '../media'
import { P, type Circle } from './building'

// Sahna bezaklari: markaziy haykal, o'rindiqlar, o'simliklar va har sahnaning o'zi:
// klassik ustunlar, bog' daraxtlari va kapalaklari, kosmos yulduzlari,
// "Marry me" uchun atirgul arkasi, royal, sharlar va gulbarglar.

let dotTex: THREE.CanvasTexture | null = null
function roundDot(): THREE.Texture {
  if (dotTex) return dotTex
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 32, 0, Math.PI * 2); g.fill()
  dotTex = new THREE.CanvasTexture(c)
  return dotTex
}

export type DecorInfo = {
  theme: Theme
  floors: number; FH: number; CH: number
  top: number // yuqori qavat poli
  main: THREE.Vector3 // asosiy rasm devori (yuqori qavat)
  sign?: string
}

export type Decor = { update: (t: number, dt: number, player: THREE.Vector3) => void; dispose: () => void; obstacles: Circle[] }

type Tr = <T extends { dispose: () => void }>(x: T) => T
type Upd = ((t: number, dt: number, p: THREE.Vector3) => void)[]
type Ctx = { scene: THREE.Scene; d: DecorInfo; tr: Tr; up: Upd; obs: Circle[] }

export function addDecor(scene: THREE.Scene, d: DecorInfo): Decor {
  const bag: { dispose: () => void }[] = []
  const tr = <T extends { dispose: () => void }>(x: T) => (bag.push(x), x)
  const up: Upd = []
  const obs: Circle[] = []
  const c: Ctx = { scene, d, tr, up, obs }

  centerpiece(c)
  furniture(c)
  if (d.theme === 'classic') columns(c)
  if (d.theme === 'garden') garden(c)
  if (d.theme === 'space') space(c)
  if (d.theme === 'marry') marry(c)

  return {
    update: (t, dt, p) => up.forEach(u => u(t, dt, p)),
    dispose: () => bag.forEach(b => b.dispose()),
    obstacles: obs,
  }
}

const CENTER = new THREE.Vector3(0.8, 0, -11.5) // atrium o'rtasi (yer qavat), zinapoyadan biroz nariroq

// --- Atrium markazidagi haykal ---
function centerpiece({ scene, d, tr, up, obs }: Ctx) {
  const g = new THREE.Group(); g.position.copy(CENTER); scene.add(g)
  const theme = d.theme
  if (theme === 'garden') {
    // katta daraxt: yuqori qavatlardan ham ko'rinadi
    const bed = new THREE.Mesh(tr(new THREE.CylinderGeometry(1.5, 1.6, 0.45, 32)), tr(new THREE.MeshStandardMaterial({ color: 0x8a6b4a, roughness: 0.9 })))
    bed.position.y = 0.22; g.add(bed)
    const soil = new THREE.Mesh(tr(new THREE.CircleGeometry(1.4, 32)), tr(new THREE.MeshStandardMaterial({ color: 0x4a3423 })))
    soil.rotation.x = -Math.PI / 2; soil.position.y = 0.46; g.add(soil)
    const H = Math.min(d.top + 3.2, 9)
    const trunk = new THREE.Mesh(tr(new THREE.CylinderGeometry(0.18, 0.32, H, 10)), tr(new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 1 })))
    trunk.position.y = H / 2; g.add(trunk)
    const ico = tr(new THREE.IcosahedronGeometry(1, 1))
    const leaf = [0x5f9e4f, 0x76b35a, 0x4c8a45].map(c => tr(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true })))
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, r = i % 3 === 0 ? 0 : 1.2
      const m = new THREE.Mesh(ico, leaf[i % 3])
      m.position.set(Math.cos(a) * r, H - 0.6 + (i % 3) * 0.6, Math.sin(a) * r); m.scale.setScalar(1.2 + (i % 2) * 0.4); g.add(m)
    }
    obs.push({ x: CENTER.x, z: CENTER.z, r: 1.6, y0: 0, y1: 2 })
    return
  }
  // postament
  const ped = tr(new THREE.MeshStandardMaterial({ color: theme === 'dark' || theme === 'space' ? 0x1e1b24 : 0xf2eee8, roughness: 0.5 }))
  const base = new THREE.Mesh(tr(new THREE.CylinderGeometry(0.75, 0.85, 0.9, 40)), ped); base.position.y = 0.45; g.add(base)
  obs.push({ x: CENTER.x, z: CENTER.z, r: 0.9, y0: 0, y1: 2 })
  let art: THREE.Object3D
  if (theme === 'marry') {
    const s = new THREE.Shape()
    s.moveTo(0, -0.55); s.bezierCurveTo(-0.15, -0.35, -0.65, -0.05, -0.62, 0.25); s.bezierCurveTo(-0.6, 0.6, -0.15, 0.68, 0, 0.38)
    s.bezierCurveTo(0.15, 0.68, 0.6, 0.6, 0.62, 0.25); s.bezierCurveTo(0.65, -0.05, 0.15, -0.35, 0, -0.55)
    const geo = tr(new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 24 }))
    geo.center()
    art = new THREE.Mesh(geo, tr(new THREE.MeshStandardMaterial({ color: 0xe0405a, roughness: 0.25, metalness: 0.2 })))
    art.position.y = 1.65; art.scale.setScalar(1.25)
  } else if (theme === 'space') {
    art = new THREE.Group()
    const ball = new THREE.Mesh(tr(new THREE.SphereGeometry(0.45, 32, 20)), tr(new THREE.MeshStandardMaterial({ color: 0x4fd1c5, emissive: 0x2a8f88, emissiveIntensity: 0.6, roughness: 0.4 })))
    const ring = new THREE.Mesh(tr(new THREE.TorusGeometry(0.75, 0.035, 8, 64)), tr(new THREE.MeshBasicMaterial({ color: 0x7df9ff })))
    ring.rotation.x = 1.25; art.add(ball, ring); art.position.y = 1.55
  } else {
    const col = theme === 'classic' ? 0xc9a14a : theme === 'dark' ? 0xb98b4e : theme === 'rose' ? 0xf2a7b6 : 0xfafafa
    art = new THREE.Mesh(tr(new THREE.TorusKnotGeometry(0.38, 0.12, 160, 20, 2, 3)), tr(new THREE.MeshStandardMaterial({ color: col, roughness: 0.2, metalness: theme === 'light' || theme === 'rose' ? 0.05 : 0.85 })))
    art.position.y = 1.5
  }
  g.add(art)
  up.push(t => { art.rotation.y = t * 0.35 })
}

// --- O'rindiqlar va o'simliklar ---
function furniture({ scene, d, tr, obs }: Ctx) {
  const wood = tr(new THREE.MeshStandardMaterial({ color: d.theme === 'dark' || d.theme === 'space' ? 0x3a2e28 : 0xb08560, roughness: 0.6 }))
  const metal = tr(new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.4, metalness: 0.6 }))
  const seatG = tr(new THREE.BoxGeometry(1.9, 0.09, 0.55)), legG = tr(new THREE.BoxGeometry(0.06, 0.42, 0.5))
  const bench = (x: number, y: number, z: number) => {
    const g = new THREE.Group(); g.position.set(x, y, z)
    const s = new THREE.Mesh(seatG, wood); s.position.y = 0.45; g.add(s)
    for (const lx of [-0.8, 0.8]) { const l = new THREE.Mesh(legG, metal); l.position.set(lx, 0.21, 0); g.add(l) }
    scene.add(g)
    for (const k of [-0.55, 0.55]) obs.push({ x: x + k, z, r: 0.35, y0: y, y1: y + 0.6 })
  }
  const potM = tr(new THREE.MeshStandardMaterial({ color: d.theme === 'classic' ? 0xc9a14a : 0xe9e3da, roughness: 0.5, metalness: d.theme === 'classic' ? 0.7 : 0 }))
  const potG = tr(new THREE.CylinderGeometry(0.26, 0.2, 0.5, 20))
  const leafG = tr(new THREE.IcosahedronGeometry(0.42, 1))
  const leafM = tr(new THREE.MeshStandardMaterial({ color: 0x4f8a4a, roughness: 0.9, flatShading: true }))
  const trunkG = tr(new THREE.CylinderGeometry(0.05, 0.07, 1.0, 8))
  const trunkM = tr(new THREE.MeshStandardMaterial({ color: 0x6b4a2b }))
  const plant = (x: number, y: number, z: number, big: boolean) => {
    const g = new THREE.Group(); g.position.set(x, y, z)
    const p = new THREE.Mesh(potG, potM); p.position.y = 0.25; g.add(p)
    if (big) {
      const t = new THREE.Mesh(trunkG, trunkM); t.position.y = 0.95; g.add(t)
      const c = new THREE.Mesh(leafG, leafM); c.position.y = 1.65; c.scale.set(1.3, 1.5, 1.3); g.add(c)
    } else for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(leafG, leafM); c.position.set((i - 1) * 0.12, 0.75 + i * 0.12, (i % 2) * 0.1); c.scale.setScalar(0.65); g.add(c)
    }
    scene.add(g)
    obs.push({ x, z, r: big ? 0.45 : 0.3, y0: y, y1: y + 1.5 })
  }
  const big = d.theme === 'garden'
  for (let f = 0; f < d.floors; f++) {
    const y = f * d.FH
    const topMarry = d.theme === 'marry' && f === d.floors - 1
    if (!topMarry) bench(0, y, (P.AZ1 + P.GZ) / 2 + 0.5)
    for (const s of [-1, 1]) {
      plant(s * (P.AX - 0.55), y, P.AZ1 - 0.6, big)
      plant(s * (P.AX - 0.55), y, P.GZ + 0.6, big)
      plant(s * (P.WX - 0.55), y, P.WZ0 - 0.55, big)
      plant(s * (P.WX - 0.55), y, P.WZ1 + 0.55, big)
    }
  }
}

// --- Klassik: marmar ustunlar, oltin kapitellar ---
function columns({ scene, d, tr, obs }: Ctx) {
  const shaft = tr(new THREE.CylinderGeometry(0.17, 0.2, d.CH - 0.5, 24))
  const capG = tr(new THREE.BoxGeometry(0.52, 0.2, 0.52))
  const marble = tr(new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.35 }))
  const gold = tr(new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 0.8, roughness: 0.3 }))
  const col = (x: number, y: number, z: number) => {
    const c = new THREE.Mesh(shaft, marble); c.position.set(x, y + (d.CH - 0.5) / 2 + 0.2, z); scene.add(c)
    const top = new THREE.Mesh(capG, gold); top.position.set(x, y + d.CH - 0.1, z); scene.add(top)
    const base = new THREE.Mesh(capG, marble); base.position.set(x, y + 0.1, z); scene.add(base)
    obs.push({ x, z, r: 0.26, y0: y, y1: y + d.CH })
  }
  for (let f = 0; f < d.floors; f++) {
    const y = f * d.FH
    for (const s of [-1, 1]) for (const z of [-3.4, -11, -18.4]) col(s * (P.VX + 0.4), y, z)
  }
  for (const s of [-1, 1]) col(s * 2.9, d.top, d.main.z + 0.5)
}

// --- Bog': kapalaklar atrium bo'shlig'ida ---
function garden({ scene, d, tr, up }: Ctx) {
  const wingG = tr(new THREE.CircleGeometry(0.07, 12))
  const flies: { g: THREE.Group; l: THREE.Mesh; r: THREE.Mesh; ph: number; y: number; z: number }[] = []
  for (let i = 0; i < 16; i++) {
    const m = tr(new THREE.MeshBasicMaterial({ color: [0xffb347, 0xff7eb6, 0x8ec5ff, 0xfff27a][i % 4], side: THREE.DoubleSide }))
    const g = new THREE.Group()
    const l = new THREE.Mesh(wingG, m); l.position.x = -0.07; g.add(l)
    const r = new THREE.Mesh(wingG, m); r.position.x = 0.07; g.add(r)
    scene.add(g)
    flies.push({ g, l, r, ph: Math.random() * 10, y: 1.4 + Math.random() * (d.top + 2), z: -4 - Math.random() * 13 })
  }
  up.push(t => {
    for (const f of flies) {
      const a = t * 0.35 + f.ph
      f.g.position.set(Math.sin(a) * 3.2, f.y + Math.sin(a * 2.3) * 0.5, f.z + Math.cos(a * 0.7) * 2)
      f.g.rotation.y = a
      const flap = Math.sin(t * 18 + f.ph) * 0.9
      f.l.rotation.y = flap; f.r.rotation.y = -flap
    }
  })
}

// --- Kosmos: yulduzlar osmoni, sayyoralar ---
function space({ scene, d, tr, up }: Ctx) {
  const n = 1800
  const pts = new Float32Array(n * 3)
  const cy = d.floors * d.FH / 2
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(45 + Math.random() * 35)
    pts.set([v.x, Math.abs(v.y) + cy, v.z - 16], i * 3)
  }
  const geo = tr(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(pts, 3))
  const stars = new THREE.Points(geo, tr(new THREE.PointsMaterial({ color: 0xffffff, size: 0.3, sizeAttenuation: true, fog: false, map: roundDot(), transparent: true, depthWrite: false })))
  scene.add(stars)
  const planets: THREE.Mesh[] = []
  const sph = tr(new THREE.SphereGeometry(1, 32, 20))
  const roof = d.floors * d.FH
  ;[[0x9b7bff, 3.2], [0x4fd1c5, 1.8], [0xff8a65, 1.2]].forEach(([c, r], i) => {
    const m = new THREE.Mesh(sph, tr(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.6, fog: false })))
    m.scale.setScalar(r); m.position.set((i - 1) * 10, roof + 12 + i * 3, -8 - i * 9); scene.add(m); planets.push(m)
  })
  const ring = new THREE.Mesh(tr(new THREE.TorusGeometry(5, 0.2, 8, 64)), tr(new THREE.MeshBasicMaterial({ color: 0xd9c8ff, fog: false })))
  ring.rotation.x = 1.2; planets[0].add(ring); ring.scale.setScalar(1 / 3.2)
  up.push(t => {
    stars.rotation.y = t * 0.004
    planets.forEach((p, i) => (p.rotation.y = t * (0.1 + i * 0.05)))
  })
}

// --- Marry me: yuqori qavatdagi orqa zal ---
function marry({ scene, d, tr, up, obs }: Ctx) {
  const Y = d.top, endZ = d.main.z
  const arcR = 2.0, arcY = 1.75, arcZ = endZ + 0.4
  const greenM = tr(new THREE.MeshStandardMaterial({ color: 0x4f7d45, roughness: 0.9 }))
  const arc = new THREE.Mesh(tr(new THREE.TorusGeometry(arcR, 0.07, 8, 48, Math.PI)), greenM)
  arc.position.set(0, Y + arcY, arcZ); scene.add(arc)
  const legG = tr(new THREE.CylinderGeometry(0.07, 0.07, arcY, 8))
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(legG, greenM); l.position.set(s * arcR, Y + arcY / 2, arcZ); scene.add(l)
    obs.push({ x: s * arcR, z: arcZ, r: 0.15, y0: Y, y1: Y + 2 })
  }
  const roseG = tr(new THREE.IcosahedronGeometry(0.11, 1))
  const roseMs = [0xd7263d, 0xf25c7a, 0xffffff, 0xff9eb5].map(c => tr(new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, flatShading: true })))
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI
    const r = new THREE.Mesh(roseG, roseMs[i % 4])
    r.position.set(Math.cos(a) * arcR + (Math.random() - 0.5) * 0.1, Y + arcY + Math.sin(a) * arcR, arcZ + (Math.random() - 0.5) * 0.15)
    r.scale.setScalar(0.8 + Math.random() * 0.6); scene.add(r)
  }
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) {
    const r = new THREE.Mesh(roseG, roseMs[(i + (s > 0 ? 2 : 0)) % 4])
    r.position.set(s * arcR + (Math.random() - 0.5) * 0.12, Y + (i / 16) * arcY + 0.1, arcZ + (Math.random() - 0.5) * 0.15); scene.add(r)
  }

  // Katta yozuv rasm ostida
  const text = (d.sign || 'Marry me?').slice(0, 60)
  const c = document.createElement('canvas'); c.width = 1400; c.height = 260
  const g = c.getContext('2d')!
  let size = 150
  const font = () => `italic 600 ${size}px Fraunces, Georgia, serif`
  g.font = font()
  while (g.measureText(text).width > 1320 && size > 50) { size -= 6; g.font = font() }
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.shadowColor = 'rgba(194,50,73,.45)'; g.shadowBlur = 24
  g.fillStyle = '#c23249'; g.fillText(text, 700, 135)
  const tex = tr(new THREE.CanvasTexture(c)); tex.colorSpace = THREE.SRGBColorSpace
  const sign = new THREE.Mesh(tr(new THREE.PlaneGeometry(3.6, 0.67)), tr(new THREE.MeshBasicMaterial({ map: tex, transparent: true })))
  sign.position.set(0, Y + 0.85, endZ + 0.03); scene.add(sign)

  // Royal
  const piano = new THREE.Group()
  const black = tr(new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.15, metalness: 0.3 }))
  const white = tr(new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.4 }))
  const shape = new THREE.Shape()
  shape.moveTo(-0.75, 0); shape.lineTo(0.75, 0); shape.lineTo(0.75, 0.9)
  shape.bezierCurveTo(0.75, 1.6, 0.1, 1.5, -0.1, 1.9); shape.lineTo(-0.75, 1.9); shape.lineTo(-0.75, 0)
  const body = new THREE.Mesh(tr(new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: false })), black)
  body.rotation.x = -Math.PI / 2; body.position.y = 0.62; piano.add(body)
  const hinge = new THREE.Group(); hinge.position.set(0.75, 0.95, 0); hinge.rotation.z = 0.55; piano.add(hinge)
  const lid = new THREE.Mesh(tr(new THREE.ShapeGeometry(shape)), tr(new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.15, metalness: 0.3, side: THREE.DoubleSide })))
  lid.rotation.x = -Math.PI / 2; lid.position.x = -0.75; hinge.add(lid)
  const keys = new THREE.Mesh(tr(new THREE.BoxGeometry(1.4, 0.05, 0.2)), white); keys.position.set(0, 0.8, 0.12); piano.add(keys)
  const bk = tr(new THREE.BoxGeometry(0.05, 0.03, 0.12))
  for (let i = 0; i < 14; i++) {
    if ([2, 6, 9, 13].includes(i)) continue
    const k = new THREE.Mesh(bk, black); k.position.set(-0.66 + i * 0.1, 0.83, 0.08); piano.add(k)
  }
  const legG2 = tr(new THREE.CylinderGeometry(0.04, 0.05, 0.62, 8))
  for (const [x, z] of [[-0.65, -0.05], [0.65, -0.05], [-0.4, -1.7]]) { const l = new THREE.Mesh(legG2, black); l.position.set(x, 0.31, z); piano.add(l) }
  piano.position.set(-P.AX + 1.9, Y, endZ + 4.6); piano.rotation.y = Math.PI * 0.62
  scene.add(piano)
  piano.updateMatrixWorld()
  const pc = piano.localToWorld(new THREE.Vector3(0, 0, -0.9))
  obs.push({ x: pc.x, z: pc.z, r: 1.0, y0: Y, y1: Y + 1.5 })

  // Sharlar: atrium bo'shlig'ida va yuqori zalda
  const balG = tr(new THREE.SphereGeometry(0.24, 20, 16))
  const balMs = [0xe0485e, 0xff9eb5, 0xffffff, 0xd7263d].map(col => tr(new THREE.MeshStandardMaterial({ color: col, roughness: 0.25, metalness: 0.1 })))
  const strM = tr(new THREE.LineBasicMaterial({ color: 0xbbbbbb }))
  const strG = tr(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.28, 0), new THREE.Vector3(0, -1.1, 0)]))
  const balloons: { g: THREE.Group; y: number; ph: number }[] = []
  const roof = d.floors * d.FH
  for (let i = 0; i < 46; i++) {
    const g = new THREE.Group()
    const b = new THREE.Mesh(balG, balMs[i % 4]); b.scale.y = 1.18; g.add(b)
    g.add(new THREE.Line(strG, strM))
    let x: number, y: number, z: number
    if (i < 30) { x = -1.6 + Math.random() * 5.2; y = 3 + Math.random() * (roof - 4); z = -3 - Math.random() * 15 }
    else { x = (Math.random() - 0.5) * 11; y = Y + d.CH - 0.6 - Math.random() * 0.4; z = endZ + 1 + Math.random() * 7 }
    g.position.set(x, y, z); scene.add(g); balloons.push({ g, y, ph: Math.random() * 6 })
  }

  // Gulbarglar: yuqori zalga kirganda yog'iladi
  const n = 450
  const pos = new Float32Array(n * 3)
  const vel = new Float32Array(n)
  const reset = (i: number, top: boolean) => {
    pos[i * 3] = (Math.random() - 0.5) * (2 * P.AX - 0.6)
    pos[i * 3 + 1] = Y + (top ? d.CH - 0.1 : Math.random() * d.CH)
    pos[i * 3 + 2] = endZ + 0.3 + Math.random() * (P.AZ1 - endZ - 0.6)
    vel[i] = 0.35 + Math.random() * 0.5
  }
  for (let i = 0; i < n; i++) reset(i, false)
  const pg = tr(new THREE.BufferGeometry()); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const petals = new THREE.Points(pg, tr(new THREE.PointsMaterial({ color: 0xf25c7a, size: 0.09, transparent: true, opacity: 0, map: roundDot(), depthWrite: false })))
  scene.add(petals)
  const pm = petals.material as THREE.PointsMaterial

  up.push((t, dt, p) => {
    for (const b of balloons) { b.g.position.y = b.y + Math.sin(t * 0.9 + b.ph) * 0.12; b.g.rotation.z = Math.sin(t * 0.7 + b.ph) * 0.08 }
    const near = p.y > Y - 1 && p.z < P.AZ1 + 2
    pm.opacity += ((near ? 0.95 : 0) - pm.opacity) * Math.min(1, dt * 2)
    if (pm.opacity < 0.01) return
    for (let i = 0; i < n; i++) {
      pos[i * 3 + 1] -= vel[i] * dt
      pos[i * 3] += Math.sin(t * 1.5 + i) * 0.003
      if (pos[i * 3 + 1] < Y + 0.02) reset(i, true)
    }
    pg.attributes.position.needsUpdate = true
  })
}
