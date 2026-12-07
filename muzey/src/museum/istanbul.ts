import * as THREE from 'three'
import { roundDot } from './decor'
import { pbr } from './textures'

// Marry me foni: Istanbul, Bosfor bo'yidagi tom. Terrasa 34 m balandlikda (y=0),
// yer/suv sathi y=-34. Old tomonda (−z) Bosfor suvi, narigi qirg'oqda tepalikdagi
// masjidlar, chap tomonda chiroqlari rang almashadigan osma ko'prik, o'ngda Galata minorasi,
// suvda paromlar. Hammasi stilizatsiya qilingan, oddiy shakllardan yasalgan.

type Tr = <T extends { dispose: () => void }>(x: T) => T
const GY = -34 // yer sathi
const SHORE_N = -44 // bizning qirg'oq (suv shu yerdan boshlanadi)
const SHORE_F = -102 // narigi qirg'oq

// narigi qirg'oqdagi tepalik balandligi
function hill(x: number, z: number) {
  const d = Math.max(0, (SHORE_F - z) / 50) // qirg'oqdan uzoqlashgan sari ko'tariladi
  return GY + 1 + Math.min(1, d) * 16 + Math.sin(x * 0.03) * 3 * Math.min(1, d) + Math.sin(x * 0.011 + 1) * 4 * Math.min(1, d)
}

export function buildIstanbul(scene: THREE.Scene, tr: Tr) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3()
  const up: ((t: number, dt: number) => void)[] = []
  const unit = tr(new THREE.BoxGeometry(1, 1, 1))
  const dot = roundDot()

  // --- Suv (Bosfor) ---
  const wt = tr(pbr('water', '#2a2c5e', '#14163a', 256))
  wt.map.repeat.set(24, 10); wt.normalMap.repeat.set(24, 10); wt.roughnessMap.repeat.set(24, 10)
  const waterM = tr(new THREE.MeshStandardMaterial({ map: wt.map, normalMap: wt.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.12, metalness: 0.55, envMapIntensity: 1.4 }))
  const water = new THREE.Mesh(tr(new THREE.PlaneGeometry(420, 160)), waterM)
  water.rotation.x = -Math.PI / 2; water.position.set(0, GY, -75); scene.add(water)
  up.push(t => { wt.normalMap.offset.set(t * 0.004, t * 0.01) })

  // --- Bizning qirg'oq: past uylar, qizil cherepitsa tomlar ---
  const landM = tr(new THREE.MeshStandardMaterial({ color: 0x1c1626, roughness: 1 }))
  const land = new THREE.Mesh(tr(new THREE.PlaneGeometry(420, 140)), landM)
  land.rotation.x = -Math.PI / 2; land.position.set(0, GY + 0.05, SHORE_N + 70); scene.add(land)
  const quay = new THREE.Mesh(unit, tr(new THREE.MeshStandardMaterial({ color: 0x4a3e48, roughness: 0.9 })))
  quay.scale.set(420, 1.2, 2); quay.position.set(0, GY + 0.4, SHORE_N); scene.add(quay)

  const winTex = tr(canvasWin())
  const houseM = tr(new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.9, color: 0x6a5a62 }))
  const roofM = tr(new THREE.MeshStandardMaterial({ color: 0x8a3a2a, roughness: 0.8 }))
  const roofG = tr(new THREE.ConeGeometry(0.72, 1, 4)); roofG.rotateY(Math.PI / 4)
  const N = 170
  const houses = new THREE.InstancedMesh(unit, houseM, N), roofs = new THREE.InstancedMesh(roofG, roofM, N)
  let n = 0
  for (let tries = 0; n < N && tries < 2000; tries++) {
    const x = (Math.random() - 0.5) * 240, z = SHORE_N + 4 + Math.random() * 110
    if (Math.abs(x) < 16 && z > -30 && z < 20) continue // terrasa binosining o'zi
    const w = 6 + Math.random() * 8, d = 6 + Math.random() * 8
    const h = 8 + Math.random() * (z < -20 ? 14 : 24)
    q.setFromAxisAngle(v3.set(0, 1, 0), (Math.random() - 0.5) * 0.3)
    m4.compose(v3.set(x, GY + h / 2, z), q, s3.set(w, h, d)); houses.setMatrixAt(n, m4)
    m4.compose(v3.set(x, GY + h + 1.2, z), q, s3.set(w, 2.4, d)); roofs.setMatrixAt(n, m4)
    n++
  }
  houses.count = roofs.count = n
  scene.add(houses, roofs)
  // terrasa turgan binoning o'zi
  const own = new THREE.Mesh(unit, houseM); own.scale.set(14.5, 34, 26.5); own.position.set(0, GY / 2 - 0.62, -12); scene.add(own)

  // --- Galata minorasi (o'ng tomonda) ---
  const stone = tr(pbr('stone', '#d8c6a8', '#a8957a', 256))
  stone.map.repeat.set(4, 6); stone.normalMap.repeat.set(4, 6)
  const towerM = tr(new THREE.MeshStandardMaterial({ map: stone.map, normalMap: stone.normalMap, roughness: 0.9, emissive: 0x8a6a3a, emissiveIntensity: 0.55 }))
  const leadM = tr(new THREE.MeshStandardMaterial({ color: 0x3a3e4a, roughness: 0.5, metalness: 0.6, emissive: 0x1a1c26 }))
  const glowWin = tr(new THREE.MeshBasicMaterial({ color: 0xffcf7a }))
  const galata = new THREE.Group(); galata.position.set(54, GY, -50); scene.add(galata)
  const body = new THREE.Mesh(tr(new THREE.CylinderGeometry(4.4, 4.9, 40, 32)), towerM); body.position.y = 20; galata.add(body)
  const upper = new THREE.Mesh(tr(new THREE.CylinderGeometry(4.6, 4.4, 6, 32)), towerM); upper.position.y = 43; galata.add(upper)
  // tepadagi aylanma derazalar (tunda yonadi)
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, w = new THREE.Mesh(unit, glowWin)
    w.scale.set(0.9, 2.2, 0.2); w.position.set(Math.cos(a) * 4.62, 43, Math.sin(a) * 4.62); w.rotation.y = -a + Math.PI / 2; galata.add(w)
  }
  const balcony = new THREE.Mesh(tr(new THREE.CylinderGeometry(5.6, 5.6, 0.5, 32)), towerM); balcony.position.y = 40.2; galata.add(balcony)
  const rail = new THREE.Mesh(tr(new THREE.TorusGeometry(5.5, 0.08, 6, 48)), leadM); rail.rotation.x = Math.PI / 2; rail.position.y = 41.2; galata.add(rail)
  const cone = new THREE.Mesh(tr(new THREE.ConeGeometry(5, 12, 32)), leadM); cone.position.y = 52; galata.add(cone)
  const finial = new THREE.Mesh(tr(new THREE.SphereGeometry(0.4, 10, 8)), tr(new THREE.MeshStandardMaterial({ color: 0xe8c068, metalness: 1, roughness: 0.3 }))); finial.position.y = 58.4; galata.add(finial)
  for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) {
    const a = (i + k * 0.5) / 6 * Math.PI * 2, w = new THREE.Mesh(unit, glowWin)
    w.scale.set(0.5, 1.4, 0.2); w.position.set(Math.cos(a) * 4.5, 12 + k * 9, Math.sin(a) * 4.5); w.rotation.y = -a + Math.PI / 2; galata.add(w)
  }

  // --- Narigi qirg'oq: tepalik va uylar chiroqlari ---
  const hg = tr(new THREE.PlaneGeometry(420, 70, 140, 24))
  hg.rotateX(-Math.PI / 2); hg.translate(0, 0, SHORE_F - 35)
  { const pa = hg.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, hill(pa.getX(i), pa.getZ(i))) }
  hg.computeVertexNormals()
  scene.add(new THREE.Mesh(hg, tr(new THREE.MeshStandardMaterial({ color: 0x1e1830, roughness: 1 }))))
  const LN = 2200, lp = new Float32Array(LN * 3), lc = new Float32Array(LN * 3)
  const lcols = [0xffd58a, 0xffb46b, 0xfff1d6, 0xffc890].map(c => new THREE.Color(c))
  for (let i = 0; i < LN; i++) {
    let x: number, z: number, y: number
    if (i < 1500) { x = (Math.random() - 0.5) * 300; z = SHORE_F - 1 - Math.random() * 50; y = hill(x, z) + 0.4 + Math.random() * 1.5 }
    else { x = (Math.random() - 0.5) * 260; z = SHORE_N + 2 + Math.random() * 100; y = GY + 2 + Math.random() * 14 }
    lp.set([x, y, z], i * 3); const c = lcols[i % 4]; lc.set([c.r, c.g, c.b], i * 3)
  }
  const lg = tr(new THREE.BufferGeometry())
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 3))
  scene.add(new THREE.Points(lg, tr(new THREE.PointsMaterial({ size: 0.8, vertexColors: true, map: dot, transparent: true, depthWrite: false }))))

  // --- Masjidlar (yoritilgan, gumbazlar va minoralar) ---
  const mStone = tr(new THREE.MeshStandardMaterial({ color: 0xe9d6b4, roughness: 0.8, emissive: 0xb08850, emissiveIntensity: 0.55 }))
  const mDome = tr(new THREE.MeshStandardMaterial({ color: 0x9aa0ae, roughness: 0.45, metalness: 0.5, emissive: 0x4a4c5e, emissiveIntensity: 0.7 }))
  const gold = tr(new THREE.MeshStandardMaterial({ color: 0xffd070, metalness: 1, roughness: 0.3, emissive: 0x8a6420 }))
  const domeG = tr(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2))
  const semiG = tr(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI, 0, Math.PI / 2))
  const cyl = tr(new THREE.CylinderGeometry(1, 1, 1, 16))
  const coneG = tr(new THREE.ConeGeometry(1, 1, 16))
  const reflect: { x: number; w: number }[] = []
  function minaret(g: THREE.Group, x: number, z: number, h: number, balconies: number) {
    const sh = new THREE.Mesh(cyl, mStone); sh.scale.set(0.55, h, 0.55); sh.position.set(x, h / 2, z); g.add(sh)
    for (let b = 1; b <= balconies; b++) {
      const bl = new THREE.Mesh(cyl, mStone); bl.scale.set(0.95, 0.35, 0.95); bl.position.set(x, h * (0.5 + b * 0.4 / balconies), z); g.add(bl)
      const lt = new THREE.Mesh(cyl, glowWin); lt.scale.set(0.97, 0.08, 0.97); lt.position.set(x, h * (0.5 + b * 0.4 / balconies) + 0.22, z); g.add(lt)
    }
    const c = new THREE.Mesh(coneG, mDome); c.scale.set(0.6, 4, 0.6); c.position.set(x, h + 2, z); g.add(c)
    const f = new THREE.Mesh(cyl, gold); f.scale.set(0.08, 1, 0.08); f.position.set(x, h + 4.4, z); g.add(f)
  }
  function mosque(x: number, z: number, R: number, minarets: 2 | 4 | 6, rotY = 0) {
    const g = new THREE.Group(); g.position.set(x, hill(x, z) - 0.5, z); g.rotation.y = rotY; scene.add(g)
    const base = new THREE.Mesh(unit, mStone); base.scale.set(R * 3.2, R * 1.1, R * 3.2); base.position.y = R * 0.55; g.add(base)
    const drum = new THREE.Mesh(cyl, mStone); drum.scale.set(R * 1.05, R * 0.5, R * 1.05); drum.position.y = R * 1.35; g.add(drum)
    // baraban derazalari
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, w = new THREE.Mesh(unit, glowWin)
      w.scale.set(R * 0.12, R * 0.22, 0.1); w.position.set(Math.cos(a) * R * 1.06, R * 1.35, Math.sin(a) * R * 1.06); w.rotation.y = -a + Math.PI / 2; g.add(w)
    }
    const dome = new THREE.Mesh(domeG, mDome); dome.scale.set(R, R * 0.9, R); dome.position.y = R * 1.6; g.add(dome)
    const fin = new THREE.Mesh(cyl, gold); fin.scale.set(0.12, R * 0.5, 0.12); fin.position.y = R * 2.7; g.add(fin)
    // yarim gumbazlar (to'rt tomonda) va burchakdagi kichik gumbazlar
    for (let k = 0; k < 4; k++) {
      const sd = new THREE.Mesh(semiG, mDome); sd.scale.set(R * 0.75, R * 0.6, R * 0.75)
      const a = k * Math.PI / 2; sd.position.set(Math.sin(a) * R * 0.95, R * 1.1, Math.cos(a) * R * 0.95); sd.rotation.y = a + Math.PI / 2; g.add(sd)
      const cx = Math.cos(a + Math.PI / 4) * R * 1.75, cz = Math.sin(a + Math.PI / 4) * R * 1.75
      const sm = new THREE.Mesh(domeG, mDome); sm.scale.setScalar(R * 0.35); sm.position.set(cx, R * 1.1, cz); g.add(sm)
    }
    // hovli (oldi tomonda) va kichik gumbazlar qatori
    const court = new THREE.Mesh(unit, mStone); court.scale.set(R * 3, R * 0.6, R * 2.4); court.position.set(0, R * 0.3, R * 2.7); g.add(court)
    for (let i = -2; i <= 2; i++) { const sm = new THREE.Mesh(domeG, mDome); sm.scale.setScalar(R * 0.25); sm.position.set(i * R * 0.6, R * 0.6, R * 3.8); g.add(sm) }
    const mh = R * 4.2
    const corners = minarets === 2 ? [[-1.6, 1.6], [1.6, 1.6]] : minarets === 4 ? [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]] : [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6], [-1.6, 3.9], [1.6, 3.9]]
    corners.forEach(([cx, cz], i) => minaret(g, cx * R, cz * R, mh * (i >= 4 ? 0.85 : 1), i >= 4 ? 2 : 3))
    reflect.push({ x, w: R * 3 })
  }
  // tepalik bo'ylab bir nechta masjid: biri olti minorali, kattasi
  mosque(-58, -118, 5.2, 6, 0.15)
  mosque(-8, -124, 6.2, 4, -0.05)
  mosque(42, -116, 4.6, 4, 0.1)
  mosque(88, -122, 3.6, 2, -0.2)
  mosque(-104, -114, 3.4, 2, 0.3)

  // --- Osma ko'prik (chapda, uzoqda): rang almashadigan chiroqlar ---
  const bridge = new THREE.Group(); scene.add(bridge)
  const A = new THREE.Vector3(-150, 0, -40), B = new THREE.Vector3(-55, 0, -150) // qirg'oqdan qirg'oqqa
  const dir = B.clone().sub(A), L = dir.length(); dir.normalize()
  const side = new THREE.Vector3(-dir.z, 0, dir.x)
  const deckY = GY + 14
  const bM = tr(new THREE.MeshStandardMaterial({ color: 0x5a5e70, roughness: 0.6, metalness: 0.4, emissive: 0x22242e }))
  const deck = new THREE.Mesh(unit, bM)
  deck.scale.set(3, 1, L + 40); deck.position.copy(A.clone().add(B).multiplyScalar(0.5)).setY(deckY); deck.lookAt(B.clone().setY(deckY)); bridge.add(deck)
  const T1 = A.clone().addScaledVector(dir, L * 0.2), T2 = A.clone().addScaledVector(dir, L * 0.8), TH = 34
  for (const T of [T1, T2]) for (const s of [-1, 1]) {
    const p = new THREE.Mesh(unit, bM); p.scale.set(1.4, TH, 1.4); p.position.copy(T).addScaledVector(side, s * 1.8).setY(GY + TH / 2); bridge.add(p)
    const cb = new THREE.Mesh(unit, bM); cb.scale.set(4.2, 1.2, 1.4); cb.position.copy(T).setY(GY + TH - 2); cb.lookAt(T.clone().addScaledVector(side, 5).setY(GY + TH - 2)); bridge.add(cb)
  }
  // kabel nuqtalari: anker → minora → o'rtada pastga → minora → anker
  const cablePt = (k: number) => {
    const P = A.clone().addScaledVector(dir, k * L)
    let y: number
    if (k < 0.2) y = deckY + 1 + (GY + TH - deckY - 1) * (k / 0.2)
    else if (k > 0.8) y = deckY + 1 + (GY + TH - deckY - 1) * ((1 - k) / 0.2)
    else { const u = (k - 0.5) / 0.3; y = deckY + 2 + (GY + TH - deckY - 2) * u * u }
    return P.setY(y)
  }
  const BN = 360, bp = new Float32Array(BN * 3), bc = new Float32Array(BN * 3), bk = new Float32Array(BN)
  const cableM = tr(new THREE.LineBasicMaterial({ color: 0x8a8ea0 }))
  for (const s of [-1, 1]) {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 80; i++) pts.push(cablePt(i / 80).addScaledVector(side, s * 1.8))
    bridge.add(new THREE.Line(tr(new THREE.BufferGeometry().setFromPoints(pts)), cableM))
    const hang: THREE.Vector3[] = []
    for (let i = 8; i < 72; i += 2) { const c = cablePt(i / 80).addScaledVector(side, s * 1.8); hang.push(c, c.clone().setY(deckY + 0.5)) }
    bridge.add(new THREE.LineSegments(tr(new THREE.BufferGeometry().setFromPoints(hang)), cableM))
  }
  for (let i = 0; i < BN; i++) {
    const s = i % 3 === 0 ? -1 : i % 3 === 1 ? 1 : 0, k = (i / BN)
    const p = s === 0 ? A.clone().addScaledVector(dir, k * L).addScaledVector(side, (i % 2 ? 1 : -1) * 1.6).setY(deckY + 0.7) : cablePt(k).addScaledVector(side, s * 1.8)
    bp.set([p.x, p.y, p.z], i * 3); bk[i] = k
  }
  const bG = tr(new THREE.BufferGeometry())
  bG.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bG.setAttribute('color', new THREE.BufferAttribute(bc, 3))
  bridge.add(new THREE.Points(bG, tr(new THREE.PointsMaterial({ size: 1.1, vertexColors: true, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))))
  const hue = new THREE.Color()
  up.push(t => {
    for (let i = 0; i < BN; i++) { hue.setHSL((0.75 + 0.25 * Math.sin(bk[i] * 6 - t * 0.6)) % 1, 0.85, 0.62); bc.set([hue.r, hue.g, hue.b], i * 3) }
    bG.attributes.color.needsUpdate = true
  })

  // --- Suvdagi aks yo'llari (masjidlar, minora, ko'prik) ---
  const streakTex = tr(canvasStreak())
  const streakM = tr(new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffc888 }))
  const streakG = tr(new THREE.PlaneGeometry(1, 1)); streakG.rotateX(-Math.PI / 2)
  // aks: manbadan tomoshabin (terrasa) tomon cho'zilgan yorug' yo'l
  const streak = (m: THREE.Material, fx: number, fz: number, w: number, len: number) => {
    const d = new THREE.Vector2(-fx, -12 - fz).normalize()
    const s = new THREE.Mesh(streakG, m); s.scale.set(w, 1, len)
    s.position.set(fx + d.x * len / 2, GY + 0.08, fz + d.y * len / 2); s.rotation.y = Math.atan2(d.x, d.y) + Math.PI
    scene.add(s)
  }
  for (const r of reflect) streak(streakM, r.x * 0.97, SHORE_F + 1, r.w * 0.8, 50)
  const bStreak = tr(new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xc890ff }))
  for (let k = 0.3; k < 0.8; k += 0.1) { const p = A.clone().addScaledVector(dir, k * L); if (p.z < SHORE_F || p.z > SHORE_N) continue; streak(bStreak, p.x, p.z - 2, 3, 22) }
  up.push(t => { streakM.opacity = 0.5 + Math.sin(t * 1.7) * 0.06; bStreak.opacity = 0.4 + Math.sin(t * 2.3 + 1) * 0.08 })

  // --- Paromlar (Bosfor bo'ylab suzadi) ---
  const hullM = tr(new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.6, emissive: 0x3a3a3a }))
  const ferryWin = tr(new THREE.MeshBasicMaterial({ color: 0xffe2a0 }))
  const ferries: { g: THREE.Group; v: number }[] = []
  for (const [z, v] of [[-58, 2.4], [-76, -1.8], [-90, 3]] as const) {
    const g = new THREE.Group()
    const hull = new THREE.Mesh(unit, hullM); hull.scale.set(16, 2, 4.4); hull.position.y = 1; g.add(hull)
    const cab = new THREE.Mesh(unit, hullM); cab.scale.set(11, 1.8, 3.6); cab.position.y = 2.9; g.add(cab)
    const wnd = new THREE.Mesh(unit, ferryWin); wnd.scale.set(10.6, 0.7, 3.7); wnd.position.y = 3; g.add(wnd)
    const fun = new THREE.Mesh(cyl, tr(new THREE.MeshStandardMaterial({ color: 0xc23a2a }))); fun.scale.set(0.6, 1.6, 0.6); fun.position.set(0, 4.5, 0); g.add(fun)
    const wake = new THREE.Mesh(streakG, streakM); wake.scale.set(3, 1, 10); wake.rotation.y = Math.PI / 2; wake.position.set(v > 0 ? -12 : 12, -0.0, 0); g.add(wake)
    g.position.set((Math.random() - 0.5) * 200, GY, z); scene.add(g); ferries.push({ g, v })
  }
  up.push((_t, dt) => { for (const f of ferries) { f.g.position.x += f.v * dt; if (f.g.position.x > 140) f.g.position.x = -140; if (f.g.position.x < -140) f.g.position.x = 140 } })

  // --- Chag'alaylar (osmonda aylanib uchadi) ---
  const gullM = tr(new THREE.MeshBasicMaterial({ color: 0xf2ecf4, side: THREE.DoubleSide }))
  const wingG = tr(new THREE.PlaneGeometry(0.9, 0.22)); wingG.translate(0.45, 0, 0)
  const gulls: { g: THREE.Group; l: THREE.Mesh; r: THREE.Mesh; c: THREE.Vector3; R: number; s: number; ph: number }[] = []
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group(), l = new THREE.Mesh(wingG, gullM), r = new THREE.Mesh(wingG, gullM)
    r.rotation.y = Math.PI; g.add(l, r); scene.add(g)
    gulls.push({ g, l, r, c: new THREE.Vector3((Math.random() - 0.5) * 30, 8 + Math.random() * 8, -35 - Math.random() * 25), R: 8 + Math.random() * 10, s: 0.25 + Math.random() * 0.2, ph: Math.random() * 6 })
  }
  up.push(t => {
    for (const b of gulls) {
      const a = t * b.s + b.ph
      b.g.position.set(b.c.x + Math.cos(a) * b.R, b.c.y + Math.sin(a * 2) * 0.8, b.c.z + Math.sin(a) * b.R)
      b.g.rotation.y = -a
      const f = Math.sin(t * 7 + b.ph) * 0.5
      b.l.rotation.x = f; b.r.rotation.x = f
    }
  })

  return { update: (t: number, dt: number) => up.forEach(u => u(t, dt)) }
}

function canvasWin() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128)
  for (let y = 6; y < 128; y += 12) for (let x = 5; x < 64; x += 10) if (Math.random() < 0.42) {
    g.fillStyle = ['#ffcf7a', '#ffe2b0', '#ffb060'][Math.floor(Math.random() * 3)]; g.fillRect(x, y, 5, 7)
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
function canvasStreak() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256
  const g = c.getContext('2d')!
  for (let y = 0; y < 256; y += 3) {
    const k = 1 - y / 256, w = 10 + Math.random() * 40 * k
    g.fillStyle = `rgba(255,255,255,${(0.2 + Math.random() * 0.8) * k * k})`
    g.fillRect(32 - w / 2 + (Math.random() - 0.5) * 8, y, w, 2)
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
