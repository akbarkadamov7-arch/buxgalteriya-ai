import * as THREE from 'three'
import { makeAvatar, type Avatar } from './avatars'
import { groundAt, pushOut, type Box, type Circle, type Region } from './building'
import type { Mascot } from '../media'

// Sahnani jonlantiruvchi narsalar: personaj ostidagi yumshoq soya, havodagi chang
// zarralari va rasmlarni tomosha qilib yuradigan mehmonlar (NPC).

let blobTex: THREE.CanvasTexture | null = null
let blobGeo: THREE.CircleGeometry | null = null
let blobMat: THREE.MeshBasicMaterial | null = null
export function blobShadow(r = 0.38) {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128
    const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
    blobTex = new THREE.CanvasTexture(c)
    blobGeo = new THREE.CircleGeometry(1, 24); blobGeo.rotateX(-Math.PI / 2)
    blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  }
  const m = new THREE.Mesh(blobGeo!, blobMat!)
  m.scale.setScalar(r); m.position.y = 0.012; m.renderOrder = 1
  return m
}

// Havoda sekin suzib yuradigan chang zarralari (nur tushgan joylarda yaltiraydi)
export function dust(scene: THREE.Scene, box: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }, n: number, color: number, dot: THREE.Texture) {
  const p = new Float32Array(n * 3), ph = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    p.set([box.x0 + Math.random() * (box.x1 - box.x0), box.y0 + Math.random() * (box.y1 - box.y0), box.z0 + Math.random() * (box.z1 - box.z0)], i * 3)
    ph[i] = Math.random() * 100
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3))
  const m = new THREE.PointsMaterial({ color, size: 0.022, map: dot, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })
  const pts = new THREE.Points(g, m); scene.add(pts)
  return {
    update(t: number, dt: number) {
      for (let i = 0; i < n; i++) {
        const k = i * 3
        p[k] += Math.sin(t * 0.13 + ph[i]) * 0.04 * dt
        p[k + 1] += (Math.sin(t * 0.09 + ph[i] * 1.7) * 0.03 - 0.008) * dt
        p[k + 2] += Math.cos(t * 0.11 + ph[i]) * 0.04 * dt
        if (p[k + 1] < box.y0) p[k + 1] = box.y1
      }
      g.attributes.position.needsUpdate = true
    },
    dispose() { scene.remove(pts); g.dispose(); m.dispose() },
  }
}

// Rasmlar oldida to'xtab tomosha qiladigan mehmonlar
export type View = { pos: THREE.Vector3; rotY: number }
type W = { regions: Region[]; solids: Box[]; obstacles: Circle[] }
const NAMES_COLORS = ['#3d7be0', '#2f9e6e', '#e08a1e', '#8a4fd6', '#d6457f', '#5a6b7c', '#b0563a']

export function visitors(scene: THREE.Scene, world: W, views: View[], count: number, start: THREE.Vector3) {
  type V = { av: Avatar; x: number; y: number; z: number; yaw: number; tx: number; tz: number; face: number; wait: number; stuck: number; walking: boolean }
  const list: V[] = []
  const spots = views.map(v => {
    const n = new THREE.Vector3(Math.sin(v.rotY), 0, Math.cos(v.rotY))
    return { x: v.pos.x + n.x * 1.7, z: v.pos.z + n.z * 1.7, y: Math.floor(v.pos.y / 4.4) * 4.4, face: Math.atan2(n.x, n.z) }
  }).filter(s => groundAt(world.regions, s.x, s.z, s.y) !== null)
  if (!spots.length) return { update() {}, dispose() {} }
  const taken = new Set<number>()
  const pick = (v: V) => {
    // shu qavatdagi, yaqinroq va bo'sh rasm
    let best = -1, bd = Infinity
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i]
      if (taken.has(i) || Math.abs(s.y - v.y) > 0.5) continue
      const d = Math.hypot(s.x - v.x, s.z - v.z) + Math.random() * 8
      if (d < bd && d > 1) { bd = d; best = i }
    }
    if (best < 0) return
    taken.add(best)
    const s = spots[best]
    v.tx = s.x + (Math.random() - 0.5) * 0.6; v.tz = s.z + (Math.random() - 0.5) * 0.3; v.face = s.face
    v.walking = true; v.stuck = 0
    ;(v as any).slot = best
  }
  // boshida kiraverishga yaqin rasmlar oldida turishadi — kirgan zahoti ko'rinadi
  const near = spots.map((s, i) => ({ i, d: Math.hypot(s.x - start.x, s.z - start.z) + Math.abs(s.y - start.y) * 10 + Math.random() * 3 })).sort((a, b) => a.d - b.d)
  for (let i = 0; i < Math.min(count, spots.length); i++) {
    const si = near[i].i, s = spots[si]
    taken.add(si)
    const kind: Mascot = Math.random() < 0.55 ? 'person' : 'penguin'
    const av = makeAvatar(kind, NAMES_COLORS[i % NAMES_COLORS.length])
    av.group.add(blobShadow(kind === 'person' ? 0.34 : 0.4))
    scene.add(av.group)
    const v: V = { av, x: s.x + (Math.random() - 0.5) * 0.5, y: s.y, z: s.z, yaw: s.face, tx: s.x, tz: s.z, face: s.face, wait: 2 + Math.random() * 8, stuck: 0, walking: false }
    ;(v as any).slot = si
    list.push(v)
  }
  return {
    update(t: number, dt: number, player: THREE.Vector3) {
      for (const v of list) {
        let speed = 0
        if (v.walking) {
          const dx = v.tx - v.x, dz = v.tz - v.z, d = Math.hypot(dx, dz)
          if (d < 0.15) { v.walking = false; v.wait = 4 + Math.random() * 7 }
          else {
            const sp = 1.1, step = Math.min(d, sp * dt)
            const want = Math.atan2(-dx, -dz)
            let dy = want - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); v.yaw += dy * Math.min(1, dt * 6)
            const p = { x: v.x + dx / d * step, z: v.z + dz / d * step }
            pushOut(p, v.y, 0.3, world.solids, [...world.obstacles, { x: player.x, z: player.z, r: 0.35, y0: player.y, y1: player.y + 1.7 }])
            const g = groundAt(world.regions, p.x, p.z, v.y)
            const moved = g === null ? 0 : Math.hypot(p.x - v.x, p.z - v.z)
            if (g !== null) { v.x = p.x; v.z = p.z }
            speed = moved / Math.max(dt, 1e-3)
            v.stuck = moved < step * 0.3 ? v.stuck + dt : 0
            if (v.stuck > 1.2) { taken.delete((v as any).slot); pick(v) }
          }
        } else {
          let dy = v.face - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); v.yaw += dy * Math.min(1, dt * 3)
          v.wait -= dt
          if (v.wait <= 0) { taken.delete((v as any).slot); pick(v) }
        }
        v.av.group.position.set(v.x, v.y, v.z); v.av.group.rotation.y = v.yaw + Math.PI
        v.av.animate(t, speed > 0.2 ? speed * 2.5 : 0)
      }
      if ((window as any).__museumDebug) (window as any).__npcs = list.map(v => [+v.x.toFixed(1), v.y, +v.z.toFixed(1), v.walking])
    },
    dispose() { for (const v of list) { scene.remove(v.av.group); v.av.dispose() } },
  }
}
