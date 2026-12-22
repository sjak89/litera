import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { Bot, CheckCircle2, Circle, Ear, Loader2, Mic, Sparkles, TrendingUp } from 'lucide-react'
import confetti from 'canvas-confetti'
import { gradeLabel, gradeWithAI, type GradeInput, type GradeResult } from '../lib/grade'
import { aiEnabled, getAIConfig, type AIConfig } from '../lib/ai'
import { OriginChip } from './ui'

function ScoreRing({ score }: { score: number }) {
  const r = 52, c = 2 * Math.PI * r
  const color = score >= 80 ? '#10b981' : score >= 60 ? '#f59e0b' : '#e11d48'
  const [shown, setShown] = useState(0)
  useEffect(() => {
    let n = 0
    const t = setInterval(() => { n = Math.min(score, n + Math.max(1, Math.round(score / 30))); setShown(n); if (n >= score) clearInterval(t) }, 25)
    return () => clearInterval(t)
  }, [score])
  return (
    <div className="relative grid h-36 w-36 place-items-center">
      <svg width="144" height="144" className="-rotate-90">
        <circle cx="72" cy="72" r={r} stroke="#e2e8f0" strokeWidth="12" fill="none" />
        <motion.circle cx="72" cy="72" r={r} stroke={color} strokeWidth="12" fill="none" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c - (c * score) / 100 }} transition={{ duration: 1.2, ease: 'easeOut' }} />
      </svg>
      <div className="absolute text-center"><div className="text-4xl font-black" style={{ color }}>{shown}</div><div className="text-xs font-semibold text-muted">{gradeLabel(score)}</div></div>
    </div>
  )
}

export function GradeReport({ result, input, keyPoints, modelAnswer, onAI }: { result: GradeResult; input: GradeInput; keyPoints: string[]; modelAnswer?: string; onAI?: (r: GradeResult) => void }) {
  const [cfg, setCfg] = useState<AIConfig | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { void getAIConfig().then(setCfg) }, [])
  const name = cfg?.provider === 'gemini' ? 'Gemini' : cfg?.provider === 'anthropic' ? 'Claude' : 'AI'
  // When an AI is connected, the precise check starts by itself; the quick on-device estimate shows meanwhile.
  const started = useRef<GradeResult | null>(null)
  useEffect(() => {
    if (cfg && aiEnabled(cfg) && result.source === 'device' && started.current !== result) { started.current = result; void ai() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg, result])
  useEffect(() => { if (result.score >= 85) void confetti({ particleCount: 120, spread: 80, origin: { y: 0.7 } }) }, [result.score])
  const ai = async () => {
    if (!cfg) return
    setBusy(true); setErr('')
    try { onAI?.(await gradeWithAI(cfg, input)) } catch (e) { setErr(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <div className="flex flex-col items-center gap-4 rounded-3xl bg-gradient-to-br from-slate-50 to-brand-50 p-5 sm:flex-row">
        <ScoreRing score={result.score} />
        <div className="flex-1 text-center sm:text-right">
          <div className="mb-1 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            {result.source === 'ai' ? <OriginChip origin="ai" /> : <span className="chip bg-slate-200 text-slate-700">בדיקה מהירה במכשיר</span>}
            {result.heard && <span className="chip bg-violet-100 text-violet-800"><Ear size={13} /> הקשיב להקלטה</span>}
            {result.stats?.wpm ? <span className="chip bg-white">{result.stats.wpm} מילים/דקה</span> : null}
            {result.stats ? <span className="chip bg-white">{result.stats.words} מילים</span> : null}
          </div>
          <p className="text-lg font-bold">{result.summary}</p>
          <p className="mt-1 text-xs text-muted">{result.source === 'ai' ? 'ציון משוער של AI לפי מחוון. לא ציון בגרות רשמי.' : (busy ? `${name} בודק עכשיו את התשובה…` : 'הערכה אוטומטית לפי מילות מפתח. לציון מדויק יותר, חבר AI בהגדרות.')}</p>
        </div>
      </div>

      <div className="grid gap-2">
        {result.criteria.map((c, i) => (
          <div key={c.name} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <div className="flex justify-between text-sm font-bold"><span>{c.name}</span><span>{c.score}/{c.max}</span></div>
            <div className="my-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><motion.div className={`h-full rounded-full ${c.score / c.max >= 0.75 ? 'bg-emerald-500' : c.score / c.max >= 0.5 ? 'bg-amber-500' : 'bg-rose-500'}`} initial={{ width: 0 }} animate={{ width: `${(c.score / c.max) * 100}%` }} transition={{ duration: 0.8, delay: 0.2 + i * 0.1 }} /></div>
            <p className="text-xs text-slate-600">{c.note}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h4 className="mb-2 font-bold">נקודות המפתח</h4>
        <ul className="space-y-1.5 text-sm">
          {keyPoints.map((k, i) => (
            <li key={i} className={`flex items-start gap-2 ${result.covered[i] ? 'text-emerald-800' : 'text-slate-600'}`}>
              {result.covered[i] ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" /> : <Circle size={17} className="mt-0.5 shrink-0 text-slate-300" />}{k}
            </li>
          ))}
        </ul>
      </div>

      {result.delivery && result.delivery.length > 0 && (
        <div className="rounded-2xl bg-violet-50 p-4"><h4 className="mb-1 flex items-center gap-1.5 font-bold text-violet-900"><Mic size={16} /> איך דיברת</h4><ul className="list-disc space-y-1 pr-5 text-sm text-violet-950">{result.delivery.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
      )}
      {result.transcript && (
        <details className="rounded-2xl bg-white p-4 ring-1 ring-slate-200"><summary className="cursor-pointer text-sm font-bold">מה {name} שמע שאמרת</summary><p className="mt-2 text-sm leading-7 text-slate-700">{result.transcript}</p></details>
      )}

      {(result.strengths.length > 0 || result.improve.length > 0) && (
        <div className="grid gap-3 md:grid-cols-2">
          {result.strengths.length > 0 && <div className="rounded-2xl bg-emerald-50 p-4"><h4 className="mb-1 flex items-center gap-1.5 font-bold text-emerald-900"><Sparkles size={16} /> מה היה טוב</h4><ul className="list-disc space-y-1 pr-5 text-sm text-emerald-950">{result.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div>}
          {result.improve.length > 0 && <div className="rounded-2xl bg-amber-50 p-4"><h4 className="mb-1 flex items-center gap-1.5 font-bold text-amber-900"><TrendingUp size={16} /> {input.oral ? 'מה להגיד יותר' : 'מה להוסיף או לשפר'}</h4><ul className="list-disc space-y-1 pr-5 text-sm text-amber-950">{result.improve.map((s, i) => <li key={i}>{s}</li>)}</ul></div>}
        </div>
      )}

      {result.source === 'device' && (
        cfg && aiEnabled(cfg)
          ? <button className="btn-primary w-full" onClick={ai} disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Bot size={16} />} {busy ? `${name} ${input.audio ? 'מקשיב ובודק' : 'בודק'}…` : `בדיקה מדויקת עם ${name}`}</button>
          : <p className="rounded-2xl bg-slate-50 p-3 text-center text-sm text-slate-600"><Bot size={15} className="inline" /> לציון מדויק ומשוב מפורט, <Link to="/settings#ai" className="font-semibold text-brand-600">חבר AI בחינם (Gemini)</Link>.</p>
      )}
      {err && <p className="text-sm text-rose-700">{err}</p>}

      {modelAnswer && (
        <details className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <summary className="cursor-pointer font-bold text-emerald-900">תשובה לדוגמה</summary>
          <p className="mt-2 leading-8 text-slate-800">{modelAnswer}</p>
          <p className="mt-2 text-xs text-muted">נכתבה על סמך החומרים. לא מחוון רשמי של משרד החינוך.</p>
        </details>
      )}
    </motion.div>
  )
}
