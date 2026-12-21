import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Loader2, Mic, Square } from 'lucide-react'
import { AudioRecorder, getSTTConfig, LiveTranscriber, liveSupported, recordSupported, transcribeCloud } from '../lib/stt'

export interface Recording { text: string; seconds: number; blob: Blob | null }

/** Big microphone button: records, transcribes live, and hands back the result. */
export function Recorder({ limit, onDone }: { limit?: number; onDone: (r: Recording) => void }) {
  const [state, setState] = useState<'idle' | 'rec' | 'busy'>('idle')
  const [finalText, setFinal] = useState('')
  const [interim, setInterim] = useState('')
  const [err, setErr] = useState('')
  const [secs, setSecs] = useState(0)
  const rec = useRef<AudioRecorder | null>(null)
  const live = useRef<LiveTranscriber | null>(null)
  const timer = useRef<number>(0)
  const [level, setLevel] = useState(0)
  const raf = useRef(0)

  useEffect(() => () => { clearInterval(timer.current); cancelAnimationFrame(raf.current); live.current?.stop() }, [])

  const start = async () => {
    setErr(''); setFinal(''); setInterim(''); setSecs(0)
    const cfg = await getSTTConfig()
    try {
      if (recordSupported()) {
        rec.current = new AudioRecorder()
        await rec.current.start()
        meter(rec.current.stream_)
      }
      if (cfg.mode === 'device' && liveSupported()) {
        live.current = new LiveTranscriber((f, i) => { setFinal(f); setInterim(i) }, setErr)
        live.current.start()
      } else if (cfg.mode === 'device' && !liveSupported()) {
        setErr('במכשיר הזה אין זיהוי דיבור מובנה. ההקלטה נשמרת, ואפשר להקליד את עיקרי התשובה או להגדיר שירות תמלול בהגדרות.')
      }
      setState('rec')
      const t0 = Date.now()
      timer.current = window.setInterval(() => {
        const s = Math.round((Date.now() - t0) / 1000)
        setSecs(s)
        if (limit && s >= limit + 60) void stop()
      }, 250)
    } catch {
      setErr('אין גישה למיקרופון. באייפון: הגדרות ← Safari ← מיקרופון ← אפשר.')
      setState('idle')
    }
  }

  const meter = (stream: MediaStream | null) => {
    if (!stream) return
    try {
      const ctx = new AudioContext()
      const an = ctx.createAnalyser()
      an.fftSize = 256
      ctx.createMediaStreamSource(stream).connect(an)
      const data = new Uint8Array(an.frequencyBinCount)
      const tick = () => { an.getByteFrequencyData(data); setLevel(data.reduce((a, b) => a + b, 0) / data.length / 128); raf.current = requestAnimationFrame(tick) }
      tick()
    } catch { /* no meter */ }
  }

  const stop = async () => {
    clearInterval(timer.current)
    cancelAnimationFrame(raf.current)
    setState('busy')
    const text = live.current?.stop() ?? ''
    const r = rec.current ? await rec.current.stop() : { blob: null as Blob | null, seconds: secs }
    let out = (text + (interim ? ' ' + interim : '')).trim()
    const cfg = await getSTTConfig()
    if (cfg.mode === 'cloud' && r.blob && r.blob.size) {
      try { out = await transcribeCloud(r.blob, cfg) } catch (e) { setErr(e instanceof Error ? e.message : String(e)) }
    }
    setState('idle')
    onDone({ text: out, seconds: r.seconds || secs, blob: r.blob })
  }

  const mm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`
  return (
    <div className="flex flex-col items-center gap-4 py-2">
      <div className="relative grid h-40 w-40 place-items-center">
        {state === 'rec' && [0, 1, 2].map((i) => (
          <motion.span key={i} className="absolute inset-0 rounded-full bg-rose-400/30" animate={{ scale: [1, 1.5 + level * 0.6], opacity: [0.6, 0] }} transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.5 }} />
        ))}
        <motion.button whileTap={{ scale: 0.92 }} onClick={state === 'rec' ? stop : start} disabled={state === 'busy'}
          className={`relative grid h-28 w-28 place-items-center rounded-full text-white shadow-xl ${state === 'rec' ? 'bg-rose-600' : 'bg-gradient-to-br from-brand-600 to-violet-600'}`}
          style={state === 'rec' ? { transform: `scale(${1 + level * 0.08})` } : undefined} aria-label={state === 'rec' ? 'עצור הקלטה' : 'התחל להקליט'}>
          {state === 'busy' ? <Loader2 size={40} className="animate-spin" /> : state === 'rec' ? <Square size={36} fill="currentColor" /> : <Mic size={44} />}
        </motion.button>
      </div>
      <div className="text-center">
        <div className={`font-mono text-2xl font-bold ${limit && secs > limit ? 'text-rose-600' : ''}`}>{mm}{limit ? <span className="text-sm text-muted"> / {Math.floor(limit / 60)}:{String(limit % 60).padStart(2, '0')}</span> : null}</div>
        <div className="text-sm text-muted">{state === 'rec' ? 'מקליט… לחץ לסיום' : state === 'busy' ? 'מעבד…' : 'לחץ ודבר כמו בבחינה בעל פה'}</div>
      </div>
      {(finalText || interim) && (
        <div className="w-full rounded-2xl bg-slate-50 p-3 text-sm leading-7"><span>{finalText}</span> <span className="text-slate-400">{interim}</span></div>
      )}
      {err && <p className="w-full rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{err}</p>}
    </div>
  )
}
