import * as THREE from 'three'

// Kod ichida yasaladigan PBR teksturalar: rang (map), relyef (normalMap) va
// yaltirash (roughnessMap). Hammasi takrorlanuvchan (seamless), tashqi fayl yo'q.

export type Kind = 'wood' | 'deck' | 'marble' | 'grass' | 'plaster' | 'fabric' | 'stone' | 'water'
export type PBR = { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; dispose: () => void }

// --- Shovqin (seamless value noise + fbm) ---
function rng(seed: number) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}
function lattice(n: number, seed: number) {
  const r = rng(seed), a = new Float32Array(n * n)
  for (let i = 0; i < a.length; i++) a[i] = r()
  return a
}
// davr = n katak; (u, v) 0..1 oralig'ida, chetlari mos tushadi
function makeNoise(seed: number) {
  const cache = new Map<number, Float32Array>()
  return (u: number, v: number, n: number) => {
    let L = cache.get(n); if (!L) { L = lattice(n, seed + n * 131); cache.set(n, L) }
    const x = u * n, y = v * n, x0 = Math.floor(x), y0 = Math.floor(y)
    const fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    const i0 = ((x0 % n) + n) % n, j0 = ((y0 % n) + n) % n, i1 = (i0 + 1) % n, j1 = (j0 + 1) % n
    const a = L[j0 * n + i0], b = L[j0 * n + i1], c = L[j1 * n + i0], d = L[j1 * n + i1]
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
  }
}
function fbm(noise: ReturnType<typeof makeNoise>, u: number, v: number, base: number, oct: number) {
  let s = 0, amp = 0.5, n = base, tot = 0
  for (let o = 0; o < oct; o++) { s += noise(u, v, n) * amp; tot += amp; amp *= 0.5; n *= 2 }
  return s / tot
}

const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
const mix = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

function toTex(c: HTMLCanvasElement, srgb: boolean) {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Balandlikdan normal (Sobel), chetlari o'ralgan
function normalFrom(h: Float32Array, S: number, strength: number) {
  const c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d')!, img = g.createImageData(S, S), d = img.data
  const H = (x: number, y: number) => h[((y + S) % S) * S + ((x + S) % S)]
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x - 1, y) - H(x - 1, y + 1)) * strength
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x, y - 1) - H(x + 1, y - 1)) * strength
    const l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return c
}

const cache = new Map<string, { pbr: PBR; refs: number }>()

// Bir xil parametrlar uchun teksturalar bir marta yasaladi va bo'lishiladi.
export function pbr(kind: Kind, a = '#b8835c', b = '#a9744f', S = 512): PBR {
  const key = `${kind}|${a}|${b}|${S}`
  const hit = cache.get(key)
  if (hit) { hit.refs++; return hit.pbr }
  const made = build(kind, hex(a), hex(b), S)
  const entry = { pbr: { ...made, dispose: () => { if (--entry.refs <= 0) { cache.delete(key); made.map.dispose(); made.normalMap.dispose(); made.roughnessMap.dispose() } } }, refs: 1 }
  cache.set(key, entry)
  return entry.pbr
}

function build(kind: Kind, A: number[], B: number[], S: number) {
  const noise = makeNoise(kind.length * 977 + A[0] * 3 + B[2])
  const col = new Float32Array(S * S * 3), hgt = new Float32Array(S * S), rough = new Float32Array(S * S)
  let nStrength = 2
  const r = rng(7 + A[1])

  if (kind === 'wood' || kind === 'deck') {
    // taxtalar: har biri o'z rangi, tola chiziqlari, tugunlar, ulanish joylari
    const rows = kind === 'deck' ? 6 : 8
    const tone = Array.from({ length: rows * 4 }, () => r())
    const cut = Array.from({ length: rows }, () => r())
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S
      // deck: taxtalar vertikal (v bo'ylab uzun), wood: gorizontal
      const across = kind === 'deck' ? u : v, along = kind === 'deck' ? v : u
      const row = Math.floor(across * rows), fa = across * rows - row
      const seg = (along + cut[row]) % 1 < 0.5 ? 0 : 1
      const t = tone[row * 2 + seg]
      const warp = fbm(noise, u, v, 4, 3) * 0.25
      const grain = 0.5 + 0.5 * Math.sin((fa * 5 + warp * 6 + row * 3.1) * Math.PI * 2 + fbm(noise, u, v, 8, 2) * 3)
      const fine = fbm(noise, kind === 'deck' ? u : u * 0.25, kind === 'deck' ? v * 0.25 : v, 64, 3)
      let k = 0.15 + t * 0.55 + (grain - 0.5) * 0.12 + (fine - 0.5) * 0.45
      const edge = Math.min(fa, 1 - fa) * (S / rows)
      const endJ = Math.abs(((along + cut[row]) % 0.5) - 0) * S
      let gap = edge < 1.5 ? 1 : 0
      if (endJ < 1.5 || Math.abs(endJ - S * 0.5) < 1.5) gap = 1
      k = Math.max(0, Math.min(1, k))
      let c = mix(A, B, k)
      if (gap) c = c.map(z => z * 0.35)
      else if (edge < 4) c = c.map(z => z * (0.8 + edge * 0.05))
      const i = y * S + x
      col.set(c, i * 3)
      hgt[i] = gap ? 0 : 0.6 + (grain - 0.5) * 0.08 + (fine - 0.5) * 0.12 - (edge < 4 ? (4 - edge) * 0.06 : 0)
      rough[i] = gap ? 0.95 : 0.5 + (fine - 0.5) * 0.4 + (kind === 'deck' ? 0.15 : 0)
    }
    nStrength = kind === 'deck' ? 3 : 2.2
  } else if (kind === 'marble') {
    // 2x2 plitka, yumshoq tomirlar va chok
    const T = 2
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S
      const ti = Math.floor(u * T), tj = Math.floor(v * T)
      const base = (ti + tj) % 2 ? B : A
      const turb = fbm(noise, u, v, 3, 5)
      const vein = Math.pow(1 - Math.abs(Math.sin((u * 2 + v * 3 + turb * 4.5 + (ti * 3 + tj) * 0.7) * Math.PI)), 22)
      const cloud = fbm(noise, u, v, 8, 4)
      const lum = (base[0] + base[1] + base[2]) / 765
      const veinCol = lum > 0.5 ? [120, 115, 120] : [235, 225, 215]
      let c = mix(base, veinCol, vein * 0.4)
      c = c.map(z => z * (0.94 + cloud * 0.12))
      const fu = (u * T) % 1, fv = (v * T) % 1, ed = Math.min(fu, 1 - fu, fv, 1 - fv) * S / T
      const grout = ed < 1.5
      if (grout) c = mix(c, lum > 0.5 ? [190, 185, 180] : [40, 38, 40], 0.85)
      const i = y * S + x
      col.set(c, i * 3)
      hgt[i] = grout ? 0.2 : 0.6 - vein * 0.02
      rough[i] = grout ? 0.9 : 0.12 + vein * 0.25 + cloud * 0.08
    }
    nStrength = 2.5
  } else if (kind === 'grass') {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S
      const big = fbm(noise, u, v, 4, 3), blade = fbm(noise, u, v * 0.3, 128, 2), fine = noise(u, v, 256)
      const k = Math.max(0, Math.min(1, big * 0.6 + blade * 0.5 + fine * 0.2 - 0.2))
      const c = mix(B, A, k).map((z, j) => z * (0.85 + fine * 0.25) + (j === 1 ? (blade - 0.5) * 25 : 0))
      const i = y * S + x
      col.set(c, i * 3); hgt[i] = blade * 0.7 + fine * 0.3; rough[i] = 0.9
    }
    nStrength = 3
  } else if (kind === 'plaster' || kind === 'stone') {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S
      const big = fbm(noise, u, v, 3, 4), small = fbm(noise, u, v, kind === 'stone' ? 48 : 24, 2)
      const k = kind === 'stone' ? big * 0.6 + small * 0.4 : big * 0.5 + small * 0.5
      const c = mix(B, A, kind === 'stone' ? k : big).map(z => z * (kind === 'stone' ? 0.96 + small * 0.08 : 0.99 + small * 0.02))
      const i = y * S + x
      col.set(c, i * 3)
      hgt[i] = kind === 'stone' ? big * 0.5 + small * 0.6 : small * 0.35 + big * 0.15
      rough[i] = 0.75 + small * 0.2
    }
    nStrength = kind === 'stone' ? 4 : 0.45
  } else if (kind === 'water') {
    // mayda to'lqinlar: bir yo'nalishda cho'zilgan shovqin
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S
      const w1 = fbm(noise, u, v, 6, 4), w2 = fbm(noise, u, v * 0.5, 24, 3)
      const i = y * S + x
      col.set(mix(B, A, w1), i * 3); hgt[i] = w1 * 0.6 + w2 * 0.5; rough[i] = 0.1 + w2 * 0.15
    }
    nStrength = 5
  } else {
    // fabric: polotno to'quv (dasturxon, baxmal)
    const W = 96
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S
      const wx = Math.sin(u * W * Math.PI * 2), wy = Math.sin(v * W * Math.PI * 2)
      const over = (Math.floor(u * W) + Math.floor(v * W)) % 2
      const th = over ? Math.abs(wy) : Math.abs(wx)
      const fl = fbm(noise, u, v, 8, 3)
      const c = mix(A, B, fl * 0.6 + th * 0.2)
      const i = y * S + x
      col.set(c, i * 3); hgt[i] = th * 0.5 + fl * 0.2; rough[i] = 0.85 + th * 0.1
    }
    nStrength = 1.2
  }

  const mk = (fill: (d: Uint8ClampedArray, i: number) => void) => {
    const c = document.createElement('canvas'); c.width = c.height = S
    const g = c.getContext('2d')!, img = g.createImageData(S, S)
    for (let i = 0; i < S * S; i++) { fill(img.data, i); img.data[i * 4 + 3] = 255 }
    g.putImageData(img, 0, 0)
    return c
  }
  const map = toTex(mk((d, i) => { d[i * 4] = col[i * 3]; d[i * 4 + 1] = col[i * 3 + 1]; d[i * 4 + 2] = col[i * 3 + 2] }), true)
  const roughnessMap = toTex(mk((d, i) => { const z = Math.max(0, Math.min(1, rough[i])) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = z }), false)
  const normalMap = toTex(normalFrom(hgt, S, nStrength), false)
  return { map, normalMap, roughnessMap }
}

// Qutining har tomoni uchun UV ni haqiqiy o'lchamga moslash (tekstura cho'zilmasin)
export function boxUV(w: number, h: number, d: number, tile: number) {
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.attributes.uv as THREE.BufferAttribute
  // tartib: +x, -x, +y, -y, +z, -z — har biri 4 ta uch
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k
    uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile)
  }
  return g
}

// Muhit yoritilishi (aks va yaltirash uchun): gradiyentli osmon + yorug' dog'lar
export function envTexture(top: string, mid: string, bottom: string, lights: { u: number; v: number; r: number; c: string }[] = []) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256
  const g = c.getContext('2d')!
  const gr = g.createLinearGradient(0, 0, 0, 256)
  gr.addColorStop(0, top); gr.addColorStop(0.5, mid); gr.addColorStop(1, bottom)
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256)
  for (const l of lights) {
    const rg = g.createRadialGradient(l.u * 512, l.v * 256, 0, l.u * 512, l.v * 256, l.r)
    rg.addColorStop(0, l.c); rg.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = rg; g.fillRect(0, 0, 512, 256)
  }
  const t = new THREE.CanvasTexture(c)
  t.mapping = THREE.EquirectangularReflectionMapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
