// Romantik musiqa — tayyor yozuv: Klod Debyussi, "Clair de lune" (Suite bergamasque, 1905),
// pianinoda Laurens Goedhart ijrosi (2011). Yozuv public domain (Wikimedia Commons).
// Fayl: public/music/clair-de-lune.mp3. Mushak ovozi (pop) Web Audio bilan yasaladi.
// Kayfiyatlar faqat ovoz balandligini o'zgartiradi: walk — sokinroq, ring/yes — balandroq.

type Mood = 'walk' | 'ring' | 'yes'
const SONG = 'music/clair-de-lune.mp3'
const VOL: Record<Mood, number> = { walk: 0.55, ring: 0.8, yes: 0.95 }

// 0.1 s jimjitlik (8 kHz, 8-bit mono WAV)
const SILENT_WAV = (() => {
  const n = 800, buf = new Uint8Array(44 + n), v = new DataView(buf.buffer)
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) buf[o + i] = t.charCodeAt(i) }
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); str(36, 'data'); v.setUint32(40, n, true)
  buf.fill(128, 44)
  let bin = ''; buf.forEach(c => (bin += String.fromCharCode(c)))
  return 'data:audio/wav;base64,' + btoa(bin)
})()

export class RomanticMusic {
  private ctx: AudioContext
  private fx: GainNode
  private noise: AudioBuffer
  private song: HTMLAudioElement
  private silent: HTMLAudioElement | null = null
  private mood: Mood = 'walk'
  private muted = false
  private started = false
  private vol = 0
  private fadeTimer = 0

  constructor() {
    const AC = window.AudioContext || (window as any).webkitAudioContext
    this.ctx = new AC()
    this.fx = this.ctx.createGain(); this.fx.gain.value = 0.6; this.fx.connect(this.ctx.destination)
    const n = this.ctx.sampleRate
    this.noise = this.ctx.createBuffer(1, n, n)
    const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    const a = new Audio(new URL(SONG, document.baseURI).href)
    a.loop = true; a.preload = 'auto'; a.setAttribute('playsinline', ''); a.volume = 0
    this.song = a
  }

  get running() { return this.started && !this.song.paused }

  // Brauzer ovozni faqat foydalanuvchi bosgandan keyin ruxsat beradi; har bosishda chaqirish xavfsiz.
  unlock() {
    // iPhone: "ovozsiz" rejimda ham eshitilsin (media kabi ijro)
    try { const s = (navigator as any).audioSession; if (s && s.type !== 'playback') s.type = 'playback' } catch { /* */ }
    if (!this.silent) {
      const a = new Audio(SILENT_WAV); a.loop = true; a.setAttribute('playsinline', ''); a.volume = 0.01
      this.silent = a
    }
    this.silent.play().catch(() => {})
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }

  start() {
    this.unlock()
    this.started = true
    if (!this.muted && this.song.paused) this.song.play().catch(() => {})
    this.fadeTo(this.muted ? 0 : VOL[this.mood], 2.5)
  }

  setMuted(m: boolean) {
    this.muted = m
    if (m) this.fadeTo(0, 0.3)
    else if (this.started) { if (this.song.paused) this.song.play().catch(() => {}); this.fadeTo(VOL[this.mood], 1) }
  }

  setMood(m: Mood) {
    this.mood = m
    if (this.started && !this.muted) this.fadeTo(VOL[m], 2)
  }

  celebrate() { this.setMood('yes') }

  // ovozni sekin o'zgartirish (iPhone'da volume o'zgarmaydi — u yerda faqat o'chirish/yoqish ishlaydi)
  private fadeTo(target: number, sec: number) {
    clearInterval(this.fadeTimer)
    const from = this.vol, t0 = performance.now()
    this.fadeTimer = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / (sec * 1000))
      this.vol = from + (target - from) * k
      try { this.song.volume = Math.max(0, Math.min(1, this.vol)) } catch { /* */ }
      if (k >= 1) {
        clearInterval(this.fadeTimer)
        if (target === 0) this.song.pause()
      }
    }, 50)
  }

  // mushak ovozi: past "gumburlash" va uchqun shitirlashi
  pop() {
    if (this.muted) return
    const c = this.ctx, t = c.currentTime
    const src = c.createBufferSource(); src.buffer = this.noise
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700 + Math.random() * 1200
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7)
    src.connect(f).connect(g).connect(this.fx); src.start(t, Math.random() * 0.3, 0.75)
  }

  dispose() {
    clearInterval(this.fadeTimer)
    this.song.pause(); this.song.removeAttribute('src'); this.song.load()
    if (this.silent) { this.silent.pause(); this.silent.removeAttribute('src'); this.silent = null }
    this.ctx.close().catch(() => {})
  }
}
