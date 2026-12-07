import * as THREE from 'three'
import type { Mascot } from '../media'

// Personajlar oddiy shakllardan yig'iladi (tashqi model fayllari kerak emas).

export type Avatar = {
  group: THREE.Group
  height: number
  animate: (t: number, speed: number) => void
  dispose: () => void
}

function mats(list: THREE.Material[]) {
  return () => list.forEach(m => m.dispose())
}

const geoCache = new Map<string, THREE.BufferGeometry>()
function geo(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key)
  if (!g) { g = make(); geoCache.set(key, g) }
  return g
}

function penguin(color: string): Avatar {
  const black = new THREE.MeshStandardMaterial({ color: 0x1f232b, roughness: 0.45, metalness: 0.05 })
  const white = new THREE.MeshStandardMaterial({ color: 0xfbfbfa, roughness: 0.6 })
  const orange = new THREE.MeshStandardMaterial({ color: 0xf59a23, roughness: 0.45 })
  const beakDark = new THREE.MeshStandardMaterial({ color: 0xd9771a, roughness: 0.5 })
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffc94d, roughness: 0.6 })
  const scarf = new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
  const eye = new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.1 })
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const blush = new THREE.MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: 0.55, depthWrite: false })
  const g = new THREE.Group()
  const body = new THREE.Group(); g.add(body)
  const sphere = geo('sph', () => new THREE.SphereGeometry(1, 28, 20))

  // Tana va bosh — bitta silliq shakl (aylantirib yasalgan profil)
  const trunk = geo('pg-body', () => {
    const c = new THREE.SplineCurve([
      [0.001, 0.05], [0.2, 0.08], [0.31, 0.22], [0.335, 0.4], [0.3, 0.58], [0.235, 0.72], [0.225, 0.8], [0.235, 0.9], [0.2, 1.0], [0.11, 1.07], [0.001, 1.09],
    ].map(([x, y]) => new THREE.Vector2(x, y)))
    return new THREE.LatheGeometry(c.getPoints(40), 40)
  })
  const torso = new THREE.Mesh(trunk, black); body.add(torso)
  // oq qorin va yuz
  const belly = new THREE.Mesh(sphere, white); belly.scale.set(0.255, 0.33, 0.2); belly.position.set(0, 0.39, 0.13); body.add(belly)
  const head = new THREE.Group(); head.position.y = 0.9; body.add(head)
  for (const s of [-1, 1]) {
    const patch = new THREE.Mesh(sphere, white); patch.scale.set(0.095, 0.1, 0.08); patch.position.set(s * 0.068, 0.01, 0.155); head.add(patch)
  }
  const chin = new THREE.Mesh(sphere, white); chin.scale.set(0.12, 0.08, 0.09); chin.position.set(0, -0.07, 0.15); head.add(chin)
  // ko'zlar: yaltiroq qora va oq uchqun
  const eyes: THREE.Group[] = []
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.07, 0.025, 0.225); head.add(e); eyes.push(e)
    const ball = new THREE.Mesh(sphere, eye); ball.scale.set(0.042, 0.05, 0.03); e.add(ball)
    const hl = new THREE.Mesh(sphere, shine); hl.scale.setScalar(0.013); hl.position.set(s * 0.01 + 0.008, 0.018, 0.026); e.add(hl)
    const ck = new THREE.Mesh(sphere, blush); ck.scale.set(0.035, 0.02, 0.01); ck.position.set(s * 0.045, -0.055, -0.01); e.add(ck)
  }
  // tumshuq: ustki va pastki qism
  const bu = new THREE.Mesh(geo('pg-beak', () => new THREE.ConeGeometry(0.045, 0.12, 16)), orange)
  bu.rotation.x = Math.PI / 2; bu.scale.set(1, 1, 0.7); bu.position.set(0, -0.025, 0.27); head.add(bu)
  const bl = new THREE.Mesh(geo('pg-beak2', () => new THREE.ConeGeometry(0.032, 0.08, 12)), beakDark)
  bl.rotation.x = Math.PI / 2; bl.scale.set(1, 1, 0.6); bl.position.set(0, -0.05, 0.25); head.add(bl)
  // tepadagi kokilcha
  for (const [x, r] of [[-0.015, 0.25], [0.02, -0.2]]) {
    const t = new THREE.Mesh(geo('pg-tuft', () => new THREE.ConeGeometry(0.022, 0.09, 8)), black); t.position.set(x, 0.19, 0.0); t.rotation.z = r; head.add(t)
  }
  // bo'yindagi sariq dog'lar va sharf (rang — mehmonning rangi)
  for (const s of [-1, 1]) {
    const y = new THREE.Mesh(sphere, yellow); y.scale.set(0.035, 0.07, 0.05); y.position.set(s * 0.2, 0.72, 0.1); y.rotation.z = s * 0.4; body.add(y)
  }
  const sc = new THREE.Mesh(geo('pg-scarf', () => new THREE.TorusGeometry(0.215, 0.042, 12, 32)), scarf)
  sc.rotation.x = Math.PI / 2; sc.position.y = 0.74; body.add(sc)
  const tail = new THREE.Mesh(geo('pg-scarf-end', () => new THREE.BoxGeometry(0.07, 0.2, 0.025)), scarf)
  tail.position.set(0.1, 0.63, -0.19); tail.rotation.set(-0.25, 0, 0.15); body.add(tail)
  // qanotlar (yelkadan aylanadi)
  const flippers = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * 0.29, 0.62, 0.0); body.add(p)
    const f = new THREE.Mesh(sphere, black); f.scale.set(0.045, 0.23, 0.11); f.position.set(s * 0.02, -0.2, 0); p.add(f)
    return p
  })
  // dum
  const tl = new THREE.Mesh(geo('pg-tail', () => new THREE.ConeGeometry(0.08, 0.16, 12)), black)
  tl.position.set(0, 0.1, -0.29); tl.rotation.x = -2.2; body.add(tl)
  // oyoqlar: uch barmoqli panjalar
  const toe = geo('pg-toe', () => new THREE.CapsuleGeometry(0.025, 0.08, 4, 8))
  const feet = [-1, 1].map(s => {
    const f = new THREE.Group(); f.position.set(s * 0.12, 0.025, 0.08); g.add(f)
    for (const a of [-0.45, 0, 0.45]) { const t = new THREE.Mesh(toe, orange); t.rotation.set(Math.PI / 2, 0, 0); t.rotation.y = a; t.position.set(Math.sin(a) * 0.04, 0, Math.cos(a) * 0.05); t.scale.y = 0.9; f.add(t) }
    return f
  })
  let blinkAt = 2 + Math.random() * 3
  return {
    group: g, height: 1.15,
    animate(t, speed) {
      const k = Math.min(speed / 2.6, 1)
      const w = Math.sin(t * 9)
      body.rotation.z = w * 0.13 * k
      body.position.y = Math.abs(w) * 0.035 * k
      head.rotation.z = k ? -w * 0.05 : Math.sin(t * 0.7) * 0.06
      head.rotation.x = k ? 0 : Math.sin(t * 0.45) * 0.05
      flippers.forEach((f, i) => (f.rotation.z = (i ? 1 : -1) * (0.12 + (0.35 + w * 0.25) * k + (k ? 0 : Math.sin(t * 1.3) * 0.04))))
      feet.forEach((f, i) => { f.position.z = 0.08 + Math.sin(t * 9 + i * Math.PI) * 0.08 * k; f.position.y = 0.025 + Math.max(0, Math.sin(t * 9 + i * Math.PI)) * 0.04 * k })
      // ko'z qisish
      if (t > blinkAt + 0.14) blinkAt = t + 2.5 + Math.random() * 3
      const shut = t > blinkAt && t < blinkAt + 0.14
      eyes.forEach(e => (e.scale.y = shut ? 0.12 : 1))
    },
    dispose: mats([black, white, orange, beakDark, yellow, scarf, eye, shine, blush]),
  }
}

function person(color: string): Avatar {
  // ko'ylak rangini biroz to'qroq qilib shim uchun ishlatamiz
  const shirt = new THREE.MeshStandardMaterial({ color, roughness: 0.75 })
  const pants = new THREE.MeshStandardMaterial({ color: 0x2c3447, roughness: 0.85 })
  const skin = new THREE.MeshStandardMaterial({ color: 0xeec19a, roughness: 0.65 })
  const hair = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.9 })
  const shoe = new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.5 })
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const dark = new THREE.MeshBasicMaterial({ color: 0x1a1410 })
  const lip = new THREE.MeshStandardMaterial({ color: 0xb5524b, roughness: 0.6 })
  const g = new THREE.Group()
  const body = new THREE.Group(); g.add(body)
  const sphere = geo('sph', () => new THREE.SphereGeometry(1, 24, 18))
  const cap = geo('cap', () => new THREE.CapsuleGeometry(1, 1, 6, 14))
  const limbG = geo('limb', () => new THREE.CylinderGeometry(1, 0.82, 1, 14))

  // tana
  const torso = new THREE.Mesh(cap, shirt); torso.scale.set(0.19, 0.17, 0.12); torso.position.y = 1.12; body.add(torso)
  const chest = new THREE.Mesh(sphere, shirt); chest.scale.set(0.21, 0.13, 0.13); chest.position.y = 1.26; body.add(chest)
  const belt = new THREE.Mesh(limbG, shoe); belt.scale.set(0.165, 0.04, 0.115); belt.position.y = 0.9; body.add(belt)
  const hips = new THREE.Mesh(sphere, pants); hips.scale.set(0.17, 0.1, 0.115); hips.position.y = 0.84; body.add(hips)
  const neck = new THREE.Mesh(limbG, skin); neck.scale.set(0.055, 0.1, 0.055); neck.position.y = 1.42; body.add(neck)
  // bosh
  const headG = new THREE.Group(); headG.position.y = 1.58; body.add(headG)
  const head = new THREE.Mesh(sphere, skin); head.scale.set(0.135, 0.155, 0.14); headG.add(head)
  const hr = new THREE.Mesh(sphere, hair); hr.scale.set(0.145, 0.11, 0.15); hr.position.set(0, 0.06, -0.012); headG.add(hr)
  const back = new THREE.Mesh(sphere, hair); back.scale.set(0.138, 0.13, 0.11); back.position.set(0, 0.0, -0.045); headG.add(back)
  const fringe = new THREE.Mesh(sphere, hair); fringe.scale.set(0.12, 0.045, 0.06); fringe.position.set(0.02, 0.1, 0.095); fringe.rotation.z = -0.25; headG.add(fringe)
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(sphere, skin); ear.scale.set(0.025, 0.04, 0.03); ear.position.set(s * 0.135, -0.005, 0); headG.add(ear)
    const ew = new THREE.Mesh(sphere, white); ew.scale.set(0.026, 0.022, 0.012); ew.position.set(s * 0.05, 0.015, 0.128); headG.add(ew)
    const pu = new THREE.Mesh(sphere, dark); pu.scale.setScalar(0.013); pu.position.set(s * 0.05, 0.013, 0.139); headG.add(pu)
    const br = new THREE.Mesh(sphere, hair); br.scale.set(0.03, 0.008, 0.01); br.position.set(s * 0.05, 0.055, 0.13); br.rotation.z = s * -0.15; headG.add(br)
  }
  const nose = new THREE.Mesh(sphere, skin); nose.scale.set(0.018, 0.025, 0.022); nose.position.set(0, -0.02, 0.142); headG.add(nose)
  const smile = new THREE.Mesh(geo('smile', () => new THREE.TorusGeometry(0.035, 0.007, 6, 16, Math.PI)), lip)
  smile.rotation.z = Math.PI; smile.position.set(0, -0.055, 0.128); headG.add(smile)

  // qo'l-oyoqlar: yelka/son atrofida aylanadi
  const pivot = (x: number, y: number) => { const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p); return p }
  const seg = (parent: THREE.Object3D, m: THREE.Material, len: number, r: number, y = 0) => {
    const mesh = new THREE.Mesh(limbG, m); mesh.scale.set(r, len, r); mesh.position.y = y - len / 2; parent.add(mesh); return mesh
  }
  const legs = [-1, 1].map(s => {
    const p = pivot(s * 0.085, 0.84)
    seg(p, pants, 0.8, 0.075)
    const f = new THREE.Mesh(cap, shoe); f.scale.set(0.055, 0.06, 0.05); f.rotation.x = Math.PI / 2; f.position.set(0, -0.8, 0.04); p.add(f)
    return p
  })
  const arms = [-1, 1].map(s => {
    const p = pivot(s * 0.235, 1.33); p.rotation.z = s * 0.08
    const j = new THREE.Mesh(sphere, shirt); j.scale.setScalar(0.065); p.add(j)
    seg(p, shirt, 0.3, 0.058)
    seg(p, skin, 0.24, 0.042, -0.3)
    const hand = new THREE.Mesh(sphere, skin); hand.scale.set(0.045, 0.055, 0.04); hand.position.y = -0.57; p.add(hand)
    return p
  })
  return {
    group: g, height: 1.78,
    animate(t, speed) {
      const k = Math.min(speed / 2.6, 1)
      const sw = Math.sin(t * 8) * 0.55 * k
      legs[0].rotation.x = sw; legs[1].rotation.x = -sw
      arms[0].rotation.x = -sw * 0.8; arms[1].rotation.x = sw * 0.8
      body.position.y = Math.abs(Math.sin(t * 8)) * 0.03 * k
      headG.rotation.y = k ? 0 : Math.sin(t * 0.6) * 0.15 // turganda atrofga qaraydi
    },
    dispose: mats([shirt, pants, skin, hair, shoe, white, dark, lip]),
  }
}

// Qahramonsiz mehmon: yorug' shar
function orb(color: string): Avatar {
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.3 })
  const g = new THREE.Group()
  const s = new THREE.Mesh(geo('sph', () => new THREE.SphereGeometry(1, 24, 18)), m)
  s.scale.setScalar(0.18); s.position.y = 1.3; g.add(s)
  return {
    group: g, height: 1.6,
    animate(t) { s.position.y = 1.3 + Math.sin(t * 2) * 0.06 },
    dispose: () => m.dispose(),
  }
}

export function makeAvatar(kind: Mascot, color: string): Avatar {
  if (kind === 'penguin') return penguin(color)
  if (kind === 'person') return person(color)
  return orb(color)
}

// Bosh ustidagi yozuv (ism yoki xabar): canvas teksturali sprite.
export function textSprite(text: string, opts: { bubble?: boolean; color?: string } = {}) {
  const c = document.createElement('canvas')
  const g = c.getContext('2d')!
  const font = `${opts.bubble ? 500 : 700} 34px Manrope, system-ui, sans-serif`
  g.font = font
  // Uzun xabarni qatorlarga bo'lish
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w
    if (g.measureText(next).width > 460 && cur) { lines.push(cur); cur = w } else cur = next
    if (lines.length >= 3) break
  }
  if (cur && lines.length < 4) lines.push(cur)
  const w = Math.min(520, Math.max(...lines.map(l => g.measureText(l).width)) + 44)
  const h = lines.length * 44 + 26 + (opts.bubble ? 18 : 0)
  c.width = Math.ceil(w); c.height = Math.ceil(h)
  g.font = font
  g.fillStyle = opts.bubble ? '#ffffff' : (opts.color ?? '#1f1b16')
  g.beginPath(); g.roundRect(0, 0, w, h - (opts.bubble ? 18 : 0), 22); g.fill()
  if (opts.bubble) {
    g.beginPath(); g.moveTo(w / 2 - 14, h - 19); g.lineTo(w / 2, h - 1); g.lineTo(w / 2 + 14, h - 19); g.fill()
  }
  g.fillStyle = opts.bubble ? '#1f1b16' : '#ffffff'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  lines.forEach((l, i) => g.fillText(l, w / 2, 13 + 22 + i * 44))
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })
  const sp = new THREE.Sprite(mat)
  const scale = 0.0021
  sp.scale.set(c.width * scale, c.height * scale, 1)
  sp.renderOrder = 10
  return { sprite: sp, height: c.height * scale, dispose: () => { tex.dispose(); mat.dispose() } }
}
