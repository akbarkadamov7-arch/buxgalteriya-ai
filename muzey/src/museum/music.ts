// Romantik musiqa — brauzerning o'zida sintez qilinadi (Web Audio), tashqi fayl yo'q.
// Kuy shu loyiha uchun yozilgan original kuy: Istanbul kayfiyatida, hijoz (Hicaz) ladida,
// sekin 4/4. Cholg'ular: ud/qonunga o'xshash chertma torlar (Karplus–Strong), ney nayi,
// yumshoq torli fon va past ovozli darbuka.
// Kayfiyatlar: walk (yurganda), ring (uzuk yonida — ney kuyi kiradi), yes (tantanali).

type Mood = 'walk' | 'ring' | 'yes'

const NOTE: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }
const hz = (n: string) => {
  const m = /^([A-G][b#]?)(\d)$/.exec(n)!
  return 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12)
}

// akkordlar: [bas, ...yuqori tovushlar]
const CHORDS: Record<string, string[]> = {
  A: ['A1', 'E2', 'A2', 'C#3', 'E3', 'A3'], Gm: ['G1', 'D2', 'G2', 'Bb2', 'D3', 'G3'], Dm: ['D2', 'A2', 'D3', 'F3', 'A3', 'D4'],
  Bb: ['Bb1', 'F2', 'Bb2', 'D3', 'F3', 'Bb3'], F: ['F1', 'C2', 'F2', 'A2', 'C3', 'F3'],
}
const BARS = ['A', 'A', 'Gm', 'A', 'Dm', 'Bb', 'A', 'A', 'Dm', 'Gm', 'F', 'A', 'Bb', 'Gm', 'A', 'A']
// ney kuyi: [nota, choraklar] — har takt 4 chorak
const MELODY: [string | null, number][][] = [
  [['A4', 2], ['Bb4', 1], ['C#5', 1]], [['D5', 3], ['C#5', 1]], [['Bb4', 2], ['D5', 1], ['Bb4', 1]], [['A4', 4]],
  [['F5', 2], ['E5', 1], ['D5', 1]], [['D5', 2], ['F5', 1], ['E5', 1]], [['E5', 3], ['D5', 0.5], ['C#5', 0.5]], [['A4', 4]],
  [['D5', 1], ['E5', 1], ['F5', 2]], [['G5', 2], ['F5', 1], ['E5', 1]], [['F5', 2], ['A5', 2]], [['E5', 4]],
  [['F5', 1], ['E5', 1], ['D5', 2]], [['Bb4', 2], ['D5', 1], ['C#5', 1]], [['C#5', 2], ['Bb4', 1], ['C#5', 1]], [['A4', 3], [null, 1]],
]
// ud arpedjiosi: akkord indekslari (0 — bas), 8 ta sakkizlik
const ARP = [0, 3, 4, 5, 2, 4, 3, 4]
// darbuka: D — "dum" (past), T — "tek" (baland), t — yengil
const DARB = ['D', '', 't', 'T', 'D', '', 'T', 't']
// hijoz gammasi (bayram glissandosi uchun)
const HICAZ = ['A4', 'Bb4', 'C#5', 'D5', 'E5', 'F5', 'G5', 'A5', 'Bb5', 'C#6', 'D6', 'E6']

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
  private bus: GainNode
  private melGain: GainNode
  private sparkGain: GainNode
  private padGain: GainNode
  private percGain: GainNode
  private timer = 0
  private step = 0 // sakkizlik nota hisobi
  private next = 0
  private mood: Mood = 'walk'
  private muted = false
  private readonly beat = 60 / 70
  private strings = new Map<number, AudioBuffer>()
  private noise: AudioBuffer

  constructor() {
    const AC = window.AudioContext || (window as any).webkitAudioContext
    this.ctx = new AC()
    const c = this.ctx
    this.master = c.createGain(); this.master.gain.value = 0
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3
    this.master.connect(comp).connect(c.destination)
    // zal aksi (reverb)
    const rev = c.createConvolver(); rev.buffer = this.impulse(3.2)
    const wet = c.createGain(); wet.gain.value = 0.42
    this.bus = c.createGain()
    this.bus.connect(this.master); this.bus.connect(rev); rev.connect(wet).connect(this.master)
    this.melGain = c.createGain(); this.melGain.gain.value = 0; this.melGain.connect(this.bus)
    this.sparkGain = c.createGain(); this.sparkGain.gain.value = 0; this.sparkGain.connect(this.bus)
    this.padGain = c.createGain(); this.padGain.gain.value = 0.55; this.padGain.connect(this.bus)
    this.percGain = c.createGain(); this.percGain.gain.value = 0.55; this.percGain.connect(this.bus)
    const n = c.sampleRate
    this.noise = c.createBuffer(1, n, n)
    const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  }

  private impulse(sec: number) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch)
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3)
    }
    return b
  }

  // Brauzer ovozni faqat foydalanuvchi bosgandan keyin ruxsat beradi; har bosishda chaqirish xavfsiz.
  private silent: HTMLAudioElement | null = null
  get running() { return this.ctx.state === 'running' }
  unlock() {
    // iPhone: "ovozsiz" rejimda ham eshitilsin (media kabi ijro)
    try { const s = (navigator as any).audioSession; if (s && s.type !== 'playback') s.type = 'playback' } catch { /* */ }
    if (!this.silent) {
      const a = new Audio(SILENT_WAV); a.loop = true; a.setAttribute('playsinline', ''); a.volume = 0.01
      this.silent = a
    }
    this.silent.play().catch(() => {})
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
    const b = this.ctx.createBuffer(1, 1, 22050), src = this.ctx.createBufferSource()
    src.buffer = b; src.connect(this.ctx.destination); src.start(0)
  }

  start() {
    this.unlock()
    if (this.timer) return
    this.next = this.ctx.currentTime + 0.15
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.6, this.ctx.currentTime, 1.2)
    this.timer = window.setInterval(() => this.schedule(), 60)
  }

  setMuted(m: boolean) {
    this.muted = m
    this.master.gain.setTargetAtTime(m ? 0 : 0.6, this.ctx.currentTime, m ? 0.15 : 0.8)
    if (!m) this.ctx.resume().catch(() => {})
  }

  setMood(m: Mood) {
    if (m === this.mood) return
    this.mood = m
    const t = this.ctx.currentTime
    this.melGain.gain.setTargetAtTime(m === 'walk' ? 0 : 0.6, t, 1.0)
    this.sparkGain.gain.setTargetAtTime(m === 'yes' ? 0.5 : 0, t, 1.2)
    this.percGain.gain.setTargetAtTime(m === 'ring' ? 0.25 : m === 'yes' ? 0.8 : 0.55, t, 1.0)
    this.padGain.gain.setTargetAtTime(m === 'walk' ? 0.55 : 0.7, t, 1.0)
  }

  // "Ha" — qonun glissandosi (hijoz gammasi bo'ylab yuqoriga) va yakuniy akkord
  celebrate() {
    this.setMood('yes')
    const t = this.ctx.currentTime + 0.05
    HICAZ.forEach((n, i) => this.pluck(hz(n), t + i * 0.055, 0.32, this.bus))
    ;['A4', 'C#5', 'E5', 'A5'].forEach((n, i) => this.pluck(hz(n), t + 0.8 + i * 0.02, 0.4, this.bus))
    this.ney(hz('A5'), t + 0.9, this.beat * 3, 0.35, this.bus)
  }

  // mushak ovozi: past "gumburlash" va uchqun shitirlashi
  pop() {
    if (this.muted) return
    const c = this.ctx, t = c.currentTime
    const src = c.createBufferSource(); src.buffer = this.noise
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700 + Math.random() * 1200
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7)
    src.connect(f).connect(g).connect(this.bus); src.start(t, Math.random() * 0.3, 0.75)
    for (let k = 0; k < 8; k++) this.tek(t + 0.15 + Math.random() * 0.6, 0.04)
  }

  private schedule() {
    const c = this.ctx, eighth = this.beat / 2
    while (this.next < c.currentTime + 0.4) {
      const s = this.step, bar = Math.floor(s / 8) % BARS.length, inBar = s % 8
      const ch = CHORDS[BARS[bar]]
      const t = this.next
      // torli fon — har 2 taktda
      if (inBar === 0 && bar % 2 === 0) this.pad(ch.slice(2, 5).map(hz), t, this.beat * 8)
      // ud arpedjiosi
      const k = ARP[inBar]
      this.pluck(hz(ch[k]) * (k === 0 ? 1 : 2), t + (Math.random() - 0.5) * 0.012, k === 0 ? 0.42 : 0.24, this.padGain)
      // darbuka
      const dr = DARB[inBar]
      if (dr === 'D') this.dum(t, 0.5)
      else if (dr === 'T') this.tek(t, 0.18)
      else if (dr === 't') this.tek(t, 0.07)
      // bayramda qonun bezaklari
      if (inBar % 2 === 1) this.pluck(hz(ch[3 + (inBar % 3)]) * 4, t, 0.16, this.sparkGain)
      // ney kuyi (chorak boshlarida)
      if (inBar % 2 === 0) {
        let q = inBar / 2
        for (const [n, len] of MELODY[bar]) {
          if (Math.abs(q) < 1e-6 && n) this.ney(hz(n), t, this.beat * len, 0.3, this.melGain)
          if (Math.abs(q - 0.5) < 1e-6 && n) this.ney(hz(n), t + eighth, this.beat * len, 0.3, this.melGain)
          q -= len
          if (q < -1e-6) break
        }
      }
      this.next += eighth
      this.step++
    }
  }

  // Karplus–Strong: chertma tor (ud/qonun) — bufer bir marta hisoblanib, keshda saqlanadi
  private stringBuf(f: number) {
    const key = Math.round(f * 10)
    let b = this.strings.get(key)
    if (b) return b
    const c = this.ctx, sr = c.sampleRate, N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * 2.4)
    b = c.createBuffer(1, len, sr)
    const d = b.getChannelData(0)
    let prev = 0
    for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; d[i] = (r + prev) * 0.5; prev = r } // yumshoq zarb
    const decay = f > 600 ? 0.9935 : 0.997
    for (let i = N; i < len; i++) d[i] = (d[i - N] + d[i - N + 1 < i ? i - N + 1 : i - N]) * 0.5 * decay
    this.strings.set(key, b)
    return b
  }
  private pluck(f: number, t: number, vol: number, out: AudioNode) {
    const c = this.ctx, src = c.createBufferSource()
    src.buffer = this.stringBuf(f)
    src.playbackRate.value = (f * Math.max(2, Math.round(c.sampleRate / f))) / c.sampleRate
    const body = c.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 280; body.Q.value = 1.2; body.gain.value = 5
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, f * 9)
    const g = c.createGain(); g.gain.value = vol
    src.connect(body).connect(lp).connect(g).connect(out)
    src.start(t); src.stop(t + 2.4)
  }

  // Ney: nafasli nay — sinus + yumshoq garmonika, nafas shovqini, kechikib kiruvchi vibrato
  private ney(f: number, t: number, dur: number, vol: number, out: AudioNode) {
    const c = this.ctx
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain()
    o.type = 'sine'; o2.type = 'triangle'
    o.frequency.setValueAtTime(f * 0.985, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09)
    o2.frequency.setValueAtTime(f * 2 * 0.985, t); o2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.09)
    g2.gain.value = 0.12
    const vib = c.createOscillator(), vg = c.createGain()
    vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.6, dur * 0.6))
    vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency)
    // nafas
    const br = c.createBufferSource(); br.buffer = this.noise
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 1.5; bp.Q.value = 2.5
    const bg = c.createGain(); bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.05); bg.gain.exponentialRampToValueAtTime(vol * 0.08, t + 0.25)
    bg.gain.setTargetAtTime(0.0001, t + dur * 0.95, 0.08)
    const end = t + dur * 0.98
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.14)
    g.gain.setValueAtTime(vol, Math.max(t + 0.15, end - 0.12)); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.15)
    o.connect(g); o2.connect(g2).connect(g); br.connect(bp).connect(bg).connect(out); g.connect(out)
    o.start(t); o2.start(t); vib.start(t); br.start(t, Math.random() * 0.5, dur + 0.3)
    o.stop(end + 0.2); o2.stop(end + 0.2); vib.stop(end + 0.2)
  }

  // darbuka "dum": past, ohangdor zarb
  private dum(t: number, vol: number) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain()
    o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.12)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
    o.connect(g).connect(this.percGain); o.start(t); o.stop(t + 0.5)
  }
  // darbuka "tek": chekkadagi quruq, baland zarb
  private tek(t: number, vol: number) {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noise
    const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 3200; hp.Q.value = 1.4
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07)
    src.connect(hp).connect(g).connect(this.percGain); src.start(t, Math.random() * 0.8, 0.09)
  }

  // torli fon (sekin kiruvchi akkord)
  private pad(fs: number[], t: number, dur: number) {
    const c = this.ctx
    const g = c.createGain(), lp = c.createBiquadFilter()
    lp.type = 'lowpass'; lp.frequency.value = 950
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur)
    for (const f of fs) for (const dt of [-4, 4]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt
      o.connect(lp); o.start(t); o.stop(t + dur + 0.1)
    }
    lp.connect(g).connect(this.padGain)
  }

  dispose() {
    clearInterval(this.timer); this.timer = 0
    if (this.silent) { this.silent.pause(); this.silent.removeAttribute('src'); this.silent = null }
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1)
    setTimeout(() => this.ctx.close().catch(() => {}), 400)
  }
}
