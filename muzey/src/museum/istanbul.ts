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

// Orqa fondagi video (bg/istanbul.mp4, birinchi kadri bg/istanbul.jpg) o'lchamlari: kenglik/balandlik nisbati, qirg'oq chizig'i
// (suv boshlanadigan qator) yuqoridan qancha pastda, surat qamrab olgan burchak
const ASP = 16 / 9, HR = 0.878, SPAN = Math.PI // har bir nusxa yarim aylanani egallaydi
const EYE = 1.8, DIP = THREE.MathUtils.degToRad(2.5) // ko'z balandligi; qirg'oq ufqdan biroz pastda
const CZ = -12 // silindr markazi (terrasa o'rtasi)
const FRONT = 0.336 // suratning qaysi joyi (Sulaymoniya masjidi) aynan oldinda, arka ortida turadi
// radius shunday tanlanadi: suratning pastki qirrasi aynan suv sathiga tushadi
const BR = (EYE - GY) / (Math.tan(DIP) + (1 - HR) * SPAN / ASP)
// suratdagi yorug' joylar (u — chapdan o'ngga 0..1): suvdagi aksi uchun [u, kenglik, rang, shaffoflik]
const GLOWS: [number, number, number, number][] = [
  [0.04, 8, 0xfff0d0, 0.35], [0.14, 8, 0xffe0b0, 0.35], [0.336, 8, 0xffc070, 0.45], [0.45, 5, 0xffd090, 0.3],
  [0.6, 8, 0xb080ff, 0.45], [0.69, 7, 0x9a8cff, 0.4], [0.81, 7, 0xe8f0ff, 0.3], [0.97, 7, 0xfff0d8, 0.3],
]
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
  wt.map.repeat.set(40, 40); wt.normalMap.repeat.set(40, 40); wt.roughnessMap.repeat.set(40, 40)
  const waterM = tr(new THREE.MeshStandardMaterial({ map: wt.map, normalMap: wt.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.18, metalness: 0.25, envMapIntensity: 0.4, color: 0x8e96cc }))
  const water = new THREE.Mesh(tr(new THREE.CircleGeometry(BR + 60, 64)), waterM)
  water.rotation.x = -Math.PI / 2; water.position.set(0, GY, CZ); scene.add(water)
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
      if (Math.hypot(cx, z - CZ) > BR - 10) continue // surat ortida qolib ketmasin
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
    { z: SHORE_N + 3.4, y: GY + 0.9, v: 11, col: 0xfff2d0, n: 30, size: 1.0 }, // oq faralar
    { z: SHORE_N + 5.8, y: GY + 0.9, v: -10, col: 0xff3b30, n: 30, size: 0.85 }, // qizil orqa chiroqlar
  ]
  for (const ln of lanes) {
    const xs = new Float32Array(ln.n), pos = new Float32Array(ln.n * 2 * 3)
    for (let i = 0; i < ln.n; i++) xs[i] = -140 + Math.random() * 280
    const g = tr(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const pts = new THREE.Points(g, tr(new THREE.PointsMaterial({ color: ln.col, size: ln.size, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })))
    pts.frustumCulled = false; scene.add(pts)
    const speed = Float32Array.from({ length: ln.n }, () => ln.v * (0.8 + Math.random() * 0.4))
    up.push((_t, dt) => {
      for (let i = 0; i < ln.n; i++) {
        xs[i] += speed[i] * dt
        if (xs[i] > 140) xs[i] -= 280; else if (xs[i] < -140) xs[i] += 280
        pos.set([xs[i] - 0.7, ln.y, ln.z, xs[i] + 0.7, ln.y, ln.z], i * 6) // har mashinada ikki chiroq
      }
      g.attributes.position.needsUpdate = true
    })
  }
  const lampPts: THREE.Vector3[] = []
  for (let x = -140; x <= 140; x += 14) lampPts.push(new THREE.Vector3(x, GY + 5.5, SHORE_N + 1.6))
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

  // --- Atrofdagi shahar: jonli video (Oltin Shox, Sulaymoniya masjidi, kechki shafaq) ---
  // Surat terrasani to'liq o'rab turgan silindrga yopishtiriladi: oldinda (−z) asl surat,
  // orqada uning ko'zgudagi aksi — shunda hech qayerda chok yo'q. Ufq chizig'i ko'z
  // balandligida, pastki qirrasi suv sathiga tegadi, tepasi osmonga asta singib ketadi.
  // Video Diego Delso suratidan (CC BY-SA 4.0) sun'iy intellekt bilan jonlantirilgan (README'ga qarang).
  {
    const H = BR * SPAN / ASP, top = EYE - BR * Math.tan(DIP) + HR * H
    const cylG = tr(new THREE.CylinderGeometry(BR, BR, H, 160, 1, true, Math.PI / 2, Math.PI * 2))
    // Aniq surat (bg/istanbul.jpg, 2560×1440) va jonli video (1280×720) bir xil kadrda.
    // Shahar va masjid har doim aniq suratdan, osmon (bulutlar, qushlar) va suv (kemalar) videodan
    // olinadi — shunda binolar xira bo'lmaydi. Video o'ynamaguncha hamma joyda surat ko'rinadi.
    const wrap = <T extends THREE.Texture>(t: T) => {
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping
      t.repeat.x = -2; t.offset.x = FRONT + 0.5 // ichidan qaralganda ko'zgu bo'lmasin; oldinda — masjid
      return t
    }
    const poster = tr(wrap(new THREE.TextureLoader().load(new URL('bg/istanbul.jpg', document.baseURI).href)))
    poster.anisotropy = 4
    const mat = tr(new THREE.MeshBasicMaterial({ map: poster, alphaMap: tr(alphaFade()), transparent: true, side: THREE.BackSide, depthWrite: false, fog: false }))
    const live = { value: 0 }, mask = tr(wrap(sharpMask()))
    mask.colorSpace = THREE.NoColorSpace
    const photo = new THREE.Mesh(cylG, mat)
    const video = document.createElement('video')
    video.muted = true; video.loop = true; video.playsInline = true; video.preload = 'auto'; video.crossOrigin = 'anonymous'
    video.setAttribute('playsinline', ''); video.setAttribute('muted', '')
    const mp4 = video.canPlayType('video/mp4; codecs="avc1.640028"') !== ''
    video.src = new URL(mp4 ? 'bg/istanbul.mp4' : 'bg/istanbul.webm', document.baseURI).href
    const vTex = tr(wrap(new THREE.VideoTexture(video)))
    mat.onBeforeCompile = sh => {
      sh.uniforms.uVideo = { value: vTex }; sh.uniforms.uMask = { value: mask }; sh.uniforms.uLive = live
      sh.fragmentShader = 'uniform sampler2D uVideo, uMask;\nuniform float uLive;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float sharp = texture2D(uMask, vMapUv).g;
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uVideo, vMapUv).rgb, uLive * (1.0 - sharp));`)
    }
    video.addEventListener('playing', () => { live.value = 1 })
    const tryPlay = () => { video.play().catch(() => {}) }
    tryPlay()
    // telefon avtomatik o'ynatishni to'xtatsa — birinchi teginishda qayta urinadi
    const onTouch = () => { if (video.paused) tryPlay() }
    window.addEventListener('pointerdown', onTouch); window.addEventListener('keydown', onTouch)
    const onVis = () => { if (document.hidden) video.pause(); else tryPlay() }
    document.addEventListener('visibilitychange', onVis)
    tr({ dispose: () => {
      window.removeEventListener('pointerdown', onTouch); window.removeEventListener('keydown', onTouch)
      document.removeEventListener('visibilitychange', onVis)
      video.pause(); video.removeAttribute('src'); video.load()
    } })
    photo.position.set(0, top - H / 2, CZ); photo.renderOrder = 0; scene.add(photo)
  }

  const cyl = tr(new THREE.CylinderGeometry(1, 1, 1, 16))

  // --- Suvdagi aks yo'llari: suratdagi yorug' joylar (masjid, qirg'oq, kemalar) suvga tushadi ---
  const streakTex = tr(canvasStreak())
  const streakG = tr(new THREE.PlaneGeometry(1, 1)); streakG.rotateX(-Math.PI / 2)
  const streakMs: THREE.MeshBasicMaterial[] = []
  // aks: manbadan tomoshabin (terrasa) tomon cho'zilgan yorug' yo'l
  const streak = (m: THREE.Material, fx: number, fz: number, w: number, len: number) => {
    const d = new THREE.Vector2(-fx, CZ - fz).normalize()
    const s = new THREE.Mesh(streakG, m); s.scale.set(w, 1, len)
    s.position.set(fx + d.x * len / 2, GY + 0.08, fz + d.y * len / 2); s.rotation.y = Math.atan2(d.x, d.y) + Math.PI
    scene.add(s)
  }
  for (const [u, w, col, op] of GLOWS) {
    const m = tr(new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, color: col }))
    streakMs.push(m)
    const a = (u - FRONT) * SPAN, r = BR - 4
    streak(m, Math.sin(a) * r, CZ - Math.cos(a) * r, w, 150)
  }
  up.push(t => streakMs.forEach((m, i) => { m.opacity = GLOWS[i][3] * (0.85 + Math.sin(t * 1.7 + i) * 0.15) }))
  const streakM = tr(new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xdfe6ff }))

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
// suratning shaffoflik niqobi: tepasi osmonga, pasti suvga asta o'tadi
function alphaFade() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256
  const g = c.getContext('2d')!, img = g.createImageData(256, 256)
  const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const v = y / 255
    const k = ss(0, 0.3, v) * ss(1, 0.95, v) * 255
    const i = (y * 256 + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = k; img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return new THREE.CanvasTexture(c)
}
// qayerda aniq surat ko'rinadi (oq) va qayerda video (qora): shahar qatori va masjid
function sharpMask() {
  const S = 256, c = document.createElement('canvas'); c.width = S; c.height = S
  const g = c.getContext('2d')!, img = g.createImageData(S, S)
  const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / (S - 1), v = y / (S - 1) // v — kadr tepasidan pastga
    const city = ss(0.58, 0.63, v) * ss(0.94, 0.92, v)
    const mosque = ss(0.25, 0.28, u) * ss(0.5, 0.47, u) * ss(0.49, 0.52, v)
    const k = Math.max(city, Math.min(mosque, ss(0.94, 0.92, v))) * 255
    const i = (y * S + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = k; img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return new THREE.CanvasTexture(c)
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
