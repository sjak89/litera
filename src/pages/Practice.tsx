import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import confetti from 'canvas-confetti'
import { CheckCircle2, ExternalLink, Flame, Keyboard, Mic, PenLine, RotateCcw, XCircle } from 'lucide-react'
import type { Question, Work } from '../content/types'
import { db, getSetting } from '../db/db'
import { useWorks } from '../lib/works'
import { weakQuestionIds } from '../lib/stats'
import { gradeOnDevice, type GradeInput, type GradeResult } from '../lib/grade'
import { concepts } from '../content/concepts'
import { Empty, ListenButton, OriginChip, PageHeader, Sources } from '../components/ui'
import { Recorder } from '../components/Recorder'
import { GradeReport } from '../components/GradeReport'

const TYPE_LABEL = { mcq: 'אמריקאית', tf: 'נכון / לא נכון', open: 'שאלה פתוחה' }

export default function Practice() {
  const works = useWorks()
  const [params, setParams] = useSearchParams()
  const attempts = useLiveQuery(() => db.attempts.toArray(), [], [])
  const workId = params.get('work') ?? 'all'
  const mode = params.get('mode') ?? 'all'
  const single = params.get('q')
  const kind = params.get('type') // closed | open | exam | task
  const [type, setType] = useState<'all' | 'mcq' | 'tf' | 'open'>('all')
  const [streakN, setStreakN] = useState(0)
  const [topic, setTopic] = useState('all')

  const pool = useMemo(() => {
    let list = works.flatMap((w) => w.questions.map((q) => ({ q, w })))
    if (single) return list.filter((x) => x.q.id === single)
    if (workId !== 'all') list = list.filter((x) => x.w.id === workId)
    if (kind === 'closed') list = list.filter((x) => x.q.type !== 'open')
    if (kind === 'open') list = list.filter((x) => x.q.type === 'open' && !x.q.exam)
    if (kind === 'exam') list = list.filter((x) => x.q.type === 'open' && !!x.q.exam)
    if (type !== 'all') list = list.filter((x) => x.q.type === type)
    if (topic !== 'all') list = list.filter((x) => x.q.topic === topic)
    if (mode === 'weak') {
      const weak = new Set(weakQuestionIds(attempts))
      list = list.filter((x) => weak.has(x.q.id))
    }
    return list
    // attempts only matter for weak mode; recomputing on each answer would reshuffle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [works, workId, type, topic, mode, single, kind])

  const topics = [...new Set(works.flatMap((w) => w.questions.map((q) => q.topic)))]
  const [i, setI] = useState(0)
  useEffect(() => setI(0), [pool.length, workId, type, topic, mode, single, kind])
  const cur = pool[i % Math.max(pool.length, 1)]
  const taskWork = kind === 'task' ? works.find((w) => w.id === workId) : undefined
  if (taskWork?.extras?.task) return <TaskFeedback work={taskWork} />
  const KIND_TITLE: Record<string, string> = { closed: 'שאלות מהירות', open: 'שאלות פתוחות', exam: 'שאלות בגרות אמיתיות' }

  return (
    <div className="fade-in">
      <PageHeader icon={<PenLine />} title={mode === 'weak' ? 'חזרה על שאלות שטעית בהן' : (kind && KIND_TITLE[kind]) || 'תרגולים'} subtitle="אחרי כל תשובה: מה נכון, למה, מה חסר ומה לזכור. בשאלות פתוחות אפשר לענות בכתב או בקול ולקבל ציון." />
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
          <div className="mb-2 flex items-center justify-between text-sm text-muted">
            <span>שאלה {(i % pool.length) + 1} מתוך {pool.length}</span>
            <AnimatePresence>{streakN >= 2 && <motion.span key={streakN} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="chip bg-orange-100 font-bold text-orange-700"><Flame size={14} /> {streakN} ברצף!</motion.span>}</AnimatePresence>
          </div>
          <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-slate-200"><motion.div className="h-full bg-gradient-to-l from-brand-500 to-violet-500" animate={{ width: `${(((i % pool.length) + 1) / pool.length) * 100}%` }} /></div>
          <AnimatePresence mode="wait">
            <motion.div key={cur.q.id + i} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.25 }}>
              <QuestionCard q={cur.q} work={cur.w} onNext={() => setI(i + 1)} last={single !== null} onResult={(ok) => setStreakN((n) => (ok ? n + 1 : 0))} />
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </div>
  )
}

export function QuestionCard({ q, work, onNext, last, onResult }: { q: Question; work: Work; onNext: () => void; last?: boolean; onResult?: (correct: boolean) => void }) {
  const [picked, setPicked] = useState<number | boolean | null>(null)
  const [saved, setSaved] = useState(false)

  const choose = async (v: number | boolean) => {
    if (picked !== null) return
    setPicked(v)
    const correct = q.type === 'mcq' ? v === q.answer : q.type === 'tf' ? v === q.answer : null
    if (correct) { void confetti({ particleCount: 60, spread: 70, origin: { y: 0.75 }, scalar: 0.8 }); navigator.vibrate?.(30) } else navigator.vibrate?.([40, 60, 40])
    onResult?.(!!correct)
    await db.attempts.add({ questionId: q.id, workId: work.id, topic: q.topic, type: q.type, correct, answer: String(v), at: Date.now() })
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
      {q.type === 'open' && q.exam && <a href={q.exam.url} target="_blank" rel="noreferrer" className="mb-2 inline-flex items-center gap-1 rounded-xl bg-orange-50 px-3 py-1.5 text-sm font-semibold text-orange-800">📝 {q.exam.name} <ExternalLink size={13} /></a>}
      <p className="text-lg font-semibold leading-8">{q.prompt}</p>

      {q.type === 'mcq' && (
        <div className="mt-4 grid gap-2">
          {q.options.map((o, idx) => {
            const state = picked === null ? '' : idx === q.answer ? 'border-emerald-500 bg-emerald-50' : picked === idx ? 'border-rose-400 bg-rose-50' : 'opacity-60'
            return (
              <motion.button key={idx} whileTap={{ scale: 0.98 }} animate={picked !== null && picked === idx && idx !== q.answer ? { x: [0, -8, 8, -5, 5, 0] } : picked !== null && idx === q.answer ? { scale: [1, 1.03, 1] } : {}} transition={{ duration: 0.4 }} onClick={() => choose(idx)} className={`flex items-center gap-3 rounded-2xl border-2 border-slate-200 bg-white px-4 py-3.5 text-right transition hover:border-brand-500 ${state}`}>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-bold">{'אבגד'[idx]}</span>
                {o}
              </motion.button>
            )
          })}
        </div>
      )}
      {q.type === 'tf' && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {[true, false].map((v) => {
            const state = picked === null ? '' : v === q.answer ? 'border-emerald-500 bg-emerald-50' : picked === v ? 'border-rose-400 bg-rose-50' : 'opacity-60'
            return <motion.button whileTap={{ scale: 0.96 }} key={String(v)} onClick={() => choose(v)} className={`rounded-2xl border-2 border-slate-200 bg-white px-4 py-5 text-lg font-bold hover:border-brand-500 ${state}`}>{v ? '👍 נכון' : '👎 לא נכון'}</motion.button>
          })}
        </div>
      )}
      {(q.type === 'mcq' || q.type === 'tf') && picked !== null && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`mt-4 rounded-2xl p-4 ${picked === q.answer ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}>
          <div className="flex items-center gap-2 font-bold">{picked === q.answer ? <><CheckCircle2 size={18} /> נכון!</> : <><XCircle size={18} /> לא בדיוק</>}</div>
          <p className="mt-1 leading-7"><b>למה: </b>{q.explanation}</p>
          <Sources work={work} ids={q.sources} />
        </motion.div>
      )}

      {q.type === 'open' && <OpenAnswer q={q} work={work} onSaved={() => setSaved(true)} />}
      {(picked !== null || saved) && (
        <div className="mt-5 flex justify-between">
          {last ? <Link to="/practice" className="btn-ghost"><RotateCcw size={15} /> לכל התרגולים</Link> : <span />}
          {!last && <button className="btn-primary" onClick={onNext}>לשאלה הבאה</button>}
        </div>
      )}
    </section>
  )
}

type Open = Extract<Question, { type: 'open' }>

/** Answer an open question in writing or out loud, then get a grade. */
function OpenAnswer({ q, work, onSaved }: { q: Open; work: Work; onSaved: () => void }) {
  const [how, setHow] = useState<'write' | 'speak'>('write')
  const [answer, setAnswer] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [audio, setAudio] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | undefined>()
  const [result, setResult] = useState<GradeResult | null>(null)
  const input: GradeInput = { prompt: q.prompt, keyPoints: q.keyPoints, modelAnswer: q.modelAnswer, answer, work, concepts, oral: how === 'speak' ? { seconds } : undefined, audio: how === 'speak' ? blob : undefined }
  const submit = async () => {
    const r = gradeOnDevice(input)
    setResult(r)
    await save(r)
    onSaved()
  }
  const save = (r: GradeResult) => db.attempts.add({ questionId: q.id, workId: work.id, topic: q.topic, type: how === 'speak' ? 'oral' : 'open', correct: null, score: r.score / 100, answer, at: Date.now() })
  const words = answer.trim().split(/\s+/).filter(Boolean).length
  return (
    <div className="mt-4">
      {q.guidance && (
        <details className="mb-3 rounded-2xl bg-amber-50 p-3 text-sm">
          <summary className="cursor-pointer font-semibold text-amber-900">איך לגשת לשאלה</summary>
          <ul className="mt-2 list-disc space-y-1 pr-5">{q.guidance.map((g, i) => <li key={i}>{g}</li>)}</ul>
        </details>
      )}
      {!result && (
        <>
          <div className="mb-3 inline-flex rounded-2xl bg-slate-100 p-1">
            {([['write', 'בכתב', <Keyboard key="k" size={15} />], ['speak', 'בעל פה', <Mic key="m" size={15} />]] as const).map(([k, l, icon]) => (
              <button key={k} onClick={() => setHow(k)} className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${how === k ? 'bg-white shadow text-brand-700' : 'text-slate-600'}`}>{icon}{l}</button>
            ))}
          </div>
          {how === 'write' ? (
            <>
              <textarea className="input min-h-44 leading-7" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="כתוב כאן את התשובה שלך, כמו בבחינה…" />
              <div className="mt-1 flex justify-between text-xs text-muted"><span>{words} מילים</span>{q.minutes && <span>זמן מומלץ: {q.minutes} דקות</span>}</div>
            </>
          ) : (
            <>
              <Recorder limit={q.minutes ? Math.min(q.minutes * 20, 240) : 150} onDone={(r) => { setAnswer(r.text); setSeconds(r.seconds); setBlob(r.blob ?? undefined); if (r.blob?.size) setAudio(URL.createObjectURL(r.blob)) }} />
              {audio && <audio src={audio} controls className="mb-2 w-full" />}
              {(answer || audio) && <>
                <label className="text-xs font-semibold text-muted">התמלול (אפשר לתקן לפני הבדיקה)</label>
                <textarea className="input mt-1 min-h-28 leading-7" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="אם התמלול לא עבד, כתוב כאן בקצרה מה אמרת" />
              </>}
            </>
          )}
          <button className="btn-primary mt-3 w-full sm:w-auto" onClick={submit} disabled={answer.trim().length < 10 && !(how === 'speak' && blob?.size)}>בדוק את התשובה ותן ציון</button>
        </>
      )}
      {result && <GradeReport result={result} input={input} keyPoints={q.keyPoints} modelAnswer={q.modelAnswer} onAI={(r) => { setResult(r); void save(r) }} />}
    </div>
  )
}

/** Feedback on the final assignment's essay, using its rubric. */
function TaskFeedback({ work }: { work: Work }) {
  const task = work.extras!.task!
  const row = useLiveQuery(() => getSetting<Record<string, string>>(`task-table:${work.id}`, {}), [work.id])
  const [answer, setAnswer] = useState<string | null>(null)
  const [result, setResult] = useState<GradeResult | null>(null)
  const text = answer ?? row?.essay ?? ''
  const keyPoints = ['תיאור מדויק של האירוע או הדמות מהרומן', 'תיאור ברור של האירוע האקטואלי', 'דמיון בגורמים בין שני האירועים', 'הבדלים בין האירועים', 'תוצאות ומשמעויות בשני ההקשרים', 'מסקנה על טבע האדם והחברה', 'פרט, סמל או ציטוט מהרומן שמחזק את הטענה']
  const input: GradeInput = { prompt: `${task.title}. ${task.summary} קריטריונים: ${task.criteria.map((c) => `${c.name} ${c.weight}%`).join(', ')}`, keyPoints, answer: text, work, concepts }
  return (
    <div>
      <PageHeader icon={<PenLine />} title="משוב על המטלה המסכמת" subtitle={task.title} />
      <section className="card p-5">
        {!result ? (
          <>
            <textarea className="input min-h-64 leading-7" value={text} onChange={(e) => setAnswer(e.target.value)} placeholder="הדבק כאן את הניתוח שלך, או כתוב אותו בלשונית המטלה בעמוד היצירה" />
            <div className="mt-1 text-xs text-muted">{text.trim().split(/\s+/).filter(Boolean).length} מילים (נדרש כ-500)</div>
            <button className="btn-primary mt-3" onClick={() => setResult(gradeOnDevice(input))} disabled={text.trim().length < 30}>קבל משוב</button>
          </>
        ) : <GradeReport result={result} input={input} keyPoints={keyPoints} onAI={setResult} />}
        <Link to={`/works/${work.id}?tab=task`} className="btn-ghost mt-3"><RotateCcw size={15} /> חזרה למטלה</Link>
      </section>
    </div>
  )
}
