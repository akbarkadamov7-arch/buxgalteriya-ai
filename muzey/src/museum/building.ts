import * as THREE from 'three'
import { boxUV } from './textures'

// Ko'p qavatli muzey binosi: markazda atrium (qavatlar ochiq, balkonlar), zinapoya,
// har qavatda ikki yon qanot va orqada katta zal. Shu yerda yuriladigan joylar
// (regions), devorlar (solids) va rasm osiladigan joylar (spots) ham hisoblanadi.

export const FH = 4.4 // qavat balandligi
export const SLAB = 0.35 // pol qalinligi
export const CH = FH - SLAB // shift balandligi
const WT = 0.3 // devor qalinligi

// Reja (metr). z manfiy tomonga — ichkariga.
export const P = {
  AX: 6.5, AZ0: -2, AZ1: -21, // atrium tashqi chegarasi
  VX: 4, VZ1: -19, // yuqori qavatlarda bo'shliq: x∈[-4,4], z∈[-19,-2]
  SX0: -4, SX1: -2.4, SZ0: -7, SZ1: -19, // zinapoya
  LZ: -5.5, // yuqori qavatlarda zinapoya oldidagi maydoncha
  WX: 14.5, WZ0: -6, WZ1: -18, DZ: -12, // yon qanotlar va ularning eshigi
  PX: 10.5, PZ0: -9.5, PZ1: -14.5, // qanot o'rtasidagi ko'rgazma devori
  GZ: -30, // orqa zal
}

export type Box = { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }
export type Region = { x0: number; x1: number; z0: number; z1: number; h: number; ramp?: { zA: number; zB: number; hA: number; hB: number } }
export type Spot = { pos: THREE.Vector3; rotY: number; maxW: number; maxH: number; floor: number; order: number }
export type Mats = {
  wall: THREE.Material; floor: THREE.Material; ceil: THREE.Material; skirt: THREE.Material
  stair: THREE.Material; rail: THREE.Material; glass: THREE.Material; lamp: THREE.Material; door: THREE.Material; sky: THREE.Material
}
export type Building = {
  floors: number; top: number
  solids: Box[]; cam: Box[]; regions: Region[]; spots: Spot[]
  main: THREE.Vector3 // asosiy rasm devori markazi (yuqori qavat, orqa zal)
  banner: THREE.Vector3 // muzey nomi osiladigan joy
  lights: (f: number) => THREE.Vector3[]
}

type Door = { c: number; w: number; h: number; solid?: boolean }
type Hang = { side: 1 | -1; lo?: number; hi?: number; room: number }
type Tr = <T extends { dispose: () => void }>(x: T) => T

export function buildMuseum(scene: THREE.Scene, F: number, m: Mats, openRoof: boolean, track: Tr): Building {
  const solids: Box[] = [], cam: Box[] = [], regions: Region[] = [], spots: Spot[] = []
  const unit = track(new THREE.BoxGeometry(1, 1, 1))
  // teksturali devorlar uchun o'lchamiga mos UV li geometriya (tekstura cho'zilmaydi)
  const uvGeo = new Map<string, THREE.BufferGeometry>()
  const add = (b: Box, mat: THREE.Material) => {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0
    if (mat === m.wall) {
      const k = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}`
      let g = uvGeo.get(k); if (!g) { g = track(boxUV(w, h, d, 2.5)); uvGeo.set(k, g) }
      const mesh = new THREE.Mesh(g, mat)
      mesh.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2)
      scene.add(mesh); return mesh
    }
    const mesh = new THREE.Mesh(unit, mat)
    mesh.scale.set(w, h, d)
    mesh.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2)
    scene.add(mesh); return mesh
  }
  const B = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): Box => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1 })

  function floorPlane(x0: number, x1: number, z0: number, z1: number, y: number) {
    const w = x1 - x0, d = z1 - z0
    const g = track(new THREE.PlaneGeometry(w, d))
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 3, uv.getY(i) * d / 3)
    const mesh = new THREE.Mesh(g, m.floor)
    mesh.rotation.x = -Math.PI / 2; mesh.position.set((x0 + x1) / 2, y + 0.002, (z0 + z1) / 2); scene.add(mesh)
  }
  function slab(x0: number, x1: number, z0: number, z1: number, y: number, floor = true) {
    const b = B(x0, x1, z0, z1, y - SLAB, y)
    add(b, m.ceil); cam.push(b)
    if (floor) floorPlane(Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1), y)
  }
  const lampGeo = track(new THREE.PlaneGeometry(1.3, 0.3))
  function lamps(x0: number, x1: number, z0: number, z1: number, y: number) {
    const nx = Math.max(1, Math.round((x1 - x0) / 4)), nz = Math.max(1, Math.round((z1 - z0) / 4))
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const l = new THREE.Mesh(lampGeo, m.lamp)
      l.rotation.x = Math.PI / 2
      l.position.set(x0 + (x1 - x0) * (i + 0.5) / nx, y - SLAB - 0.01, z0 + (z1 - z0) * (j + 0.5) / nz)
      scene.add(l)
    }
  }

  // Devor: axis 'x' — x bo'ylab cho'zilgan (z = at), 'z' — z bo'ylab (x = at).
  let counter = 0
  function wall(axis: 'x' | 'z', at: number, a0: number, a1: number, f: number, o: { h?: number; t?: number; doors?: Door[]; hang?: Hang[]; ext?: boolean } = {}) {
    if (a0 > a1) [a0, a1] = [a1, a0]
    const y0 = f * FH, h = o.h ?? CH, t = o.t ?? WT
    const box = (s0: number, s1: number, yA: number, yB: number, tt = t) =>
      axis === 'x' ? B(s0, s1, at - tt / 2, at + tt / 2, yA, yB) : B(at - tt / 2, at + tt / 2, s0, s1, yA, yB)
    const lo = o.ext ? a0 - t / 2 : a0, hi = o.ext ? a1 + t / 2 : a1
    const doors = (o.doors ?? []).slice().sort((p, q) => p.c - q.c)
    let cur = lo
    const seg = (s0: number, s1: number) => {
      if (s1 - s0 < 0.01) return
      const b = box(s0, s1, y0, y0 + h); add(b, m.wall); solids.push(b); cam.push(b)
      add(box(s0, s1, y0, y0 + 0.13, t + 0.04), m.skirt)
    }
    for (const d of doors) {
      if (d.solid) continue
      const d0 = d.c - d.w / 2, d1 = d.c + d.w / 2
      seg(cur, d0)
      const lin = box(d0, d1, y0 + d.h, y0 + h); add(lin, m.wall); cam.push(lin)
      // eshik romi
      add(box(d0 - 0.12, d0, y0, y0 + d.h + 0.12, t + 0.08), m.skirt)
      add(box(d1, d1 + 0.12, y0, y0 + d.h + 0.12, t + 0.08), m.skirt)
      add(box(d0, d1, y0 + d.h, y0 + d.h + 0.12, t + 0.08), m.skirt)
      cur = d1
    }
    seg(cur, hi)

    for (const hg of o.hang ?? []) {
      let s = Math.max(a0, hg.lo ?? a0) + 0.5, e = Math.min(a1, hg.hi ?? a1) - 0.5
      const cuts = doors.map(d => [d.c - d.w / 2 - 0.45, d.c + d.w / 2 + 0.45]).filter(([p, q]) => q > s && p < e)
      const parts: [number, number][] = []
      for (const [p, q] of cuts) { if (p > s) parts.push([s, p]); s = Math.max(s, q) }
      if (e > s) parts.push([s, e])
      for (const [p, q] of parts) {
        const L = q - p
        if (L < 1.5) continue
        const n = Math.max(1, Math.floor((L + 0.5) / 3.1)), sp = L / n
        for (let i = 0; i < n; i++) {
          const c = p + sp * (i + 0.5)
          const off = hg.side * (t / 2 + 0.005)
          const tall = h >= 3.5
          const pos = axis === 'x' ? new THREE.Vector3(c, y0 + (tall ? 1.75 : 1.5), at + off) : new THREE.Vector3(at + off, y0 + (tall ? 1.75 : 1.5), c)
          const rotY = axis === 'x' ? (hg.side > 0 ? 0 : Math.PI) : (hg.side > 0 ? Math.PI / 2 : -Math.PI / 2)
          spots.push({ pos, rotY, maxW: Math.min(2.2, sp - 0.55), maxH: tall ? 1.7 : 1.3, floor: f, order: f * 1e4 + hg.room * 1e3 + counter++ })
        }
      }
    }
  }

  // Panjara (balkon chetlari): shisha, tutqich va to'qnashuv qutisi
  const postGeo = track(new THREE.BoxGeometry(0.05, 1.0, 0.05))
  function rail(axis: 'x' | 'z', at: number, a0: number, a1: number, y: number) {
    const s0 = Math.min(a0, a1), s1 = Math.max(a0, a1)
    const bx = (yA: number, yB: number, tt: number) => axis === 'x' ? B(s0, s1, at - tt / 2, at + tt / 2, yA, yB) : B(at - tt / 2, at + tt / 2, s0, s1, yA, yB)
    add(bx(y + 0.06, y + 0.98, 0.02), m.glass)
    add(bx(y + 0.98, y + 1.05, 0.08), m.rail)
    add(bx(y, y + 0.06, 0.08), m.rail)
    solids.push(bx(y, y + 1.05, 0.12))
    const n = Math.max(1, Math.round((s1 - s0) / 1.6))
    for (let i = 0; i <= n; i++) {
      const p = new THREE.Mesh(postGeo, m.rail)
      const c = s0 + (s1 - s0) * i / n
      axis === 'x' ? p.position.set(c, y + 0.5, at) : p.position.set(at, y + 0.5, c)
      scene.add(p)
    }
  }

  // Zinapoya: f-qavatdan f+1 ga
  const STEPS = 24
  const stairLen = P.SZ0 - P.SZ1, run = stairLen / STEPS, rise = FH / STEPS
  const slope = Math.atan2(FH, stairLen), slen = Math.hypot(FH, stairLen)
  const sw = P.SX1 - P.SX0, sx = (P.SX0 + P.SX1) / 2, szc = (P.SZ0 + P.SZ1) / 2
  function stair(f: number) {
    const im = new THREE.InstancedMesh(unit, m.stair, STEPS)
    const mt = new THREE.Matrix4()
    for (let i = 0; i < STEPS; i++) {
      const top = f * FH + (i + 1) * rise
      const yb = f === 0 ? 0 : top - rise - 0.25
      mt.compose(new THREE.Vector3(sx, (top + yb) / 2, P.SZ0 - (i + 0.5) * run), new THREE.Quaternion(), new THREE.Vector3(sw, top - yb, run))
      im.setMatrixAt(i, mt)
    }
    scene.add(im)
    const tilt = (mesh: THREE.Mesh, x: number, y: number) => { mesh.position.set(x, f * FH + FH / 2 + y, szc); mesh.rotation.x = slope; scene.add(mesh) }
    if (f > 0) { const u = new THREE.Mesh(unit, m.stair); u.scale.set(sw, 0.2, slen); tilt(u, sx, -0.35) }
    for (const x of [P.SX0 + 0.04, P.SX1 - 0.04]) {
      const hr = new THREE.Mesh(unit, m.rail); hr.scale.set(0.07, 0.07, slen); tilt(hr, x, 1.02)
      const gl = new THREE.Mesh(unit, m.glass); gl.scale.set(0.02, 0.9, slen); tilt(gl, x, 0.55)
      for (let k = 0; k <= 6; k++) {
        const z = P.SZ0 - stairLen * k / 6
        const p = new THREE.Mesh(postGeo, m.rail); p.position.set(x, f * FH + FH * k / 6 + 0.5, z); scene.add(p)
      }
    }
    regions.push({ x0: P.SX0, x1: P.SX1, z0: P.SZ1, z1: P.SZ0, h: f * FH, ramp: { zA: P.SZ0, zB: P.SZ1, hA: f * FH + rise / 2, hB: (f + 1) * FH } })
  }

  const R = (x0: number, x1: number, z0: number, z1: number, h: number) => regions.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), h })
  const { AX, AZ0, AZ1, VX, VZ1, SX0, SX1, SZ0, LZ, WX, WZ0, WZ1, DZ, PX, PZ0, PZ1, GZ } = P
  const top = (F - 1) * FH

  // Pol (yer qavat)
  floorPlane(-AX, AX, AZ1, AZ0, 0)
  for (const s of [-1, 1]) floorPlane(Math.min(s * AX, s * WX), Math.max(s * AX, s * WX), WZ1, WZ0, 0)
  floorPlane(-AX, AX, GZ, AZ1, 0)

  for (let f = 0; f < F; f++) {
    const y = f * FH
    // --- devorlar ---
    wall('x', AZ0, -AX, AX, f, { ext: true, doors: f === 0 ? [{ c: 0, w: 2.6, h: 3.1, solid: true }] : [], hang: f === 0 ? [{ side: -1, room: 0 }] : [] })
    for (const s of [-1, 1] as const) {
      wall('z', s * AX, AZ1, AZ0, f, { doors: [{ c: DZ, w: 2.4, h: 3 }], hang: [{ side: (-s) as 1 | -1, room: 0 }, { side: s, lo: WZ1, hi: WZ0, room: s > 0 ? 1 : 2 }] })
      wall('z', s * WX, WZ1, WZ0, f, { ext: true, hang: [{ side: (-s) as 1 | -1, room: s > 0 ? 1 : 2 }] })
      wall('x', WZ0, s * AX, s * WX, f, { hang: [{ side: -1, room: s > 0 ? 1 : 2 }] })
      wall('x', WZ1, s * AX, s * WX, f, { hang: [{ side: 1, room: s > 0 ? 1 : 2 }] })
      wall('z', s * PX, PZ1, PZ0, f, { h: 2.8, t: 0.25, hang: [{ side: 1, room: s > 0 ? 1 : 2 }, { side: -1, room: s > 0 ? 1 : 2 }] })
      wall('z', s * AX, GZ, AZ1, f, { hang: [{ side: (-s) as 1 | -1, room: 3 }] })
    }
    wall('x', AZ1, -AX, AX, f, { doors: [{ c: 0, w: 3, h: 3.2 }], hang: [{ side: 1, room: 0 }, { side: -1, room: 3 }] })
    wall('x', GZ, -AX, AX, f, { ext: true, hang: f === F - 1 ? [] : [{ side: 1, room: 3 }] })

    // --- yuriladigan joylar ---
    if (f === 0) {
      R(-AX, AX, SZ0, AZ0, 0); R(-AX, SX0, VZ1, SZ0, 0); R(SX1, AX, VZ1, SZ0, 0); R(-AX, AX, AZ1, VZ1, 0)
    } else {
      R(-AX, -VX, AZ1, AZ0, y); R(VX, AX, AZ1, AZ0, y); R(-VX, VX, AZ1, VZ1, y)
      if (f < F - 1) R(SX0, SX1, SZ0, LZ, y)
    }
    for (const s of [-1, 1]) R(s * AX, s * WX, WZ1, WZ0, y)
    R(-AX, AX, GZ, AZ1, y)
    if (f < F - 1) stair(f)

    // --- pol/shift (f>0) va panjaralar ---
    if (f > 0) {
      slab(-AX, -VX, AZ1, AZ0, y); slab(VX, AX, AZ1, AZ0, y); slab(-VX, VX, AZ1, VZ1, y)
      for (const s of [-1, 1]) slab(s * AX, s * WX, WZ1, WZ0, y)
      slab(-AX, AX, GZ, AZ1, y)
      if (f < F - 1) {
        slab(SX0, SX1, SZ0, LZ, y)
        rail('x', LZ, SX0, SX1, y); rail('z', SX1, SZ0, LZ, y)
        rail('z', -VX, AZ0, LZ, y); rail('z', -VX, SZ0, VZ1, y)
      } else rail('z', -VX, AZ0, VZ1, y)
      rail('z', VX, AZ0, VZ1, y)
      rail('x', VZ1, SX1, VX, y)
    }
    // shift lampalari (ostki qavat uchun)
    const ceilY = (f + 1) * FH
    if (f < F - 1 || !openRoof) {
      for (const s of [-1, 1]) {
        lamps(Math.min(s * AX, s * WX), Math.max(s * AX, s * WX), WZ1, WZ0, ceilY)
        lamps(Math.min(s * AX, s * VX), Math.max(s * AX, s * VX), AZ1, AZ0, ceilY)
      }
      lamps(-AX, AX, GZ, AZ1, ceilY)
    }
  }

  // Tom
  const roof = F * FH
  if (!openRoof) {
    slab(-AX, -VX, AZ1, AZ0, roof, false); slab(VX, AX, AZ1, AZ0, roof, false); slab(-VX, VX, AZ1, VZ1, roof, false)
    for (const s of [-1, 1]) slab(s * AX, s * WX, WZ1, WZ0, roof, false)
    slab(-AX, AX, GZ, AZ1, roof, false)
    // atrium ustida shisha tom (yorug' panel)
    const sky = new THREE.Mesh(track(new THREE.PlaneGeometry(2 * VX, AZ0 - VZ1)), m.sky)
    sky.rotation.x = Math.PI / 2; sky.position.set(0, roof - 0.05, (AZ0 + VZ1) / 2); scene.add(sky)
    for (let k = 1; k < 5; k++) {
      const beam = add(B(-VX, VX, VZ1 + (AZ0 - VZ1) * k / 5 - 0.08, VZ1 + (AZ0 - VZ1) * k / 5 + 0.08, roof - 0.3, roof - 0.06), m.rail)
      beam.castShadow = false
    }
  }

  // Kirish eshigi (bezak)
  const door = new THREE.Group()
  for (const s of [-1, 1]) {
    const leaf = new THREE.Mesh(unit, m.door); leaf.scale.set(1.22, 3.0, 0.08); leaf.position.set(s * 0.63, 1.5, 0); door.add(leaf)
    const hd = new THREE.Mesh(unit, m.rail); hd.scale.set(0.05, 0.5, 0.06); hd.position.set(s * 0.12, 1.15, -0.06); door.add(hd)
  }
  door.position.set(0, 0, AZ0 - WT / 2 - 0.04); scene.add(door)

  const lights = (f: number) => {
    const y = f * FH
    return [new THREE.Vector3(0, y + 3.2, -11), new THREE.Vector3(PX, y + 3.4, DZ), new THREE.Vector3(-PX, y + 3.4, DZ), new THREE.Vector3(0, y + 3.4, (AZ1 + GZ) / 2)]
  }

  return {
    floors: F, top, solids, cam, regions, spots,
    main: new THREE.Vector3(0, top, GZ + WT / 2 + 0.005),
    banner: new THREE.Vector3(0.8, FH - 1.05, VZ1 + 0.06),
    lights,
  }
}

// --- Harakat va to'qnashuv ---

export function groundAt(regions: Region[], x: number, z: number, y: number, step = 0.6): number | null {
  let best: number | null = null
  for (const r of regions) {
    if (x < r.x0 - 1e-6 || x > r.x1 + 1e-6 || z < r.z0 - 1e-6 || z > r.z1 + 1e-6) continue
    let h = r.h
    if (r.ramp) {
      const k = Math.max(0, Math.min(1, (z - r.ramp.zA) / (r.ramp.zB - r.ramp.zA)))
      h = Math.min(r.ramp.hB, r.ramp.hA + (r.ramp.hB - r.ramp.hA) * k)
    }
    if (Math.abs(h - y) <= step && (best === null || h > best)) best = h
  }
  return best
}

export type Circle = { x: number; z: number; r: number; y0: number; y1: number }

// Doira (o'yinchi) ni qutilar va to'siqlardan itarib chiqarish
export function pushOut(p: { x: number; z: number }, y: number, R: number, boxes: Box[], circles: Circle[]) {
  for (let it = 0; it < 2; it++) {
    for (const b of boxes) {
      if (b.y1 <= y + 0.15 || b.y0 >= y + 1.7) continue
      if (p.x < b.x0 - R || p.x > b.x1 + R || p.z < b.z0 - R || p.z > b.z1 + R) continue
      const cx = Math.max(b.x0, Math.min(b.x1, p.x)), cz = Math.max(b.z0, Math.min(b.z1, p.z))
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz)
      if (d >= R) continue
      if (d > 1e-6) { p.x = cx + dx / d * R; p.z = cz + dz / d * R }
      else {
        // markaz quti ichida: eng yaqin chetga chiqarish
        const opts = [[p.x - b.x0 + R, -1, 0], [b.x1 - p.x + R, 1, 0], [p.z - b.z0 + R, 0, -1], [b.z1 - p.z + R, 0, 1]].sort((a, c) => a[0] - c[0])[0]
        p.x += opts[1] * opts[0]; p.z += opts[2] * opts[0]
      }
    }
    for (const c of circles) {
      if (c.y1 <= y + 0.15 || c.y0 >= y + 1.7) continue
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + R
      if (d < min && d > 1e-6) { p.x = c.x + dx / d * min; p.z = c.z + dz / d * min }
    }
  }
}

// Nuqta biror qutining ichidami (kamera uchun)
export function insideAny(x: number, y: number, z: number, boxes: Box[], pad: number) {
  for (const b of boxes) if (x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad && y > b.y0 - pad && y < b.y1 + pad) return true
  return false
}
