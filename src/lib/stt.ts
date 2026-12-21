// Speech to text for oral answers.
//
//  * The recording itself always works (MediaRecorder) and is kept on the
//    device so the student can listen back.
//  * Live transcription uses the device's speech recognition when the browser
//    has it (Safari on iPhone does, Chrome on desktop does). It needs internet
//    on most devices, because the phone sends the audio to Apple/Google.
//  * Optionally, a transcription service with the student's own key
//    (OpenAI-compatible /audio/transcriptions) can transcribe the recording.
import { getSetting, setSetting } from '../db/db'

export interface STTConfig {
  /** device = phone's own recognition; cloud = send the recording to a service */
  mode: 'device' | 'cloud'
  apiKey: string
  baseUrl: string
  model: string
}
export const DEFAULT_STT: STTConfig = { mode: 'device', apiKey: '', baseUrl: 'https://api.openai.com/v1', model: 'whisper-1' }
export const getSTTConfig = async (): Promise<STTConfig> => ({ ...DEFAULT_STT, ...(await getSetting<Partial<STTConfig>>('stt', {})) })
export const saveSTTConfig = (c: STTConfig) => setSetting('stt', c)

type SR = {
  lang: string; continuous: boolean; interimResults: boolean
  start(): void; stop(): void; abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
const SRCtor = (): (new () => SR) | undefined => {
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}
export const liveSupported = () => typeof window !== 'undefined' && !!SRCtor()
export const recordSupported = () => typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices?.getUserMedia

/** Live recognition that keeps going until stop(), restarting after pauses. */
export class LiveTranscriber {
  private sr: SR | null = null
  private running = false
  private finalText = ''
  private onText: (finalText: string, interim: string) => void
  private onError: (msg: string) => void
  constructor(onText: (finalText: string, interim: string) => void, onError: (msg: string) => void) { this.onText = onText; this.onError = onError }
  start() {
    const C = SRCtor()
    if (!C) return false
    this.running = true
    this.finalText = ''
    this.spawn(C)
    return true
  }
  private spawn(C: new () => SR) {
    const sr = new C()
    sr.lang = 'he-IL'
    sr.continuous = true
    sr.interimResults = true
    sr.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) this.finalText += (this.finalText ? ' ' : '') + r[0].transcript.trim()
        else interim += r[0].transcript
      }
      this.onText(this.finalText, interim)
    }
    sr.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return
      this.onError(e.error === 'not-allowed' ? 'צריך לאשר גישה למיקרופון ולזיהוי דיבור.' : e.error === 'network' ? 'זיהוי הדיבור צריך אינטרנט. ההקלטה עצמה נשמרת.' : 'זיהוי הדיבור נעצר (' + e.error + ').')
      if (e.error === 'not-allowed') this.running = false
    }
    // Safari and Chrome stop after a silence; keep listening until the user stops
    sr.onend = () => { if (this.running) setTimeout(() => this.running && this.spawn(C), 120) }
    this.sr = sr
    try { sr.start() } catch { /* already started */ }
  }
  stop() {
    this.running = false
    try { this.sr?.stop() } catch { /* ignore */ }
    return this.finalText
  }
}

export class AudioRecorder {
  private rec: MediaRecorder | null = null
  private chunks: Blob[] = []
  private stream: MediaStream | null = null
  private started = 0
  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t))
    this.rec = new MediaRecorder(this.stream, type ? { mimeType: type } : undefined)
    this.chunks = []
    this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data)
    this.rec.start(1000)
    this.started = Date.now()
  }
  stop(): Promise<{ blob: Blob; seconds: number }> {
    return new Promise((resolve) => {
      const rec = this.rec
      const seconds = Math.round((Date.now() - this.started) / 1000)
      if (!rec) return resolve({ blob: new Blob(), seconds })
      rec.onstop = () => {
        this.stream?.getTracks().forEach((t) => t.stop())
        resolve({ blob: new Blob(this.chunks, { type: rec.mimeType || 'audio/mp4' }), seconds })
      }
      rec.stop()
    })
  }
  get stream_() { return this.stream }
}

export async function transcribeCloud(blob: Blob, c: STTConfig): Promise<string> {
  if (!c.apiKey) throw new Error('חסר מפתח לשירות התמלול (בהגדרות).')
  const ext = blob.type.includes('webm') ? 'webm' : 'm4a'
  const fd = new FormData()
  fd.append('file', new File([blob], `answer.${ext}`, { type: blob.type }))
  fd.append('model', c.model || 'whisper-1')
  fd.append('language', 'he')
  const res = await fetch(c.baseUrl.replace(/\/$/, '') + '/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${c.apiKey}` }, body: fd })
  if (!res.ok) throw new Error(`התמלול נכשל (${res.status}): ${(await res.text()).slice(0, 160)}`)
  const data = await res.json()
  return String(data.text ?? '')
}
