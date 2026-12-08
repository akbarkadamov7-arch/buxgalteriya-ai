import * as THREE from 'three'
import { roundDot } from './decor'
import { pbr } from './textures'
import { flagTexture, flagGeometry, wavingMaterial } from './turkish'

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
  // --- Turk bayroqlari (shamolda hilpiraydi) ---
  const fTime = { value: 0 }
  const fTex = tr(flagTexture()), fGeo = tr(flagGeometry())
  const fMat = tr(wavingMaterial(fTex, fTime)), fMatFar = tr(wavingMaterial(fTex, fTime, 0.85))
  const poleM = tr(new THREE.MeshStandardMaterial({ color: 0xd8d8de, metalness: 0.8, roughness: 0.3, emissive: 0x333338 }))
  const poleG = tr(new THREE.CylinderGeometry(1, 1, 1, 8))
  const flag = (parent: THREE.Object3D, x: number, y: number, z: number, size: number, poleH: number, far = false, rotY = 0) => {
    const p = new THREE.Mesh(poleG, poleM); p.scale.set(size * 0.03 + 0.03, poleH, size * 0.03 + 0.03); p.position.set(x, y + poleH / 2, z); parent.add(p)
    const f = new THREE.Mesh(fGeo, far ? fMatFar : fMat); f.scale.setScalar(size); f.position.set(x, y + poleH - size * 0.55, z); f.rotation.y = rotY; parent.add(f)
    return f
  }
  up.push((_t, dt) => { fTime.value += dt })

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

  // shaharcha: qirg'oqqa parallel ko'chalar bo'ylab zich uylar (4–7 qavat), och rangli devorlar,
  // derazalar (bir qismi yonib turadi), cherepitsa yoki tekis tomlar
  const fac = facadeTextures()
  const houseM = tr(new THREE.MeshStandardMaterial({ map: tr(fac.map), emissiveMap: tr(fac.lit), emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.92 }))
  const roofM = tr(new THREE.MeshStandardMaterial({ color: 0x9a4a34, roughness: 0.85 }))
  const flatM = tr(new THREE.MeshStandardMaterial({ color: 0x5a4c56, roughness: 0.95 }))
  const roofG = tr(new THREE.ConeGeometry(0.72, 1, 4)); roofG.rotateY(Math.PI / 4)
  const wallCols = ['#efe2cc', '#e6cca8', '#dba88a', '#f2dccb', '#cbb9a6', '#e8c89c', '#d9b2a2', '#c4c9bf', '#f4ece0', '#d7a27c'].map(c => new THREE.Color(c))
  const N = 520
  const houses = new THREE.InstancedMesh(unit, houseM, N), roofs = new THREE.InstancedMesh(roofG, roofM, N), flats = new THREE.InstancedMesh(unit, flatM, N)
  let n = 0, nr = 0, nf = 0
  for (let z = SHORE_N + 9; z < SHORE_N + 120 && n < N; z += 11 + Math.random() * 3) {
    const rowTilt = (Math.random() - 0.5) * 0.04
    for (let x = -220 + Math.random() * 6; x < 220 && n < N;) {
      const w = 6 + Math.random() * 6, d = 7 + Math.random() * 3
      const cx = x + w / 2; x += w + 0.4 + (Math.random() < 0.15 ? 4 + Math.random() * 5 : 0) // ba'zan tor ko'cha
      if (Math.abs(cx) < 17 && z > -30 && z < 22) continue // terrasa binosining o'zi
      if (Math.abs(cx + 66) < 26 && z < 4) continue // yaqindagi katta masjid maydoni
      const fl = 4 + Math.floor(Math.random() * 4) - (z < SHORE_N + 20 ? 1 : 0), h = fl * 3.1
      const zz = z + (Math.random() - 0.5) * 1.5
      q.setFromAxisAngle(v3.set(0, 1, 0), rowTilt)
      m4.compose(v3.set(cx, GY + h / 2, zz), q, s3.set(w, h, d)); houses.setMatrixAt(n, m4)
      houses.setColorAt(n, wallCols[Math.floor(Math.random() * wallCols.length)])
      if (Math.random() < 0.62) { m4.compose(v3.set(cx, GY + h + 0.8, zz), q, s3.set(w * 1.02, 1.6, d * 1.02)); roofs.setMatrixAt(nr++, m4) }
      else { m4.compose(v3.set(cx, GY + h + 0.25, zz), q, s3.set(w + 0.2, 0.5, d + 0.2)); flats.setMatrixAt(nf++, m4) }
      n++
    }
  }
  houses.count = n; roofs.count = nr; flats.count = nf
  scene.add(houses, roofs, flats)
  // terrasa turgan binoning o'zi
  const ownM = tr(new THREE.MeshStandardMaterial({ map: fac.map, emissiveMap: fac.lit, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.92, color: 0xe9dcc8 }))
  const own = new THREE.Mesh(unit, ownM); own.scale.set(14.5, 34, 26.5); own.position.set(0, GY / 2 - 0.62, -12); scene.add(own)

  // --- Qirg'oq yo'li: harakatlanayotgan mashina chiroqlari va ko'cha fonarlari ---
  const road = new THREE.Mesh(unit, tr(new THREE.MeshStandardMaterial({ color: 0x2a2630, roughness: 0.9 })))
  road.scale.set(440, 0.2, 7); road.position.set(0, GY + 0.15, SHORE_N + 4.6); scene.add(road)
  type Lane = { z: number; y: number; v: number; col: number; n: number; size: number }
  const lanes: Lane[] = [
    { z: SHORE_N + 3.4, y: GY + 0.9, v: 11, col: 0xfff2d0, n: 46, size: 1.0 }, // oq faralar
    { z: SHORE_N + 5.8, y: GY + 0.9, v: -10, col: 0xff3b30, n: 46, size: 0.85 }, // qizil orqa chiroqlar
    { z: SHORE_F - 2, y: GY + 1.6, v: 8, col: 0xfff2d0, n: 40, size: 0.75 }, // narigi qirg'oq
    { z: SHORE_F - 4, y: GY + 1.6, v: -8, col: 0xff4a3a, n: 40, size: 0.65 },
  ]
  for (const ln of lanes) {
    const xs = new Float32Array(ln.n), pos = new Float32Array(ln.n * 2 * 3)
    for (let i = 0; i < ln.n; i++) xs[i] = -220 + Math.random() * 440
    const g = tr(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const pts = new THREE.Points(g, tr(new THREE.PointsMaterial({ color: ln.col, size: ln.size, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })))
    pts.frustumCulled = false; scene.add(pts)
    const speed = Float32Array.from({ length: ln.n }, () => ln.v * (0.8 + Math.random() * 0.4))
    up.push((_t, dt) => {
      for (let i = 0; i < ln.n; i++) {
        xs[i] += speed[i] * dt
        if (xs[i] > 220) xs[i] -= 440; else if (xs[i] < -220) xs[i] += 440
        pos.set([xs[i] - 0.7, ln.y, ln.z, xs[i] + 0.7, ln.y, ln.z], i * 6) // har mashinada ikki chiroq
      }
      g.attributes.position.needsUpdate = true
    })
  }
  const lampPts: THREE.Vector3[] = []
  for (let x = -216; x <= 216; x += 14) lampPts.push(new THREE.Vector3(x, GY + 5.5, SHORE_N + 1.6))
  scene.add(new THREE.Points(tr(new THREE.BufferGeometry().setFromPoints(lampPts)), tr(new THREE.PointsMaterial({ color: 0xffc777, size: 2.2, map: dot, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }))))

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
  flag(galata, 0, 58.6, 0, 3, 5)
  // balkondagi ustunlar qatori (ravoqlar) va ichidan tushgan iliq nur
  const arcadeG = tr(new THREE.CylinderGeometry(0.16, 0.18, 2.4, 8))
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, c = new THREE.Mesh(arcadeG, towerM); c.position.set(Math.cos(a) * 5.25, 41.6, Math.sin(a) * 5.25); galata.add(c) }
  const innerGlow = new THREE.Mesh(tr(new THREE.CylinderGeometry(4.55, 4.55, 2.2, 32, 1, true)), tr(new THREE.MeshBasicMaterial({ color: 0xffc670 })))
  innerGlow.position.y = 41.6; galata.add(innerGlow)
  const cornice = new THREE.Mesh(tr(new THREE.TorusGeometry(4.75, 0.12, 6, 48)), tr(new THREE.MeshBasicMaterial({ color: 0xffd896 })))
  cornice.rotation.x = Math.PI / 2; cornice.position.y = 46.1; galata.add(cornice)
  // tosh devorga pastdan tushgan projektor nuri (iliq yorug'lik)
  const gl = new THREE.PointLight(0xffb870, 900, 70, 1.4); gl.position.set(-8, 6, 10); galata.add(gl)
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
    else { x = (Math.random() - 0.5) * 300; z = SHORE_F - 1 - Math.random() * 6; y = GY + 1.5 + Math.random() * 4 } // narigi qirg'oq bo'yi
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
  function mosque(x: number, z: number, R: number, minarets: 2 | 4 | 6, rotY = 0, wall: THREE.Material = mStone, lift = 0) {
    const g = new THREE.Group(); g.position.set(x, hill(x, z) - 0.5 + lift, z); g.rotation.y = rotY; scene.add(g)
    const base = new THREE.Mesh(unit, wall); base.scale.set(R * 3.2, R * 1.1, R * 3.2); base.position.y = R * 0.55; g.add(base)
    const drum = new THREE.Mesh(cyl, wall); drum.scale.set(R * 1.05, R * 0.5, R * 1.05); drum.position.y = R * 1.35; g.add(drum)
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
    const court = new THREE.Mesh(unit, wall); court.scale.set(R * 3, R * 0.6, R * 2.4); court.position.set(0, R * 0.3, R * 2.7); g.add(court)
    for (let i = -2; i <= 2; i++) { const sm = new THREE.Mesh(domeG, mDome); sm.scale.setScalar(R * 0.25); sm.position.set(i * R * 0.6, R * 0.6, R * 3.8); g.add(sm) }
    const mh = R * 4.2
    const corners = minarets === 2 ? [[-1.6, 1.6], [1.6, 1.6]] : minarets === 4 ? [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]] : [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6], [-1.6, 3.9], [1.6, 3.9]]
    corners.forEach(([cx, cz], i) => minaret(g, cx * R, cz * R, mh * (i >= 4 ? 0.85 : 1), i >= 4 ? 2 : 3))
    reflect.push({ x, w: R * 3 })
  }
  // tepalik bo'ylab bir nechta masjid: biri olti minorali, kattasi
  mosque(-58, -118, 5.2, 6, 0.15)
  mosque(-8, -124, 6.2, 4, -0.05)
  // Ayasofya: pushti-qizg'ish devorlar, tayanch ustunlar (kontrforslar)
  const pink = tr(new THREE.MeshStandardMaterial({ color: 0xe0927a, roughness: 0.85, emissive: 0xa0503a, emissiveIntensity: 0.6 }))
  mosque(42, -116, 5, 4, 0.1, pink)
  { const g = new THREE.Group(); g.position.set(42, hill(42, -116) - 0.5, -116); g.rotation.y = 0.1; scene.add(g)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const b = new THREE.Mesh(unit, pink); b.scale.set(2.2, 7, 2.2); b.position.set(sx * 5.6, 3.5, sz * 3.4); g.add(b) } }
  mosque(88, -122, 3.6, 2, -0.2)
  // bizning qirg'oqda, chap tomonda: olti minorali katta masjid, projektorlar bilan yoritilgan
  { const mound = new THREE.Mesh(tr(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2)), landM)
    mound.scale.set(46, 16, 40); mound.position.set(-66, GY, -18); scene.add(mound) }
  mosque(-66, -22, 6.8, 6, 0.55, mStone, 15.5); reflect.pop()
  { const ml = new THREE.PointLight(0xffc080, 550, 90, 1.5); ml.position.set(-48, GY + 26, -4); scene.add(ml) }
  mosque(-104, -114, 3.4, 2, 0.3)

  // tepalikdagi ulkan bayroq (Chamlija kabi, projektor bilan yoritilgan)
  { const fx = -30, fz = -146, fy = hill(fx, fz)
    const big = flag(scene, fx, fy, fz, 16, 46, false, 0.15); big.position.x -= 0
  }

  // --- Qiz minorasi (Kız Kulesi): suv o'rtasidagi orolchada ---
  { const g = new THREE.Group(); g.position.set(-20, GY, -80); g.scale.setScalar(1.5); scene.add(g)
    const rock = new THREE.Mesh(tr(new THREE.CylinderGeometry(9, 11, 2, 18)), tr(new THREE.MeshStandardMaterial({ color: 0x3a3238, roughness: 1 }))); rock.position.y = 0.5; g.add(rock)
    const kStone = tr(new THREE.MeshStandardMaterial({ color: 0xf2e4cc, roughness: 0.8, emissive: 0xc09060, emissiveIntensity: 0.6 }))
    const plat = new THREE.Mesh(unit, kStone); plat.scale.set(12, 2.5, 8); plat.position.y = 2.6; g.add(plat)
    const house = new THREE.Mesh(unit, kStone); house.scale.set(7, 4, 5); house.position.set(-2, 5.5, 0); g.add(house)
    const hr = new THREE.Mesh(roofG, leadM); hr.scale.set(7.6, 2, 5.6); hr.position.set(-2, 8.5, 0); g.add(hr)
    const tw = new THREE.Mesh(unit, kStone); tw.scale.set(3.4, 11, 3.4); tw.position.set(3, 9, 0); g.add(tw)
    const oct = new THREE.Mesh(tr(new THREE.CylinderGeometry(1.6, 1.6, 3, 8)), kStone); oct.position.set(3, 16, 0); g.add(oct)
    const tc = new THREE.Mesh(tr(new THREE.ConeGeometry(1.8, 5, 8)), leadM); tc.position.set(3, 20, 0); g.add(tc)
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, w = new THREE.Mesh(unit, glowWin); w.scale.set(0.5, 1.4, 0.1); w.position.set(3 + Math.cos(a) * 1.62, 16, Math.sin(a) * 1.62); w.rotation.y = -a + Math.PI / 2; g.add(w) }
    for (const [wx, wy] of [[-4, 5.5], [-2, 5.5], [0, 5.5], [3, 7], [3, 11]]) { const w = new THREE.Mesh(unit, glowWin); w.scale.set(0.7, 1.2, 0.1); w.position.set(wx, wy, wx > 2 ? 1.75 : 2.55); g.add(w) }
    reflect.push({ x: -20, w: 12 })
    const kl = new THREE.PointLight(0xffc880, 60, 40, 1.6); kl.position.set(0, 10, 8); g.add(kl) }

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

// Uy devori: 4 ustun × 6 qavat derazalar. map — devor (oq, instanceColor bilan bo'yaladi) va
// qorong'i oynalar; lit — faqat yonib turgan derazalar (emissiveMap)
function facadeTextures() {
  const W = 128, H = 192
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')!] as const }
  const [c1, g1] = mk(), [c2, g2] = mk()
  g1.fillStyle = '#ffffff'; g1.fillRect(0, 0, W, H)
  g1.fillStyle = 'rgba(0,0,0,.06)'; for (let y = 0; y < H; y += 32) g1.fillRect(0, y + 29, W, 3) // qavat chiziqlari
  g2.fillStyle = '#000'; g2.fillRect(0, 0, W, H)
  const lit = ['#ffd38a', '#ffe6bc', '#ffbf70', '#fff0d8']
  for (let row = 0; row < 6; row++) for (let col = 0; col < 4; col++) {
    const x = 9 + col * 30, y = 7 + row * 32, w = 15, h = 20
    g1.fillStyle = '#5c5560'; g1.fillRect(x - 2, y - 2, w + 4, h + 4) // rom
    g1.fillStyle = '#2d2c3a'; g1.fillRect(x, y, w, h)
    if (Math.random() < 0.38) {
      g2.fillStyle = lit[Math.floor(Math.random() * lit.length)]; g2.globalAlpha = 0.55 + Math.random() * 0.45; g2.fillRect(x, y, w, h)
      if (Math.random() < 0.5) { g2.fillStyle = '#000'; g2.globalAlpha = 0.5; g2.fillRect(x, y, w, h * 0.35) } // parda
      g2.globalAlpha = 1
    }
  }
  const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
  return { map: tex(c1), lit: tex(c2) }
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
