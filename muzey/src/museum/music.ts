// Romantik musiqa — tayyor yozuv: Klod Debyussi, "Clair de lune" (Suite bergamasque, 1905),
// pianinoda Laurens Goedhart ijrosi (2011). Yozuv public domain (Wikimedia Commons).
// Fayl: public/music/clair-de-lune.mp3.
// Mushak ovozi: haqiqiy salyut yozuvidan qirqilgan 8 ta portlash (public/music/fireworks.mp3, har biri
// 3 soniyalik joyda). Manba: Wikimedia Commons, "Fireworks in distance 1" (ezwa), public domain.
// "Ha" dan keyin: Iogann Pachelbel, "Kanon" (re major) — AQSh Harbiy havo kuchlari orkestri
// (Strolling Strings, 2004) ijrosi; AQSh hukumati asari sifatida public domain (Wikimedia Commons).
// Fayl: public/music/canon.mp3.
// Kayfiyatlar ovoz balandligini o'zgartiradi: walk — sokinroq, ring — balandroq; yes — kuy almashadi.

type Mood = 'walk' | 'ring' | 'yes'
const SONG = 'music/clair-de-lune.mp3'
const YES_SONG = 'music/canon.mp3'
const FIREWORKS = 'music/fireworks.mp3', FW_COUNT = 8, FW_SLOT = 3
const VOL: Record<Mood, number> = { walk: 0.55, ring: 0.8, yes: 0.85 }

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
  private master: GainNode
  private fx: GainNode
  private duck: GainNode
  private booms: AudioBuffer | null = null
  private lastBoom = 0
  private song: HTMLAudioElement
  private yesSong: HTMLAudioElement
  private songGain: GainNode | null = null
  private yesGain: GainNode | null = null
  private silent: HTMLAudioElement | null = null
  private mood: Mood = 'walk'
  private muted = false
  private started = false
  private yes = false
  private vol = 0
  private fadeTimer = 0

  constructor() {
    const AC = window.AudioContext || (window as any).webkitAudioContext
    this.ctx = new AC()
    const c = this.ctx
    // umumiy chiqish: kompressor — salyut va musiqa birga bo'lganda ovoz "yorilmasin"
    const comp = c.createDynamicsCompressor()
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25
    this.master = c.createGain(); this.master.gain.value = 1
    this.master.connect(comp).connect(c.destination)
    // musiqa salyut paytida biroz pasayadi (duck), keyin asta qaytadi
    this.duck = c.createGain(); this.duck.connect(this.master)
    // salyut: past chastotani kuchaytirish (gumburlash), baland chastota (chirsillash) va shahar aks-sadosi
    this.fx = c.createGain(); this.fx.gain.value = 1
    const low = c.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 140; low.gain.value = 7
    const high = c.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 3500; high.gain.value = 4
    this.fx.connect(low).connect(high).connect(this.master)
    const echo = c.createDelay(1), fb = c.createGain(), wet = c.createGain(), damp = c.createBiquadFilter()
    echo.delayTime.value = 0.32; fb.gain.value = 0.32; wet.gain.value = 0.35; damp.type = 'lowpass'; damp.frequency.value = 1800
    high.connect(echo); echo.connect(damp).connect(fb).connect(echo); damp.connect(wet).connect(this.master)
    fetch(new URL(FIREWORKS, document.baseURI).href).then(r => r.arrayBuffer())
      .then(b => new Promise<AudioBuffer>((ok, no) => this.ctx.decodeAudioData(b, ok, no)))
      .then(b => { this.booms = b }).catch(() => {})
    const mk = (src: string, loop: boolean, preload: '' | 'none' | 'metadata' | 'auto') => {
      const a = new Audio(new URL(src, document.baseURI).href)
      a.loop = loop; a.preload = preload; a.setAttribute('playsinline', ''); a.crossOrigin = 'anonymous'
      return a
    }
    this.song = mk(SONG, true, 'auto')
    this.yesSong = mk(YES_SONG, true, 'none')
    // ovoz balandligi Web Audio orqali boshqariladi — iPhone'da ham sekin pasayish/ko'tarilish ishlaydi
    try {
      this.songGain = c.createGain(); this.songGain.gain.value = 0
      c.createMediaElementSource(this.song).connect(this.songGain).connect(this.duck)
      this.yesGain = c.createGain(); this.yesGain.gain.value = 0
      c.createMediaElementSource(this.yesSong).connect(this.yesGain).connect(this.duck)
    } catch { this.songGain = this.yesGain = null; this.song.volume = 0; this.yesSong.volume = 0 }
  }

  private get cur() { return this.yes ? this.yesSong : this.song }
  get running() { return this.started && !this.cur.paused }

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
    if (!this.muted && this.cur.paused) this.cur.play().catch(() => {})
    this.fadeTo(this.muted ? 0 : VOL[this.mood], 2.5)
  }

  setMuted(m: boolean) {
    this.muted = m
    if (m) this.fadeTo(0, 0.3)
    else if (this.started) { if (this.cur.paused) this.cur.play().catch(() => {}); this.fadeTo(VOL[this.mood], 1) }
  }

  setMood(m: Mood) {
    this.mood = m
    if (this.started && !this.muted) this.fadeTo(VOL[m], 2)
  }

  // "Ha" dan keyin: sokin kuy so'nadi, bayramona "Kanon" boshidan yangraydi
  celebrate() {
    this.unlock()
    if (!this.yes) {
      const old = this.song, oldGain = this.songGain, t = this.ctx.currentTime
      this.yes = true; this.vol = 0
      if (oldGain) { oldGain.gain.cancelScheduledValues(t); oldGain.gain.setValueAtTime(oldGain.gain.value, t); oldGain.gain.linearRampToValueAtTime(0, t + 1.5) }
      setTimeout(() => old.pause(), 1600)
      this.yesSong.preload = 'auto'; this.yesSong.currentTime = 0
      if (this.started && !this.muted) this.yesSong.play().catch(() => {})
    }
    this.setMood('yes')
  }

  // ovozni sekin o'zgartirish
  private fadeTo(target: number, sec: number) {
    clearInterval(this.fadeTimer)
    const el = this.cur, gain = this.yes ? this.yesGain : this.songGain
    if (gain) {
      const t = this.ctx.currentTime
      gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(target, t + sec)
      this.vol = target
      if (target === 0) this.fadeTimer = window.setTimeout(() => { if (this.muted) el.pause() }, sec * 1000 + 50)
      return
    }
    const from = this.vol, t0 = performance.now()
    this.fadeTimer = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / (sec * 1000))
      this.vol = from + (target - from) * k
      try { el.volume = Math.max(0, Math.min(1, this.vol)) } catch { /* */ }
      if (k >= 1) { clearInterval(this.fadeTimer); if (target === 0) el.pause() }
    }, 50)
  }

  // mushak ovozi: yozuvdagi portlashlardan tasodifiy bittasi, biroz boshqacha balandlik va kuch bilan
  pop() {
    if (this.muted || !this.booms) return
    const c = this.ctx, t = c.currentTime
    if (t - this.lastBoom < 0.12) return // bir vaqtda juda ko'p bo'lmasin
    this.lastBoom = t
    const k = Math.floor(Math.random() * FW_COUNT)
    const src = c.createBufferSource(); src.buffer = this.booms
    src.playbackRate.value = 0.88 + Math.random() * 0.24
    const g = c.createGain(); g.gain.value = 0.7 + Math.random() * 0.3
    const pan = c.createStereoPanner ? c.createStereoPanner() : null
    if (pan) { pan.pan.value = (Math.random() - 0.5) * 1.2; src.connect(g).connect(pan).connect(this.fx) } else src.connect(g).connect(this.fx)
    const at = t + Math.random() * 0.08
    src.start(at, k * FW_SLOT, FW_SLOT - 0.1)
    const d = this.duck.gain
    d.cancelScheduledValues(at); d.setValueAtTime(d.value, at); d.linearRampToValueAtTime(0.7, at + 0.05); d.linearRampToValueAtTime(1, at + 1.6)
  }

  dispose() {
    clearInterval(this.fadeTimer)
    for (const a of [this.song, this.yesSong]) { a.pause(); a.removeAttribute('src'); a.load() }
    if (this.silent) { this.silent.pause(); this.silent.removeAttribute('src'); this.silent = null }
    this.ctx.close().catch(() => {})
  }
}
