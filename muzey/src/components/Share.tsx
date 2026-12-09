import QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'
import { SHARE_BASE } from '../brand'
import { saveFile } from '../platform'
import { useI18n } from '../i18n'
import { Modal } from './ui'

// Yurak shaklidagi QR: QR kodi pushti yurak ichida, o'rtada kichik yurakcha.
async function drawHeartQr(canvas: HTMLCanvasElement, url: string) {
  const S = 720
  canvas.width = S; canvas.height = S
  const g = canvas.getContext('2d')!
  g.clearRect(0, 0, S, S)
  const heart = new Path2D()
  heart.moveTo(S / 2, S * 0.93)
  heart.bezierCurveTo(S * 0.05, S * 0.62, S * 0.0, S * 0.22, S * 0.27, S * 0.12)
  heart.bezierCurveTo(S * 0.4, S * 0.07, S * 0.48, S * 0.14, S / 2, S * 0.21)
  heart.bezierCurveTo(S * 0.52, S * 0.14, S * 0.6, S * 0.07, S * 0.73, S * 0.12)
  heart.bezierCurveTo(S * 1.0, S * 0.22, S * 0.95, S * 0.62, S / 2, S * 0.93)
  const grad = g.createLinearGradient(0, 0, 0, S)
  grad.addColorStop(0, '#f26a7e'); grad.addColorStop(1, '#c23249')
  g.fillStyle = grad; g.fill(heart)

  const qr = QRCode.create(url, { errorCorrectionLevel: 'H' })
  const n = qr.modules.size
  const box = S * 0.42, x0 = (S - box) / 2, y0 = S * 0.27
  const cell = box / n
  g.fillStyle = '#fff'
  g.beginPath(); g.roundRect(x0 - cell * 2, y0 - cell * 2, box + cell * 4, box + cell * 4, cell * 2.5); g.fill()
  g.fillStyle = '#1f1b16'
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (qr.modules.get(r, c)) g.fillRect(x0 + c * cell, y0 + r * cell, cell + 0.5, cell + 0.5)
  }
  // o'rtadagi yurakcha (H darajadagi xatolarni tuzatish bunga bardosh beradi)
  const m = box * 0.18
  g.fillStyle = '#fff'; g.fillRect(S / 2 - m / 2, y0 + box / 2 - m / 2, m, m)
  g.fillStyle = '#e0485e'; g.font = `${m * 0.85}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText('♥', S / 2, y0 + box / 2 + m * 0.05)
}

export function Share({ title, hash, onClose }: { title: string; hash: string | null; onClose: () => void }) {
  const { t } = useI18n()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [copied, setCopied] = useState(false)
  const url = hash ? `${SHARE_BASE}#${hash}` : SHARE_BASE
  const [saved, setSaved] = useState(false)

  useEffect(() => { drawHeartQr(canvas.current!, url) }, [url])

  const copy = async () => {
    await navigator.clipboard?.writeText(url).catch(() => {})
    setCopied(true); setTimeout(() => setCopied(false), 1800)
  }
  const download = () => {
    canvas.current!.toBlob(async b => {
      if (!b) return
      const safe = (title || 'muzey').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) || 'muzey'
      if (await saveFile(`${safe}-qr.png`, b)) { setSaved(true); setTimeout(() => setSaved(false), 2000); return }
      const a = document.createElement('a') // oddiy brauzerda
      a.href = URL.createObjectURL(b); a.download = `${safe}-qr.png`; a.click()
    }, 'image/png')
  }
  const share = () => navigator.share?.({ title, text: t('share.msg'), url }).catch(() => {})

  return (
    <Modal onClose={onClose}>
      <h3 className="font-serif text-2xl font-semibold">{t('share.title')}</h3>
      <p className="mt-1 text-muted">{t('share.text')}</p>
      <canvas ref={canvas} className="mx-auto my-4 w-56" />
      <div className="flex items-center gap-2 rounded-2xl border border-line bg-white p-1.5 pl-4">
        <span className="flex-1 truncate text-sm">{url}</span>
        <button className="btn-rose !px-4 !py-2 text-sm" onClick={copy}>{copied ? t('share.copied') : t('share.copy')}</button>
      </div>
      <div className="mt-3 flex gap-2">
        <button className="btn-ghost flex-1 text-sm" onClick={download}>⬇ {saved ? t('share.saved') : t('share.qr_download')}</button>
        {'share' in navigator && <button className="btn-ghost flex-1 text-sm" onClick={share}>↗ {t('museum.share')}</button>}
      </div>
      <p className="mt-4 text-center text-sm text-muted">{t('share.qr_hint')}</p>
      <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-xs text-muted">{hash ? t('share.copy_hint') : t('share.demo')}</p>
      <button className="mt-4 w-full text-sm font-semibold text-muted" onClick={onClose}>{t('close')}</button>
    </Modal>
  )
}
