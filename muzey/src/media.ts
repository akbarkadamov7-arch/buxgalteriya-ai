import { LIMITS } from './brand'

export type Media = { id: string; kind: 'image' | 'video'; url: string; w: number; h: number; name: string }
export type Theme = 'light' | 'dark' | 'rose'
export type MuseumState = { title: string; theme: Theme; items: Media[]; mainId: string | null }

const MAX_SIDE = 2048

async function prepImage(file: File): Promise<Media | null> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
    const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k)
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    c.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
    bmp.close()
    const blob: Blob = await new Promise((r, j) => c.toBlob(b => (b ? r(b) : j()), 'image/jpeg', 0.88))
    return { id: crypto.randomUUID(), kind: 'image', url: URL.createObjectURL(blob), w, h, name: file.name }
  } catch {
    return null
  }
}

function prepVideo(file: File): Promise<Media | null> {
  return new Promise(res => {
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    v.preload = 'metadata'; v.muted = true; v.src = url
    v.onloadedmetadata = () => res({ id: crypto.randomUUID(), kind: 'video', url, w: v.videoWidth || 16, h: v.videoHeight || 9, name: file.name })
    v.onerror = () => { URL.revokeObjectURL(url); res(null) }
  })
}

export type PrepResult = { items: Media[]; notices: ('max' | 'unsupported' | 'video_big')[] }

export async function prepareFiles(files: File[], existing: Media[]): Promise<PrepResult> {
  const notices = new Set<PrepResult['notices'][number]>()
  const items: Media[] = []
  let imgs = existing.filter(m => m.kind === 'image').length
  let vids = existing.filter(m => m.kind === 'video').length
  for (const f of files) {
    const isVid = f.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(f.name)
    const isImg = f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name)
    if (isVid) {
      if (vids >= LIMITS.maxVideos) { notices.add('max'); continue }
      if (f.size > LIMITS.maxVideoMb * 1024 * 1024) { notices.add('video_big'); continue }
      const m = await prepVideo(f)
      if (m) { items.push(m); vids++ } else notices.add('unsupported')
    } else if (isImg) {
      if (imgs >= LIMITS.maxImages) { notices.add('max'); continue }
      const m = await prepImage(f)
      if (m) { items.push(m); imgs++ } else notices.add('unsupported')
    } else notices.add('unsupported')
  }
  return { items, notices: [...notices] }
}

export function revokeAll(items: Media[]) {
  items.forEach(m => URL.revokeObjectURL(m.url))
}
