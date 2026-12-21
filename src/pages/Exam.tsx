import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, Clock, Timer, Trophy } from 'lucide-react'
import type { Question } from '../content/types'
import { db } from '../db/db'
import { useWorks } from '../lib/works'
import { PageHeader, Sources } from '../components/ui'

type Open = Extract<Question, { type: 'open' }>

export default function Exam() {
  const works = useWorks()
  const [params] = useSearchParams()
  const [workId, setWorkId] = useState(params.get('work') ?? works[0]?.id)
  const [count, setCount] = useState(2)
  const [minutes, setMinutes] = useState(45)
  const [onlyBagrut, setOnlyBagrut] = useState(true)
  const [exam, setExam] = useState<{ qs: Open[]; start: number; end: number } | null>(null)
  const history = useLiveQuery(() => db.exams.orderBy('at').reverse().limit(10).toArray(), [], [])
  const work = works.find((w) => w.id === workId)
  const pool = useMemo(() => (work?.questions.filter((q): q is Open => q.type === 'open' && (!onlyBagrut || !!q.bagrut)) ?? []), [work, onlyBagrut])

  if (exam && work) return <Running work={work} exam={exam} onDone={() => setExam(null)} />

  const start = () => {
    const qs = [...pool].sort(() => Math.random() - 0.5).slice(0, count)
    setExam({ qs, start: Date.now(), end: Date.now() + minutes * 60_000 })
  }

  return (
    <div className="fade-in">
      <PageHeader icon={<Timer />} title="סימולציית בגרות" subtitle="מבחן עם שעון, כמו בבחינה האמיתית, ובסוף דוח אישי" />
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card space-y-4 p-5 lg:col-span-2">
          <label className="block"><span className="mb-1 block text-sm font-semibold">יצירה</span>
            <select className="input" value={workId} onChange={(e) => setWorkId(e.target.value)}>{works.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}</select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label><span className="mb-1 block text-sm font-semibold">מספר שאלות</span>
              <select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>{[1, 2, 3, 4].filter((n) => n <= Math.max(pool.length, 1)).map((n) => <option key={n}>{n}</option>)}</select>
            </label>
            <label><span className="mb-1 block text-sm font-semibold">זמן (דקות)</span>
              <select className="input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[20, 30, 45, 60, 90].map((n) => <option key={n}>{n}</option>)}</select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={onlyBagrut} onChange={(e) => setOnlyBagrut(e.target.checked)} /> רק שאלות בסגנון בגרות</label>
          <p className="text-sm text-muted">יש {pool.length} שאלות מתאימות. השאלות נלקחות מדף "חזרה – שאלות בגרות רומן" ששיתפת.</p>
          <button className="btn-primary w-full" onClick={start} disabled={!pool.length}>התחל מבחן</button>
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900"><AlertTriangle size={15} className="shrink-0" /> הציון בסוף הוא הערכה עצמית לפי רשימת נקודות. זה לא מחוון רשמי, ולא ציון בגרות.</div>
        </section>
        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold"><Trophy size={18} className="text-amber-500" /> מבחנים קודמים</h2>
          {history.length ? (
            <ul className="space-y-2 text-sm">
              {history.map((h) => (
                <li key={h.id} className="flex justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <span>{h.title}<br /><span className="text-xs text-muted">{new Date(h.at).toLocaleDateString('he-IL')} · {Math.round(h.durationSec / 60)} דק'</span></span>
                  <span className="font-bold">{h.maxScore ? Math.round((h.autoScore / h.maxScore) * 100) : 0}%</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">עוד לא עשית מבחן.</p>}
        </section>
      </div>
    </div>
  )
}

function Running({ work, exam, onDone }: { work: NonNullable<ReturnType<typeof useWorks>[number]>; exam: { qs: Open[]; start: number; end: number }; onDone: () => void }) {
  const [now, setNow] = useState(Date.now())
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [phase, setPhase] = useState<'write' | 'grade' | 'report'>('write')
  const [ticks, setTicks] = useState<Record<string, boolean[]>>({})
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const left = Math.max(0, exam.end - now)
  useEffect(() => {
    if (left === 0 && phase === 'write') setPhase('grade')
  }, [left, phase])
  const mm = String(Math.floor(left / 60000)).padStart(2, '0')
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0')

  const finish = async () => {
    let score = 0
    let max = 0
    const self: Record<string, number> = {}
    for (const q of exam.qs) {
      const t = ticks[q.id] ?? []
      const s = t.filter(Boolean).length / q.keyPoints.length
      self[q.id] = s
      score += s
      max += 1
      await db.attempts.add({ questionId: q.id, workId: work.id, topic: q.topic, type: 'open', correct: null, score: s, answer: answers[q.id] ?? '', at: Date.now() })
    }
    await db.exams.add({ workId: work.id, title: `סימולציה: ${work.title}`, at: Date.now(), durationSec: Math.round((Math.min(now, exam.end) - exam.start) / 1000), questionIds: exam.qs.map((q) => q.id), answers, selfScores: self, autoScore: score, maxScore: max })
    setPhase('report')
  }

  return (
    <div className="fade-in">
      <div className="sticky top-16 z-10 mb-4 flex items-center justify-between rounded-2xl bg-ink px-5 py-3 text-white shadow-lg">
        <div className="font-bold">סימולציה · {work.title}</div>
        {phase === 'write' ? <div className={`flex items-center gap-2 font-mono text-xl font-bold ${left < 300000 ? 'text-orange-300' : ''}`}><Clock size={18} /> {mm}:{ss}</div> : <div className="text-sm">{phase === 'grade' ? 'שלב הבדיקה' : 'הדוח שלך'}</div>}
      </div>
      <div className="space-y-5">
        {exam.qs.map((q, n) => (
          <section key={q.id} className="card p-5">
            <div className="mb-1 text-sm font-semibold text-brand-600">שאלה {n + 1}</div>
            <p className="font-medium leading-7">{q.prompt}</p>
            <textarea className="input mt-3 min-h-52 leading-7" disabled={phase !== 'write'} value={answers[q.id] ?? ''} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} placeholder="התשובה שלך…" />
            {phase !== 'write' && (
              <div className="fade-in mt-3 rounded-xl bg-slate-50 p-4">
                <div className="mb-2 font-bold">מחוון (הערכה עצמית): סמן מה כתבת</div>
                {q.keyPoints.map((k, i) => (
                  <label key={i} className="flex items-start gap-2 py-0.5">
                    <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-600" disabled={phase === 'report'} checked={!!ticks[q.id]?.[i]} onChange={(e) => { const t = [...(ticks[q.id] ?? [])]; t[i] = e.target.checked; setTicks({ ...ticks, [q.id]: t }) }} />
                    {k}
                  </label>
                ))}
                <details className="mt-3"><summary className="cursor-pointer font-semibold text-emerald-800">תשובה לדוגמה</summary><p className="mt-2 leading-7">{q.modelAnswer}</p><Sources work={work} ids={q.sources} /></details>
                {phase === 'report' && <div className="mt-2 font-bold">ציון עצמי: {Math.round(((ticks[q.id] ?? []).filter(Boolean).length / q.keyPoints.length) * 100)}%</div>}
              </div>
            )}
          </section>
        ))}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        {phase === 'write' && <button className="btn-primary" onClick={() => setPhase('grade')}>הגשה</button>}
        {phase === 'grade' && <button className="btn-primary" onClick={finish}>סיים בדיקה וצור דוח</button>}
        {phase === 'report' && <button className="btn-primary" onClick={onDone}>חזרה</button>}
      </div>
    </div>
  )
}
