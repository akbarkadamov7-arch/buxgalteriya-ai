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
  const black = new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.6 })
  const white = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.7 })
  const orange = new THREE.MeshStandardMaterial({ color: 0xf59e2b, roughness: 0.5 })
  const scarf = new THREE.MeshStandardMaterial({ color, roughness: 0.8 })
  const eye = new THREE.MeshBasicMaterial({ color: 0x111111 })
  const g = new THREE.Group()
  const body = new THREE.Group()
  g.add(body)

  const sphere = geo('sph', () => new THREE.SphereGeometry(1, 24, 18))
  const torso = new THREE.Mesh(sphere, black); torso.scale.set(0.32, 0.4, 0.3); torso.position.y = 0.42; body.add(torso)
  const belly = new THREE.Mesh(sphere, white); belly.scale.set(0.25, 0.32, 0.2); belly.position.set(0, 0.4, 0.13); body.add(belly)
  const head = new THREE.Mesh(sphere, black); head.scale.setScalar(0.22); head.position.y = 0.86; body.add(head)
  const face = new THREE.Mesh(sphere, white); face.scale.set(0.16, 0.14, 0.12); face.position.set(0, 0.85, 0.12); body.add(face)
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(sphere, eye); e.scale.setScalar(0.028); e.position.set(s * 0.065, 0.9, 0.225); body.add(e)
  }
  const beak = new THREE.Mesh(geo('cone', () => new THREE.ConeGeometry(0.05, 0.13, 12)), orange)
  beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.84, 0.28); body.add(beak)
  const sc = new THREE.Mesh(geo('torus', () => new THREE.TorusGeometry(0.2, 0.05, 10, 24)), scarf)
  sc.rotation.x = Math.PI / 2; sc.position.y = 0.7; body.add(sc)
  const flippers: THREE.Mesh[] = []
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(sphere, black); f.scale.set(0.05, 0.22, 0.12)
    f.position.set(s * 0.32, 0.45, 0); f.rotation.z = s * 0.25; body.add(f); flippers.push(f)
  }
  const feet: THREE.Mesh[] = []
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(sphere, orange); f.scale.set(0.09, 0.035, 0.13)
    f.position.set(s * 0.12, 0.03, 0.06); g.add(f); feet.push(f)
  }
  return {
    group: g, height: 1.1,
    animate(t, speed) {
      const k = Math.min(speed / 2.6, 1)
      body.rotation.z = Math.sin(t * 9) * 0.12 * k
      body.position.y = Math.abs(Math.sin(t * 9)) * 0.03 * k
      flippers.forEach((f, i) => (f.rotation.z = (i ? 1 : -1) * (0.25 + (0.3 + Math.sin(t * 9) * 0.3) * k)))
      feet.forEach((f, i) => (f.position.z = 0.06 + Math.sin(t * 9 + i * Math.PI) * 0.07 * k))
    },
    dispose: mats([black, white, orange, scarf, eye]),
  }
}

function person(color: string): Avatar {
  const shirt = new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
  const pants = new THREE.MeshStandardMaterial({ color: 0x2f3a4f, roughness: 0.8 })
  const skin = new THREE.MeshStandardMaterial({ color: 0xf1c7a0, roughness: 0.7 })
  const hair = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.9 })
  const eye = new THREE.MeshBasicMaterial({ color: 0x111111 })
  const g = new THREE.Group()
  const cyl = geo('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 16))
  const cap = geo('cap', () => new THREE.CapsuleGeometry(1, 1, 6, 12))
  const sphere = geo('sph', () => new THREE.SphereGeometry(1, 24, 18))

  const torso = new THREE.Mesh(cap, shirt); torso.scale.set(0.2, 0.22, 0.14); torso.position.y = 1.0; g.add(torso)
  const head = new THREE.Mesh(sphere, skin); head.scale.setScalar(0.16); head.position.y = 1.45; g.add(head)
  const hr = new THREE.Mesh(sphere, hair); hr.scale.set(0.17, 0.1, 0.17); hr.position.set(0, 1.53, -0.02); g.add(hr)
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(sphere, eye); e.scale.setScalar(0.02); e.position.set(s * 0.055, 1.46, 0.145); g.add(e)
  }
  const limb = (m: THREE.Material, x: number, y: number, len: number, r: number) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0)
    const mesh = new THREE.Mesh(cyl, m); mesh.scale.set(r, len, r); mesh.position.y = -len / 2
    pivot.add(mesh); g.add(pivot); return pivot
  }
  const legs = [limb(pants, -0.09, 0.72, 0.7, 0.075), limb(pants, 0.09, 0.72, 0.7, 0.075)]
  const arms = [limb(shirt, -0.26, 1.22, 0.55, 0.055), limb(shirt, 0.26, 1.22, 0.55, 0.055)]
  return {
    group: g, height: 1.75,
    animate(t, speed) {
      const k = Math.min(speed / 2.6, 1)
      const sw = Math.sin(t * 8) * 0.6 * k
      legs[0].rotation.x = sw; legs[1].rotation.x = -sw
      arms[0].rotation.x = -sw * 0.8; arms[1].rotation.x = sw * 0.8
      g.children[0].position.y = 1.0 + Math.abs(Math.sin(t * 8)) * 0.03 * k
    },
    dispose: mats([shirt, pants, skin, hair, eye]),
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
