// Romantik musiqa — brauzerning o'zida sintez qilinadi (Web Audio), tashqi fayl yo'q.
// Kuy shu loyiha uchun yozilgan: F-dur, 3/4 vals, musiqa qutisi + yumshoq pad + arpedjio.
// Kayfiyatlar: walk (yurganda), ring (uzuk yonida, kuy qo'shiladi), yes (tantanali).

type Mood = 'walk' | 'ring' | 'yes'

const NOTE: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }
const hz = (n: string) => {
  const m = /^([A-G][b#]?)(\d)$/.exec(n)!
  return 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12)
}

// akkordlar (har takt): ildiz va akkord tovushlari
const CHORDS: Record<string, string[]> = {
  F: ['F2', 'C3', 'F3', 'A3', 'C4'], Am: ['A2', 'E3', 'A3', 'C4', 'E4'], Bb: ['Bb1', 'F2', 'Bb2', 'D3', 'F3'],
  C: ['C2', 'G2', 'C3', 'E3', 'G3'], Dm: ['D2', 'A2', 'D3', 'F3', 'A3'], Gm: ['G1', 'D2', 'G2', 'Bb2', 'D3'],
}
const BARS = ['F', 'F', 'Am', 'Am', 'Bb', 'Bb', 'C', 'C', 'F', 'Dm', 'Gm', 'Gm', 'C', 'C', 'F', 'F']
// kuy: [nota, choraklar soni] — har takt 3 chorak
const MELODY: [string | null, number][][] = [
  [['A4', 2], ['C5', 1]], [['F5', 2], ['E5', 1]], [['E5', 2], ['C5', 1]], [['A4', 3]],
  [['D5', 2], ['C5', 1]], [['Bb4', 1], ['D5', 1], ['F5', 1]], [['E5', 2], ['D5', 1]], [['C5', 3]],
  [['A4', 1], ['C5', 1], ['F5', 1]], [['A5', 2], ['F5', 1]], [['G5', 2], ['F5', 1]], [['D5', 3]],
  [['E5', 2], ['G5', 1]], [['F5', 1], ['E5', 1], ['D5', 1]], [['F5', 3]], [[null, 3]],
]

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
  private timer = 0
  private step = 0 // sakkizlik nota hisobi
  private next = 0
  private mood: Mood = 'walk'
  private muted = false
  private readonly beat = 60 / 66

  constructor() {
    const AC = window.AudioContext || (window as any).webkitAudioContext
    this.ctx = new AC()
    const c = this.ctx
    this.master = c.createGain(); this.master.gain.value = 0
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3
    this.master.connect(comp).connect(c.destination)
    // reverb
    const rev = c.createConvolver(); rev.buffer = this.impulse(2.8)
    const wet = c.createGain(); wet.gain.value = 0.38
    this.bus = c.createGain()
    this.bus.connect(this.master); this.bus.connect(rev); rev.connect(wet).connect(this.master)
    this.melGain = c.createGain(); this.melGain.gain.value = 0; this.melGain.connect(this.bus)
    this.sparkGain = c.createGain(); this.sparkGain.gain.value = 0; this.sparkGain.connect(this.bus)
    this.padGain = c.createGain(); this.padGain.gain.value = 0.5; this.padGain.connect(this.bus)
  }

  private impulse(sec: number) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch)
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6)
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
      // eski iOS uchun: jimjit audio element ijrosi ovoz kanalini "media" ga o'tkazadi
      const a = new Audio(SILENT_WAV); a.loop = true; a.setAttribute('playsinline', ''); a.volume = 0.01
      this.silent = a
    }
    this.silent.play().catch(() => {})
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
    // ba'zi brauzerlar bo'sh tovush ijro etilgandagina "uyg'onadi"
    const b = this.ctx.createBuffer(1, 1, 22050), src = this.ctx.createBufferSource()
    src.buffer = b; src.connect(this.ctx.destination); src.start(0)
  }

  start() {
    this.unlock()
    if (this.timer) return
    this.next = this.ctx.currentTime + 0.1
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 1.2)
    this.timer = window.setInterval(() => this.schedule(), 60)
  }

  setMuted(m: boolean) {
    this.muted = m
    this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, m ? 0.15 : 0.8)
    if (!m) this.ctx.resume().catch(() => {})
  }

  setMood(m: Mood) {
    if (m === this.mood) return
    this.mood = m
    const t = this.ctx.currentTime
    this.melGain.gain.setTargetAtTime(m === 'walk' ? 0 : 0.5, t, 1.0)
    this.sparkGain.gain.setTargetAtTime(m === 'yes' ? 0.22 : 0, t, 1.5)
    this.padGain.gain.setTargetAtTime(m === 'walk' ? 0.5 : 0.62, t, 1.0)
  }

  // "Ha" — tantanali ko'tariluvchi arpedjio va qo'ng'iroqchalar
  celebrate() {
    this.setMood('yes')
    const t = this.ctx.currentTime + 0.05
    const run = ['F4', 'A4', 'C5', 'F5', 'A5', 'C6', 'F6']
    run.forEach((n, i) => this.bell(hz(n), t + i * 0.09, 1.6, 0.32))
    ;['F5', 'A5', 'C6'].forEach(n => this.bell(hz(n), t + 0.75, 3.2, 0.25))
  }

  // mushak ovozi: shovqin portlashi
  pop() {
    if (this.muted) return
    const c = this.ctx, t = c.currentTime
    const n = Math.floor(c.sampleRate * 0.6), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4)
    const src = c.createBufferSource(); src.buffer = b
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + Math.random() * 1400
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6)
    src.connect(f).connect(g).connect(this.bus); src.start(t)
    // uchqun shitirlashi
    for (let k = 0; k < 6; k++) this.bell(2400 + Math.random() * 2400, t + 0.15 + Math.random() * 0.5, 0.15, 0.03)
  }

  private schedule() {
    const c = this.ctx, eighth = this.beat / 2
    while (this.next < c.currentTime + 0.35) {
      const s = this.step, bar = Math.floor(s / 6) % BARS.length, inBar = s % 6
      const ch = CHORDS[BARS[bar]]
      const t = this.next
      // bas va pad — takt boshida
      if (inBar === 0) {
        this.piano(hz(ch[0]), t, this.beat * 3, 0.2, this.padGain)
        if (bar % 2 === 0) this.pad(ch.slice(2).map(hz), t, this.beat * 6)
      }
      // arpedjio: 1-5-3-5-8-5
      const pat = [1, 2, 3, 2, 4, 2][inBar]
      this.piano(hz(ch[pat]) * 2, t, eighth * 2.2, 0.075, this.padGain)
      // tantanali uchqunlar (oktava yuqori)
      if (inBar % 2 === 1) this.bell(hz(ch[[3, 4, 2][Math.floor(inBar / 2)]]) * 4, t, 0.9, 0.08, this.sparkGain)
      // kuy
      if (inBar % 2 === 0) {
        let q = inBar / 2
        for (const [n, len] of MELODY[bar]) {
          if (q === 0 && n) this.bell(hz(n), t, this.beat * len * 1.3, 0.22, this.melGain)
          q -= len
          if (q < 0) break
        }
      }
      this.next += eighth
      this.step++
    }
  }

  private piano(f: number, t: number, dur: number, vol: number, out: AudioNode) {
    const c = this.ctx
    const o1 = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter()
    o1.type = 'triangle'; o1.frequency.value = f
    o2.type = 'sine'; o2.frequency.value = f * 2.001
    const g2 = c.createGain(); g2.gain.value = 0.25
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(6000, f * 8), t); lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.5), t + dur)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o1.connect(lp); o2.connect(g2).connect(lp); lp.connect(g).connect(out)
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05)
  }

  // musiqa qutisi/qo'ng'iroqcha: asosiy ton + baland garmonika, tez so'nadi
  private bell(f: number, t: number, dur: number, vol: number, out: AudioNode = this.bus) {
    const c = this.ctx
    const o = c.createOscillator(), h = c.createOscillator(), g = c.createGain(), gh = c.createGain()
    o.type = 'sine'; o.frequency.value = f
    h.type = 'sine'; h.frequency.value = f * 4.02
    gh.gain.setValueAtTime(0.35, t); gh.gain.exponentialRampToValueAtTime(0.001, t + 0.25)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g); h.connect(gh).connect(g); g.connect(out)
    o.start(t); h.start(t); o.stop(t + dur + 0.05); h.stop(t + dur + 0.05)
  }

  private pad(fs: number[], t: number, dur: number) {
    const c = this.ctx
    const g = c.createGain(), lp = c.createBiquadFilter()
    lp.type = 'lowpass'; lp.frequency.value = 1100
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur)
    for (const f of fs) for (const det of [-6, 6]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det
      o.connect(lp); o.start(t); o.stop(t + dur + 0.05)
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
