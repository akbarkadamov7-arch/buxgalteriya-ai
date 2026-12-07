import * as THREE from 'three'
import type { Theme } from '../media'

// Bo'sh devorlar uchun bezak kartinalar: kod bilan chiziladigan abstrakt asarlar (tashqi rasm kerak emas).

const PALETTES: Record<Theme, string[]> = {
  light: ['#e9c46a', '#f4a261', '#e76f51', '#2a9d8f', '#264653', '#f6efe4'],
  dark: ['#d4a373', '#bc6c25', '#606c38', '#283618', '#fefae0', '#9c6644'],
  rose: ['#ffafcc', '#ffc8dd', '#cdb4db', '#bde0fe', '#a2d2ff', '#e5989b'],
  classic: ['#7a1f2b', '#c9a14a', '#2b2b2e', '#f2efe9', '#5a3e36', '#8c6a4f'],
  garden: ['#80b918', '#55a630', '#f9dc5c', '#fffdf5', '#83c5be', '#e29578'],
  space: ['#7df9ff', '#9b7bff', '#ff8a65', '#0b0d2a', '#4fd1c5', '#f5f3ff'],
  marry: ['#f25c7a', '#ffd6de', '#e8c68e', '#fffaf7', '#c23249', '#fbe3e7'],
}

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Art = { tex: THREE.CanvasTexture; w: number; h: number }

export function makeArt(theme: Theme, index: number): Art {
  const P = PALETTES[theme]
  const r = rng(index * 7919 + theme.length * 131)
  const pick = () => P[Math.floor(r() * P.length)]
  const shapes = [[512, 640], [640, 480], [512, 512], [480, 640], [640, 448]]
  const [w, h] = shapes[index % shapes.length]
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d')!
  const style = index % 8
  const bg = style === 3 ? P[5] : pick()
  g.fillStyle = bg; g.fillRect(0, 0, w, h)

  if (style === 0) {
    // rang maydonlari
    g.filter = 'blur(6px)'
    const a = pick(), b = pick()
    g.fillStyle = a; g.fillRect(w * 0.1, h * 0.08, w * 0.8, h * 0.45)
    g.fillStyle = b; g.fillRect(w * 0.1, h * 0.58, w * 0.8, h * 0.32)
    g.filter = 'none'
  } else if (style === 1) {
    // konsentrik doiralar
    const cx = w * (0.35 + r() * 0.3), cy = h * (0.35 + r() * 0.3)
    for (let i = 7; i > 0; i--) { g.fillStyle = P[i % P.length]; g.beginPath(); g.arc(cx, cy, i * Math.min(w, h) * 0.07, 0, Math.PI * 2); g.fill() }
  } else if (style === 2) {
    // diagonal chiziqlar
    g.save(); g.translate(w / 2, h / 2); g.rotate(-0.6)
    for (let i = -14; i < 14; i++) { g.fillStyle = P[(i + 20) % P.length]; g.fillRect(i * 46, -h, 30 + r() * 20, h * 2) }
    g.restore()
  } else if (style === 3) {
    // manzara: osmon, quyosh, adirlar
    const sky = g.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, P[4]); sky.addColorStop(1, P[1])
    g.fillStyle = sky; g.fillRect(0, 0, w, h)
    g.fillStyle = P[5]; g.beginPath(); g.arc(w * (0.25 + r() * 0.5), h * 0.35, Math.min(w, h) * 0.11, 0, Math.PI * 2); g.fill()
    for (let k = 0; k < 3; k++) {
      g.fillStyle = P[(k + 2) % P.length]; g.globalAlpha = 0.75 + k * 0.08
      g.beginPath(); g.moveTo(0, h)
      const base = h * (0.55 + k * 0.13)
      for (let x = 0; x <= w; x += 16) g.lineTo(x, base - Math.sin(x / w * Math.PI * (1.5 + k) + r() * 0.2 + k) * h * 0.07)
      g.lineTo(w, h); g.fill()
    }
    g.globalAlpha = 1
  } else if (style === 4) {
    // nuqtalar to'ri
    const n = 7, cw = w / n, chh = h / Math.round(h / cw)
    for (let y = chh / 2; y < h; y += chh) for (let x = cw / 2; x < w; x += cw) {
      g.fillStyle = pick(); g.beginPath(); g.arc(x, y, cw * (0.15 + r() * 0.3), 0, Math.PI * 2); g.fill()
    }
  } else if (style === 5) {
    // erkin shakllar
    for (let k = 0; k < 7; k++) {
      g.fillStyle = pick(); g.globalAlpha = 0.85
      g.beginPath(); g.moveTo(r() * w, r() * h)
      for (let j = 0; j < 3; j++) g.bezierCurveTo(r() * w, r() * h, r() * w, r() * h, r() * w, r() * h)
      g.fill()
    }
    g.globalAlpha = 1
  } else if (style === 6) {
    // to'rtburchak kataklar va qora chiziqlar
    g.fillStyle = '#f6f1e7'; g.fillRect(0, 0, w, h)
    const xs = [0, w * (0.2 + r() * 0.2), w * (0.55 + r() * 0.2), w], ys = [0, h * (0.25 + r() * 0.2), h * (0.6 + r() * 0.2), h]
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (r() < 0.45) { g.fillStyle = P[(i * 3 + j) % 5]; g.fillRect(xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j]) }
    g.fillStyle = '#1b1b1b'
    for (const x of xs.slice(1, 3)) g.fillRect(x - 6, 0, 12, h)
    for (const y of ys.slice(1, 3)) g.fillRect(0, y - 6, w, 12)
  } else {
    // to'lqinlar
    for (let k = 0; k < 9; k++) {
      g.fillStyle = P[k % P.length]
      g.beginPath(); g.moveTo(0, h)
      const base = h * (k / 9)
      for (let x = 0; x <= w; x += 12) g.lineTo(x, base + Math.sin(x / 60 + k) * 18)
      g.lineTo(w, h); g.fill()
    }
  }
  // qog'oz donadorligi
  const img = g.getImageData(0, 0, w, h), d = img.data
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n }
  g.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return { tex, w, h }
}
