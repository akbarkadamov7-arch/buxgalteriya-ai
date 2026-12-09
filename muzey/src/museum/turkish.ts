import * as THREE from 'three'

// Turkiyaga xos belgilar: hilpiraydigan bayroq, hilol oy, mozaik fonarlar, kilim, choy stakani.

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

function star(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number) {
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = rot + i * Math.PI / 5, rr = i % 2 ? r * 0.382 : r
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  g.closePath(); g.fill()
}

// Turk bayrog'i: qizil fon, oq hilol va yulduz (rasmiy nisbatlar, G = balandlik)
export function flagTexture() {
  return canvas(600, 400, g => {
    const G = 400
    g.fillStyle = '#e30a17'; g.fillRect(0, 0, 600, 400)
    const cx = G / 2
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, G / 2, G / 4, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#e30a17'; g.beginPath(); g.arc(cx + G * 0.0625, G / 2, G * 0.2, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#fff'; star(g, cx + G * 0.0625 + G * 0.2 + G * 0.0333 + G / 8, G / 2, G / 8, Math.PI)
  })
}

// Bayroq geometriyasi: dastasi x=0 da, uzunligi 1.5, balandligi 1
export function flagGeometry() {
  const g = new THREE.PlaneGeometry(1.5, 1, 30, 10)
  g.translate(0.75, 0, 0)
  return g
}

// Shamolda hilpiraydigan material (vertex shader); time.value ni har kadrda yangilang
export function wavingMaterial(map: THREE.Texture, time: { value: number }, dim = 1) {
  const m = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, color: new THREE.Color(dim, dim, dim) })
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = time
    sh.vertexShader = 'uniform float uTime;\nvarying float vShade;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = vec3(position);
      float ph = modelMatrix[3].x * 0.37 + modelMatrix[3].z * 0.21;
      float k = position.x / 1.5;
      float w = position.x * 4.2 - uTime * 4.5 + ph;
      transformed.z += sin(w) * 0.13 * k + sin(w * 2.3 + 1.0) * 0.03 * k;
      transformed.y += -0.04 * k * k + sin(w * 0.7) * 0.02 * k;
      vShade = 0.82 + 0.18 * cos(w);`)
    sh.fragmentShader = 'varying float vShade;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= vShade;')
  }
  return m
}

// Hilol oy va yulduz (osmon uchun)
export function crescentTexture() {
  return canvas(512, 512, g => {
    const r = g.createRadialGradient(220, 256, 0, 220, 256, 250)
    r.addColorStop(0, 'rgba(255,240,215,.35)'); r.addColorStop(0.5, 'rgba(255,220,200,.12)'); r.addColorStop(1, 'rgba(255,200,220,0)')
    g.fillStyle = r; g.fillRect(0, 0, 512, 512)
    g.save()
    g.beginPath(); g.arc(210, 256, 110, 0, Math.PI * 2); g.clip()
    g.fillStyle = '#fff6e2'; g.fillRect(0, 0, 512, 512)
    g.globalCompositeOperation = 'destination-out'
    g.beginPath(); g.arc(248, 256, 92, 0, Math.PI * 2); g.fill()
    g.restore()
    g.fillStyle = '#fff6e2'; g.shadowColor = '#ffe9c0'; g.shadowBlur = 20
    star(g, 372, 256, 46, Math.PI)
  })
}

// Mozaik fonar uchun rang-barang shisha teksturasi
export function mosaicTexture(hue: number) {
  return canvas(256, 128, g => {
    g.fillStyle = '#2a1408'; g.fillRect(0, 0, 256, 128)
    const cols = [hue, hue + 0.12, hue - 0.1, hue + 0.5, 0.12]
    for (let y = 0; y < 128; y += 12) for (let x = (y / 12) % 2 ? 8 : 0; x < 256; x += 16) {
      const h = cols[Math.floor(Math.random() * cols.length)]
      g.fillStyle = `hsl(${((h % 1) + 1) % 1 * 360}, 85%, ${55 + Math.random() * 20}%)`
      g.beginPath(); g.moveTo(x + 8, y); g.lineTo(x + 15, y + 6); g.lineTo(x + 8, y + 12); g.lineTo(x + 1, y + 6); g.closePath(); g.fill()
    }
  })
}

// Kilim: geometrik naqshli gilam
export function kilimTexture() {
  return canvas(512, 512, g => {
    g.fillStyle = '#9e1b22'; g.fillRect(0, 0, 512, 512)
    g.strokeStyle = '#1f2a55'; g.lineWidth = 26; g.strokeRect(20, 20, 472, 472)
    g.strokeStyle = '#e8b04a'; g.lineWidth = 8; g.strokeRect(44, 44, 424, 424)
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f2e6cf' : '#1f2a55'; g.beginPath(); const x = 30 + i * 28.5; g.moveTo(x, 6); g.lineTo(x + 14, 20); g.lineTo(x, 34); g.lineTo(x - 14, 20); g.fill() }
    const dia = (cx: number, cy: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.fill() }
    for (const cy of [150, 256, 362]) {
      dia(256, cy, 70, '#1f2a55'); dia(256, cy, 52, '#e8b04a'); dia(256, cy, 34, '#9e1b22'); dia(256, cy, 14, '#f2e6cf')
      for (const s of [-1, 1]) { dia(256 + s * 130, cy, 30, '#2f6b5a'); dia(256 + s * 130, cy, 14, '#f2e6cf') }
    }
    g.fillStyle = 'rgba(0,0,0,.08)'
    for (let y = 0; y < 512; y += 4) g.fillRect(0, y, 512, 1)
  })
}

// Nozik belli turk choy stakani (lale shaklida)
export function teaGlassGeometry() {
  const V = (x: number, y: number) => new THREE.Vector2(x, y)
  return new THREE.LatheGeometry([V(0, 0), V(0.022, 0), V(0.026, 0.01), V(0.016, 0.035), V(0.013, 0.05), V(0.02, 0.075), V(0.027, 0.1), V(0.025, 0.1)], 20)
}
export function teaGeometry() {
  const V = (x: number, y: number) => new THREE.Vector2(x, y)
  return new THREE.LatheGeometry([V(0, 0.004), V(0.02, 0.004), V(0.023, 0.01), V(0.014, 0.035), V(0.012, 0.05), V(0.018, 0.07), V(0.022, 0.085), V(0, 0.085)], 18)
}
