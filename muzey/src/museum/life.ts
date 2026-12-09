import * as THREE from 'three'

// Sahnani jonlantiruvchi narsalar: personaj ostidagi yumshoq soya va havodagi chang zarralari.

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
