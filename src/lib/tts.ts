// Read-aloud using the device's built-in speech engine (Web Speech API).
// Works offline on iPhone (Hebrew voice "Carmit") and on Windows/Mac.
//
// iPhone/Safari quirks handled here:
//  * the first speak() must run synchronously inside the tap, so nothing
//    before it may be async;
//  * cancel() immediately followed by speak() can silently drop the new
//    utterance, so we only cancel when something is actually queued, and we
//    re-speak on a short timer when we did;
//  * the utterance object must be kept referenced or onend never fires;
//  * pause()/resume() are unreliable, so pause = cancel and resume = speak
//    the current sentence again;
//  * the voice list arrives late (voiceschanged), and may have no Hebrew
//    voice at all: we report that so the UI can explain how to add one.
type State = { speaking: boolean; paused: boolean; index: number; total: number; error: string | null; key: string }
type Listener = (state: State) => void

export function splitSentences(text: string): string[] {
  const parts = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?:;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
  // very long sentences cut out on some engines; split them on commas
  return parts.flatMap((p) => (p.length > 220 ? p.split(/(?<=,)\s+/) : [p]))
}

class Reader {
  private chunks: string[] = []
  private index = 0
  private rate = 1
  private paused = false
  private speaking = false
  private error: string | null = null
  private utterance: SpeechSynthesisUtterance | null = null
  private key = ''
  private token = 0
  private listeners = new Set<Listener>()
  private voices: SpeechSynthesisVoice[] = []

  constructor() {
    if (this.supported) {
      const load = () => { this.voices = speechSynthesis.getVoices(); this.emit() }
      load()
      speechSynthesis.addEventListener?.('voiceschanged', load)
    }
  }

  get supported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
  }

  hebrewVoices(): SpeechSynthesisVoice[] {
    if (!this.voices.length && this.supported) this.voices = speechSynthesis.getVoices()
    return this.voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('he') || v.lang.toLowerCase().startsWith('iw') || /hebrew|carmit/i.test(v.name))
  }

  /** null while the voice list is still loading */
  hasHebrewVoice(): boolean | null {
    if (!this.voices.length) return null
    return this.hebrewVoices().length > 0
  }

  preferredVoice(): SpeechSynthesisVoice | undefined {
    const saved = localStorage.getItem('litera.voice')
    const he = this.hebrewVoices()
    return he.find((v) => v.voiceURI === saved) ?? he.find((v) => !/compact/i.test(v.voiceURI)) ?? he[0]
  }
  setVoice(uri: string) { localStorage.setItem('litera.voice', uri) }

  subscribe(fn: Listener) {
    this.listeners.add(fn)
    fn(this.state())
    return () => void this.listeners.delete(fn)
  }
  private state(): State {
    return { speaking: this.speaking, paused: this.paused, index: this.index, total: this.chunks.length, error: this.error, key: this.key }
  }
  private emit() {
    const s = this.state()
    for (const l of this.listeners) l(s)
  }

  setRate(r: number) {
    this.rate = r
    if (this.speaking && !this.paused) this.speakFrom(this.index)
  }
  getRate() { return this.rate }

  /** true while an utterance object is alive (kept referenced on purpose) */
  get active() { return this.utterance !== null }

  play(text: string | string[], key = '') {
    if (!this.supported) { this.error = 'הדפדפן הזה לא תומך בהקראה.'; this.emit(); return }
    this.chunks = (Array.isArray(text) ? text : [text]).flatMap(splitSentences)
    this.key = key || this.chunks[0] || ''
    this.error = null
    this.speakFrom(0)
  }

  private speakFrom(i: number) {
    const my = ++this.token
    this.index = i
    this.paused = false
    if (i >= this.chunks.length) {
      this.speaking = false
      this.utterance = null
      this.emit()
      return
    }
    this.speaking = true
    const u = new SpeechSynthesisUtterance(this.chunks[i])
    u.lang = 'he-IL'
    const v = this.preferredVoice()
    if (v) u.voice = v
    u.rate = this.rate
    u.onend = () => { if (my === this.token && this.speaking && !this.paused) this.speakFrom(i + 1) }
    u.onerror = (e) => {
      if (my !== this.token) return
      if (e.error === 'interrupted' || e.error === 'canceled') return
      this.error = e.error === 'not-allowed' ? 'צריך ללחוץ על כפתור ההקראה כדי להתחיל.' : 'ההקראה נעצרה (' + e.error + ').'
      this.speaking = false
      this.emit()
    }
    this.utterance = u
    const busy = speechSynthesis.speaking || speechSynthesis.pending
    if (busy) {
      speechSynthesis.cancel()
      // Safari drops an utterance queued in the same tick as cancel()
      setTimeout(() => { if (my === this.token) speechSynthesis.speak(u) }, 60)
    } else {
      if (speechSynthesis.paused) speechSynthesis.resume()
      speechSynthesis.speak(u)
    }
    this.emit()
  }

  pause() {
    this.paused = true
    this.token++
    speechSynthesis.cancel()
    this.emit()
  }
  resume() { this.speakFrom(this.index) }
  back() { this.speakFrom(Math.max(0, this.index - 1)) }
  repeat() { this.speakFrom(this.index) }
  next() { this.speakFrom(this.index + 1) }
  stop() {
    this.token++
    this.speaking = false
    this.paused = false
    speechSynthesis.cancel()
    this.emit()
  }
  current() { return this.chunks[this.index] ?? '' }
}

export const reader = new Reader()

/** Speak one short text right away (used for "listen to the question"). */
export function speak(text: string) { reader.play(text) }

export const textKey = (t: string | string[]) => (Array.isArray(t) ? t.join(' ') : t).slice(0, 80)
