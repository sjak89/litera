import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bot, Check, CheckCircle2, Lightbulb, PenLine, RotateCcw, XCircle } from 'lucide-react'
import type { Question, Work } from '../content/types'
import { db } from '../db/db'
import { useWorks } from '../lib/works'
import { weakQuestionIds } from '../lib/stats'
import { getAIConfig, getProvider, TUTOR_SYSTEM } from '../lib/ai'
import { Empty, ListenButton, OriginChip, PageHeader, Sources } from '../components/ui'

const TYPE_LABEL = { mcq: 'אמריקאית', tf: 'נכון / לא נכון', open: 'שאלה פתוחה' }

export default function Practice() {
  const works = useWorks()
  const [params, setParams] = useSearchParams()
  const attempts = useLiveQuery(() => db.attempts.toArray(), [], [])
  const workId = params.get('work') ?? 'all'
  const mode = params.get('mode') ?? 'all'
  const single = params.get('q')
  const [type, setType] = useState<'all' | 'mcq' | 'tf' | 'open'>('all')
  const [topic, setTopic] = useState('all')

  const pool = useMemo(() => {
    let list = works.flatMap((w) => w.questions.map((q) => ({ q, w })))
    if (single) return list.filter((x) => x.q.id === single)
    if (workId !== 'all') list = list.filter((x) => x.w.id === workId)
    if (type !== 'all') list = list.filter((x) => x.q.type === type)
    if (topic !== 'all') list = list.filter((x) => x.q.topic === topic)
    if (mode === 'weak') {
      const weak = new Set(weakQuestionIds(attempts))
      list = list.filter((x) => weak.has(x.q.id))
    }
    return list
    // attempts only matter for weak mode; recomputing on each answer would reshuffle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [works, workId, type, topic, mode, single])

  const topics = [...new Set(works.flatMap((w) => w.questions.map((q) => q.topic)))]
  const [i, setI] = useState(0)
  useEffect(() => setI(0), [pool.length, workId, type, topic, mode, single])
  const cur = pool[i % Math.max(pool.length, 1)]

  return (
    <div className="fade-in">
      <PageHeader icon={<PenLine />} title={mode === 'weak' ? 'חזרה על שאלות שטעית בהן' : 'תרגולים'} subtitle="אחרי כל תשובה: מה נכון, למה, מה חסר ומה לזכור" />
      {!single && (
        <div className="mb-5 flex flex-wrap gap-2">
          <select className="input !w-auto" value={workId} onChange={(e) => setParams(e.target.value === 'all' ? {} : { work: e.target.value })}>
            <option value="all">כל היצירות</option>
            {works.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}
          </select>
          <select className="input !w-auto" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
            <option value="all">כל סוגי השאלות</option>
            {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className="input !w-auto" value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="all">כל הנושאים</option>
            {topics.map((t) => <option key={t}>{t}</option>)}
          </select>
          {mode === 'weak' ? <button className="btn-ghost" onClick={() => setParams({})}>כל השאלות</button> : <button className="btn-soft" onClick={() => setParams({ mode: 'weak' })}>רק שאלות שטעיתי בהן</button>}
        </div>
      )}
      {!cur ? (
        <Empty icon={<CheckCircle2 />} title={mode === 'weak' ? 'אין שאלות לחזרה' : 'אין שאלות שמתאימות לסינון'}>{mode === 'weak' ? 'לא נשארו שאלות שטעית בהן. כל הכבוד!' : 'נסה לשנות את הסינון.'}</Empty>
      ) : (
        <>
          <div className="mb-2 text-sm text-muted">שאלה {(i % pool.length) + 1} מתוך {pool.length}</div>
          <QuestionCard key={cur.q.id + i} q={cur.q} work={cur.w} onNext={() => setI(i + 1)} last={single !== null} />
        </>
      )}
    </div>
  )
}

export function QuestionCard({ q, work, onNext, last }: { q: Question; work: Work; onNext: () => void; last?: boolean }) {
  const [picked, setPicked] = useState<number | boolean | null>(null)
  const [answer, setAnswer] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [ticks, setTicks] = useState<boolean[]>([])
  const [saved, setSaved] = useState(false)

  const choose = async (v: number | boolean) => {
    if (picked !== null) return
    setPicked(v)
    const correct = q.type === 'mcq' ? v === q.answer : q.type === 'tf' ? v === q.answer : null
    await db.attempts.add({ questionId: q.id, workId: work.id, topic: q.topic, type: q.type, correct, answer: String(v), at: Date.now() })
  }

  const saveOpen = async () => {
    if (q.type !== 'open') return
    const score = ticks.filter(Boolean).length / q.keyPoints.length
    await db.attempts.add({ questionId: q.id, workId: work.id, topic: q.topic, type: 'open', correct: null, score, answer, at: Date.now() })
    setSaved(true)
  }

  return (
    <section className="card p-5 md:p-6">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="chip bg-brand-50 text-brand-700">{TYPE_LABEL[q.type]}</span>
        <span className="chip bg-slate-100 text-slate-600">{work.title} · {q.topic}</span>
        <span className="chip bg-slate-100 text-slate-600">{'●'.repeat(q.difficulty)}{'○'.repeat(3 - q.difficulty)}</span>
        <OriginChip origin={q.origin} />
        <span className="mr-auto"><ListenButton label="" text={q.prompt} /></span>
      </div>
      <p className="text-lg font-semibold leading-8">{q.prompt}</p>

      {q.type === 'mcq' && (
        <div className="mt-4 grid gap-2">
          {q.options.map((o, idx) => {
            const state = picked === null ? '' : idx === q.answer ? 'border-emerald-500 bg-emerald-50' : picked === idx ? 'border-rose-400 bg-rose-50' : 'opacity-60'
            return (
              <button key={idx} onClick={() => choose(idx)} className={`flex items-center gap-3 rounded-xl border-2 border-slate-200 px-4 py-3 text-right transition hover:border-brand-500 ${state}`}>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-bold">{'אבגד'[idx]}</span>
                {o}
              </button>
            )
          })}
        </div>
      )}
      {q.type === 'tf' && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {[true, false].map((v) => {
            const state = picked === null ? '' : v === q.answer ? 'border-emerald-500 bg-emerald-50' : picked === v ? 'border-rose-400 bg-rose-50' : 'opacity-60'
            return <button key={String(v)} onClick={() => choose(v)} className={`rounded-xl border-2 border-slate-200 px-4 py-3 font-semibold hover:border-brand-500 ${state}`}>{v ? 'נכון' : 'לא נכון'}</button>
          })}
        </div>
      )}
      {(q.type === 'mcq' || q.type === 'tf') && picked !== null && (
        <div className={`fade-in mt-4 rounded-xl p-4 ${picked === q.answer ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}>
          <div className="flex items-center gap-2 font-bold">{picked === q.answer ? <><CheckCircle2 size={18} /> נכון!</> : <><XCircle size={18} /> לא בדיוק</>}</div>
          <p className="mt-1 leading-7"><b>למה: </b>{q.explanation}</p>
          <Sources work={work} ids={q.sources} />
        </div>
      )}

      {q.type === 'open' && (
        <div className="mt-4">
          {q.guidance && (
            <details className="mb-3 rounded-xl bg-amber-50 p-3 text-sm">
              <summary className="cursor-pointer font-semibold text-amber-900">איך לגשת לשאלה</summary>
              <ul className="mt-2 list-disc space-y-1 pr-5">{q.guidance.map((g, i) => <li key={i}>{g}</li>)}</ul>
            </details>
          )}
          <textarea className="input min-h-44 leading-7" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="כתוב כאן את התשובה שלך, כמו בבחינה…" disabled={revealed} />
          <div className="mt-1 text-xs text-muted">{answer.trim().split(/\s+/).filter(Boolean).length} מילים</div>
          {!revealed ? (
            <button className="btn-primary mt-3" onClick={() => setRevealed(true)} disabled={answer.trim().length < 10}>סיימתי, הראה לי מה צריך להיות בתשובה</button>
          ) : (
            <div className="fade-in mt-4 space-y-4">
              <div className="rounded-xl bg-slate-50 p-4">
                <div className="mb-2 font-bold">סמן אילו נקודות הופיעו בתשובה שלך:</div>
                <ul className="space-y-1.5">
                  {q.keyPoints.map((k, idx) => (
                    <li key={idx}>
                      <label className="flex cursor-pointer items-start gap-2">
                        <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-600" checked={!!ticks[idx]} onChange={(e) => { const t = [...ticks]; t[idx] = e.target.checked; setTicks(t) }} disabled={saved} />
                        <span>{k}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                {!saved ? (
                  <button className="btn-primary mt-3" onClick={saveOpen}><Check size={16} /> שמור את ההערכה</button>
                ) : (
                  <OpenFeedback q={q} ticks={ticks} />
                )}
              </div>
              <details className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4" open={saved}>
                <summary className="cursor-pointer font-bold text-emerald-900">תשובה לדוגמה</summary>
                <p className="mt-2 leading-8 text-slate-800">{q.modelAnswer}</p>
                <p className="mt-2 text-xs text-muted">תשובה לדוגמה שנכתבה על סמך החומרים. היא לא מחוון רשמי של משרד החינוך.</p>
                <Sources work={work} ids={q.sources} />
              </details>
              <AIFeedback q={q} work={work} answer={answer} />
            </div>
          )}
        </div>
      )}

      {(picked !== null || saved) && (
        <div className="mt-5 flex justify-between">
          {last ? <Link to="/practice" className="btn-ghost"><RotateCcw size={15} /> לכל התרגולים</Link> : <span />}
          {!last && <button className="btn-primary" onClick={onNext}>לשאלה הבאה</button>}
        </div>
      )}
    </section>
  )
}

function OpenFeedback({ q, ticks }: { q: Extract<Question, { type: 'open' }>; ticks: boolean[] }) {
  const missing = q.keyPoints.filter((_, i) => !ticks[i])
  const pct = Math.round(((q.keyPoints.length - missing.length) / q.keyPoints.length) * 100)
  return (
    <div className="mt-3 rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200">
      <div className="font-bold">כיסית {pct}% מהנקודות</div>
      {missing.length > 0 ? (
        <>
          <div className="mt-2 font-semibold text-rose-700">מה חסר ואיך לשפר:</div>
          <ul className="list-disc pr-5">{missing.map((m, i) => <li key={i}>{m}</li>)}</ul>
        </>
      ) : <div className="mt-1 text-emerald-700">תשובה מלאה. עכשיו בדוק שהיא כתובה ברצף ומנומקת.</div>}
      <div className="mt-2 flex items-start gap-1.5 text-slate-600"><Lightbulb size={15} className="mt-0.5 shrink-0 text-amber-500" /> מה לזכור: בבגרות, כל טענה צריכה דוגמה מהיצירה והסבר של המשמעות שלה.</div>
    </div>
  )
}

function AIFeedback({ q, work, answer }: { q: Extract<Question, { type: 'open' }>; work: Work; answer: string }) {
  const cfg = useLiveQuery(getAIConfig)
  const [res, setRes] = useState<string>('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const provider = cfg ? getProvider(cfg) : null
  if (!provider) return <p className="text-xs text-muted"><Bot size={13} className="inline" /> אפשר לקבל גם משוב מפורט מבינה מלאכותית, אם תחבר ספק AI ב<Link to="/settings#ai" className="font-medium text-brand-600">הגדרות</Link>. זה לא חובה.</p>
  const ask = async () => {
    setBusy(true); setErr('')
    try {
      const prompt = `שאלה (${work.title}): ${q.prompt}\n\nנקודות שתשובה מלאה צריכה לכלול:\n${q.keyPoints.map((k, i) => `${i + 1}. ${k}`).join('\n')}\n\nתשובה לדוגמה:\n${q.modelAnswer}\n\nהתשובה של התלמיד:\n${answer}\n\nבדוק את התשובה: מה נכון, מה חסר, איך לשפר, ומה לזכור. תן הערכה משוערת בלבד, לא ציון רשמי.`
      setRes(await provider.chat(TUTOR_SYSTEM, [{ role: 'user', content: prompt }]))
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }
  return (
    <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-4">
      {!res && <button className="btn-soft" onClick={ask} disabled={busy}><Bot size={15} /> {busy ? 'בודק…' : 'קבל משוב מפורט מ-AI'}</button>}
      {err && <p className="mt-2 text-sm text-rose-700">{err}</p>}
      {res && (
        <>
          <div className="mb-1 flex items-center gap-2"><OriginChip origin="ai" /><span className="text-xs text-muted">הערכה משוערת של AI. לא ציון בגרות רשמי.</span></div>
          <p className="whitespace-pre-wrap leading-7">{res}</p>
        </>
      )}
    </div>
  )
}
