// Read-aloud using the device's built-in speech engine (Web Speech API).
// Works offline on iPhone (Hebrew voice "Carmit") and on Windows/Mac.
type Listener = (state: { speaking: boolean; paused: boolean; index: number; total: number }) => void

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?:;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

class Reader {
  private chunks: string[] = []
  private index = 0
  private rate = 1
  private paused = false
  private speaking = false
  private listeners = new Set<Listener>()

  get supported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window
  }

  hebrewVoice(): SpeechSynthesisVoice | undefined {
    const voices = speechSynthesis.getVoices()
    return voices.find((v) => v.lang.toLowerCase().startsWith('he')) ?? voices.find((v) => /hebrew|carmit/i.test(v.name))
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }
  private emit() {
    for (const l of this.listeners) l({ speaking: this.speaking, paused: this.paused, index: this.index, total: this.chunks.length })
  }

  setRate(r: number) {
    this.rate = r
    if (this.speaking && !this.paused) this.speakFrom(this.index)
  }

  play(text: string | string[]) {
    this.chunks = Array.isArray(text) ? text.flatMap(splitSentences) : splitSentences(text)
    this.speakFrom(0)
  }

  private speakFrom(i: number) {
    speechSynthesis.cancel()
    this.index = i
    this.paused = false
    if (i >= this.chunks.length) {
      this.speaking = false
      this.emit()
      return
    }
    this.speaking = true
    const u = new SpeechSynthesisUtterance(this.chunks[i])
    u.lang = 'he-IL'
    const v = this.hebrewVoice()
    if (v) u.voice = v
    u.rate = this.rate
    u.onend = () => {
      if (this.speaking && !this.paused && this.index === i) this.speakFrom(i + 1)
    }
    speechSynthesis.speak(u)
    this.emit()
  }

  pause() {
    speechSynthesis.pause()
    this.paused = true
    this.emit()
  }
  resume() {
    speechSynthesis.resume()
    this.paused = false
    this.emit()
  }
  back() {
    this.speakFrom(Math.max(0, this.index - 1))
  }
  repeat() {
    this.speakFrom(this.index)
  }
  next() {
    this.speakFrom(this.index + 1)
  }
  stop() {
    this.speaking = false
    this.paused = false
    speechSynthesis.cancel()
    this.emit()
  }
  current() {
    return this.chunks[this.index] ?? ''
  }
}

export const reader = new Reader()
