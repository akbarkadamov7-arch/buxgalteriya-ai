import * as THREE from 'three'
import type { Theme } from '../media'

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

// Sahna bezaklari: ustunlar, daraxtlar, yulduzlar va "Marry me" uchun arka, royal, sharlar, gulbarglar.

export type DecorInfo = {
  theme: Theme
  W: number; H: number; END: number; LEN: number
  partitions: number[]
  gaps: number[] // devorda rasmlar orasidagi bo'sh joylar (z)
  sign?: string
}

export type Decor = { update: (t: number, dt: number, player: THREE.Vector3) => void; dispose: () => void }

export function addDecor(scene: THREE.Scene, d: DecorInfo): Decor {
  const bag: { dispose: () => void }[] = []
  const tr = <T extends { dispose: () => void }>(x: T) => (bag.push(x), x)
  const updates: ((t: number, dt: number, p: THREE.Vector3) => void)[] = []

  if (d.theme === 'classic') columns(scene, d, tr)
  if (d.theme === 'garden') garden(scene, d, tr, updates)
  if (d.theme === 'space') space(scene, d, tr, updates)
  if (d.theme === 'marry') marry(scene, d, tr, updates)

  return {
    update: (t, dt, p) => updates.forEach(u => u(t, dt, p)),
    dispose: () => bag.forEach(b => b.dispose()),
  }
}

type Tr = <T extends { dispose: () => void }>(x: T) => T
type Upd = ((t: number, dt: number, p: THREE.Vector3) => void)[]

// --- Klassik: oq marmar ustunlar, oltin kapitellar ---
function columns(scene: THREE.Scene, d: DecorInfo, tr: Tr) {
  const shaft = tr(new THREE.CylinderGeometry(0.16, 0.18, d.H - 0.5, 20))
  const capG = tr(new THREE.BoxGeometry(0.5, 0.18, 0.5))
  const marble = tr(new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.35 }))
  const gold = tr(new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 0.8, roughness: 0.3 }))
  for (const z of d.gaps) for (const s of [-1, 1]) {
    const x = s * (d.W / 2 - 0.3)
    const c = new THREE.Mesh(shaft, marble); c.position.set(x, (d.H - 0.5) / 2 + 0.1, z); scene.add(c)
    const top = new THREE.Mesh(capG, gold); top.position.set(x, d.H - 0.3, z); scene.add(top)
    const base = new THREE.Mesh(capG, marble); base.position.set(x, 0.09, z); scene.add(base)
  }
}

// --- Bog': tuvaklardagi daraxtlar, shift o'rnida osmon, uchib yurgan kapalaklar ---
function garden(scene: THREE.Scene, d: DecorInfo, tr: Tr, up: Upd) {
  const pot = tr(new THREE.CylinderGeometry(0.28, 0.2, 0.45, 16))
  const trunk = tr(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 8))
  const crown = tr(new THREE.IcosahedronGeometry(0.55, 1))
  const potM = tr(new THREE.MeshStandardMaterial({ color: 0xc0714a, roughness: 0.8 }))
  const woodM = tr(new THREE.MeshStandardMaterial({ color: 0x6b4a2b }))
  const leafs = [0x5f9e4f, 0x76b35a, 0x4c8a45].map(c => tr(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true })))
  d.gaps.forEach((z, i) => {
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(s * (d.W / 2 - 0.45), 0, z)
      const p = new THREE.Mesh(pot, potM); p.position.y = 0.22; g.add(p)
      const t = new THREE.Mesh(trunk, woodM); t.position.y = 0.85; g.add(t)
      const c = new THREE.Mesh(crown, leafs[(i + (s > 0 ? 1 : 0)) % 3]); c.position.y = 1.5; c.scale.set(1, 1.15, 1); g.add(c)
      scene.add(g)
    }
  })
  // kapalaklar
  const wingG = tr(new THREE.CircleGeometry(0.06, 12))
  const flies: { g: THREE.Group; l: THREE.Mesh; r: THREE.Mesh; ph: number; z: number }[] = []
  for (let i = 0; i < 10; i++) {
    const m = tr(new THREE.MeshBasicMaterial({ color: [0xffb347, 0xff7eb6, 0x8ec5ff, 0xfff27a][i % 4], side: THREE.DoubleSide }))
    const g = new THREE.Group()
    const l = new THREE.Mesh(wingG, m); l.position.x = -0.06; g.add(l)
    const r = new THREE.Mesh(wingG, m); r.position.x = 0.06; g.add(r)
    scene.add(g)
    flies.push({ g, l, r, ph: Math.random() * 10, z: -2 - Math.random() * (d.LEN - 4) })
  }
  up.push(t => {
    for (const f of flies) {
      const a = t * 0.4 + f.ph
      f.g.position.set(Math.sin(a) * (d.W / 2 - 0.8), 2.1 + Math.sin(a * 2.3) * 0.5, f.z + Math.cos(a * 0.7) * 1.5)
      f.g.rotation.y = a
      const flap = Math.sin(t * 18 + f.ph) * 0.9
      f.l.rotation.y = flap; f.r.rotation.y = -flap
    }
  })
}

// --- Kosmos: yulduzlar osmoni, uchib yurgan sayyoralar ---
function space(scene: THREE.Scene, d: DecorInfo, tr: Tr, up: Upd) {
  const n = 1500
  const pts = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(30 + Math.random() * 30)
    v.y = Math.abs(v.y) + 4
    pts.set([v.x, v.y, v.z - d.LEN / 2], i * 3)
  }
  const geo = tr(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(pts, 3))
  const stars = new THREE.Points(geo, tr(new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, sizeAttenuation: true, fog: false, map: roundDot(), transparent: true, depthWrite: false })))
  scene.add(stars)
  const planets: THREE.Mesh[] = []
  const sph = tr(new THREE.SphereGeometry(1, 32, 20))
  ;[[0x9b7bff, 2.6], [0x4fd1c5, 1.6], [0xff8a65, 1.1]].forEach(([c, r], i) => {
    const m = new THREE.Mesh(sph, tr(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.6 })))
    m.scale.setScalar(r); m.position.set((i - 1) * 9, 12 + i * 2, -d.LEN * (0.25 + i * 0.3)); scene.add(m); planets.push(m)
  })
  const ring = new THREE.Mesh(tr(new THREE.TorusGeometry(4.2, 0.18, 8, 64)), tr(new THREE.MeshBasicMaterial({ color: 0xd9c8ff, fog: false })))
  ring.rotation.x = 1.2; planets[0].add(ring); ring.scale.setScalar(1 / 2.6)
  up.push(t => {
    stars.rotation.y = t * 0.005
    planets.forEach((p, i) => (p.rotation.y = t * (0.1 + i * 0.05)))
  })
}

// --- Marry me: atirgul arkasi, royal, sharlar, katta yozuv va gulbarglar ---
function marry(scene: THREE.Scene, d: DecorInfo, tr: Tr, up: Upd) {
  const endZ = d.END
  // Arka: yarim halqa + ikki ustun, atirgullar bilan
  const arcR = 2.0, arcY = 1.75, arcZ = endZ + 0.35
  const greenM = tr(new THREE.MeshStandardMaterial({ color: 0x4f7d45, roughness: 0.9 }))
  const arc = new THREE.Mesh(tr(new THREE.TorusGeometry(arcR, 0.07, 8, 48, Math.PI)), greenM)
  arc.position.set(0, arcY, arcZ); scene.add(arc)
  const legG = tr(new THREE.CylinderGeometry(0.07, 0.07, arcY, 8))
  for (const s of [-1, 1]) { const l = new THREE.Mesh(legG, greenM); l.position.set(s * arcR, arcY / 2, arcZ); scene.add(l) }
  const roseG = tr(new THREE.IcosahedronGeometry(0.11, 1))
  const roseMs = [0xd7263d, 0xf25c7a, 0xffffff, 0xff9eb5].map(c => tr(new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, flatShading: true })))
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI
    const r = new THREE.Mesh(roseG, roseMs[i % 4])
    r.position.set(Math.cos(a) * arcR + (Math.random() - 0.5) * 0.1, arcY + Math.sin(a) * arcR, arcZ + (Math.random() - 0.5) * 0.15)
    r.scale.setScalar(0.8 + Math.random() * 0.6); scene.add(r)
  }
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) {
    const r = new THREE.Mesh(roseG, roseMs[(i + (s > 0 ? 2 : 0)) % 4])
    r.position.set(s * arcR + (Math.random() - 0.5) * 0.12, (i / 16) * arcY + 0.1, arcZ + (Math.random() - 0.5) * 0.15); scene.add(r)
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
  sign.position.set(0, 0.85, endZ + 0.03); scene.add(sign)

  // Royal (grand piano)
  const piano = new THREE.Group()
  const black = tr(new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.15, metalness: 0.3 }))
  const white = tr(new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.4 }))
  const shape = new THREE.Shape()
  shape.moveTo(-0.75, 0); shape.lineTo(0.75, 0); shape.lineTo(0.75, 0.9)
  shape.bezierCurveTo(0.75, 1.6, 0.1, 1.5, -0.1, 1.9); shape.lineTo(-0.75, 1.9); shape.lineTo(-0.75, 0)
  const bodyG = tr(new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: false }))
  const body = new THREE.Mesh(bodyG, black); body.rotation.x = -Math.PI / 2; body.position.y = 0.62; piano.add(body)
  // qopqoq o'ng uzun tomonidan ochilgan
  const hinge = new THREE.Group(); hinge.position.set(0.75, 0.95, 0); hinge.rotation.z = 0.55; piano.add(hinge)
  const lid = new THREE.Mesh(tr(new THREE.ShapeGeometry(shape)), tr(new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.15, metalness: 0.3, side: THREE.DoubleSide })))
  lid.rotation.x = -Math.PI / 2; lid.position.x = -0.75; hinge.add(lid)
  const keys = new THREE.Mesh(tr(new THREE.BoxGeometry(1.4, 0.05, 0.2)), white); keys.position.set(0, 0.8, 0.12); piano.add(keys)
  for (let i = 0; i < 14; i++) {
    if ([2, 6, 9, 13].includes(i)) continue
    const k = new THREE.Mesh(tr(new THREE.BoxGeometry(0.05, 0.03, 0.12)), black); k.position.set(-0.66 + i * 0.1, 0.83, 0.08); piano.add(k)
  }
  const legG2 = tr(new THREE.CylinderGeometry(0.04, 0.05, 0.62, 8))
  for (const [x, z] of [[-0.65, -0.05], [0.65, -0.05], [-0.4, -1.7]]) { const l = new THREE.Mesh(legG2, black); l.position.set(x, 0.31, z); piano.add(l) }
  piano.position.set(-d.W / 2 + 1.3, 0, endZ + 4.2); piano.rotation.y = Math.PI * 0.62
  scene.add(piano)

  // Sharlar butun yo'l bo'ylab
  const balG = tr(new THREE.SphereGeometry(0.22, 20, 16))
  const balMs = [0xe0485e, 0xff9eb5, 0xffffff, 0xd7263d].map(col => tr(new THREE.MeshStandardMaterial({ color: col, roughness: 0.25, metalness: 0.1 })))
  const strM = tr(new THREE.LineBasicMaterial({ color: 0xbbbbbb }))
  const balloons: { g: THREE.Group; y: number; ph: number }[] = []
  const nB = Math.min(40, Math.round(d.LEN / 1.2))
  for (let i = 0; i < nB; i++) {
    const g = new THREE.Group()
    const b = new THREE.Mesh(balG, balMs[i % 4]); b.scale.y = 1.18; g.add(b)
    const sg = tr(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.26, 0), new THREE.Vector3(0, -1.0, 0)]))
    g.add(new THREE.Line(sg, strM))
    const y = d.H - 0.55 - Math.random() * 0.5
    g.position.set((Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * (d.W / 2 - 1.3)), y, -1.5 - Math.random() * (d.LEN - 3))
    scene.add(g); balloons.push({ g, y, ph: Math.random() * 6 })
  }

  // Gulbarglar: yozuvga yaqinlashganda yog'iladi
  const n = 400
  const pos = new Float32Array(n * 3)
  const vel = new Float32Array(n)
  const reset = (i: number, top: boolean) => {
    pos[i * 3] = (Math.random() - 0.5) * d.W
    pos[i * 3 + 1] = top ? d.H - 0.1 : Math.random() * d.H
    pos[i * 3 + 2] = endZ + 0.5 + Math.random() * 7
    vel[i] = 0.35 + Math.random() * 0.5
  }
  for (let i = 0; i < n; i++) reset(i, false)
  const pg = tr(new THREE.BufferGeometry()); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const petals = new THREE.Points(pg, tr(new THREE.PointsMaterial({ color: 0xf25c7a, size: 0.09, transparent: true, opacity: 0, map: roundDot(), depthWrite: false })))
  scene.add(petals)
  const pm = petals.material as THREE.PointsMaterial

  up.push((t, dt, p) => {
    for (const b of balloons) { b.g.position.y = b.y + Math.sin(t * 0.9 + b.ph) * 0.12; b.g.rotation.z = Math.sin(t * 0.7 + b.ph) * 0.08 }
    const near = p.z < endZ + 9
    pm.opacity += ((near ? 0.95 : 0) - pm.opacity) * Math.min(1, dt * 2)
    if (pm.opacity < 0.01) return
    for (let i = 0; i < n; i++) {
      pos[i * 3 + 1] -= vel[i] * dt
      pos[i * 3] += Math.sin(t * 1.5 + i) * 0.003
      if (pos[i * 3 + 1] < 0.02) reset(i, true)
    }
    pg.attributes.position.needsUpdate = true
  })
}
