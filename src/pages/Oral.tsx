import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import { Dice5, Lightbulb, Mic, RotateCcw, Timer } from 'lucide-react'
import type { Work } from '../content/types'
import { db } from '../db/db'
import { useWorks } from '../lib/works'
import { concepts } from '../content/concepts'
import { gradeOnDevice, type GradeInput, type GradeResult } from '../lib/grade'
import { reader } from '../lib/tts'
import { Empty, ListenButton, PageHeader } from '../components/ui'
import { Recorder, type Recording } from '../components/Recorder'
import { GradeReport } from '../components/GradeReport'
import { liveSupported } from '../lib/stt'

interface Prompt { id: string; prompt: string; keyPoints: string[]; tips: string[]; seconds: number; modelAnswer?: string; work: Work; tag: string }

export default function Oral() {
  const works = useWorks()
  const [params] = useSearchParams()
  const workId = params.get('work')
  const prompts = useMemo<Prompt[]>(() => works.filter((w) => !workId || w.id === workId).flatMap((w) => [
    ...(w.extras?.oral ?? []).map((o) => ({ ...o, work: w, tag: 'שאלת בעל פה' })),
    ...w.questions.flatMap((q) => (q.type === 'open' ? [{ id: q.id, prompt: q.prompt, keyPoints: q.keyPoints, tips: q.guidance ?? [], seconds: 150, modelAnswer: q.modelAnswer, work: w, tag: q.exam ? 'שאלת בגרות' : 'שאלה פתוחה' }] : [])),
  ]), [works, workId])
  const history = useLiveQuery(() => db.attempts.where('type').equals('oral').reverse().sortBy('at'), [], [])
  const [cur, setCur] = useState<Prompt | null>(null)

  if (!prompts.length) return <Empty icon={<Mic />} title="אין עדיין שאלות בעל פה" />
  const random = () => { const p = prompts[Math.floor(Math.random() * prompts.length)]; setCur(p); reader.play(p.prompt, 'oral-q') }

  return (
    <div>
      <PageHeader icon={<Mic />} title="תרגול בעל פה" subtitle="הבוחן שואל, אתה עונה בקול, ומקבל ציון ומה להגיד יותר" />
      <AnimatePresence mode="wait">
        {cur ? (
          <motion.div key={cur.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Session p={cur} onBack={() => setCur(null)} onNext={random} />
          </motion.div>
        ) : (
          <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-5">
            <motion.button whileTap={{ scale: 0.97 }} onClick={random} className="shine flex w-full items-center gap-4 rounded-3xl bg-gradient-to-l from-violet-600 to-fuchsia-600 p-6 text-right text-white shadow-lg">
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-white/20"><Dice5 size={34} /></div>
              <div><div className="text-xl font-extrabold">שאלה אקראית מהבוחן</div><div className="text-white/85">כמו במבחן: שאלה מפתיעה, נקרא לך בקול</div></div>
            </motion.button>
            {!liveSupported() && <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">בדפדפן הזה אין זיהוי דיבור מובנה. ההקלטה תעבוד, ואת התשובה אפשר לתמלל עם שירות חיצוני (בהגדרות) או להקליד בקצרה. באייפון ב-Safari זה עובד.</p>}
            <div className="grid gap-3 md:grid-cols-2">
              {prompts.map((p, i) => (
                <motion.button key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.03 }} onClick={() => setCur(p)} className="card p-4 text-right transition hover:shadow-lg">
                  <div className="mb-1 flex items-center gap-2 text-xs"><span className={`chip ${p.tag === 'שאלת בגרות' ? 'bg-orange-50 text-orange-700' : p.tag === 'שאלת בעל פה' ? 'bg-violet-50 text-violet-700' : 'bg-sky-50 text-sky-700'}`}>{p.tag}</span><span className="text-muted">{p.work.title} · עד {Math.round(p.seconds / 60 * 10) / 10} דק׳</span></div>
                  <p className="font-semibold leading-7">{p.prompt}</p>
                </motion.button>
              ))}
            </div>
            {history.length > 0 && (
              <section className="card p-5">
                <h2 className="mb-3 font-bold">ההקלטות האחרונות שלי</h2>
                <ul className="space-y-1.5 text-sm">
                  {history.slice(0, 8).map((a) => { const p = prompts.find((x) => x.id === a.questionId); const sc = Math.round((a.score ?? 0) * 100); return (
                    <li key={a.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5">
                      <span className="line-clamp-1">{p?.prompt ?? a.questionId}</span>
                      <span className={`chip shrink-0 font-bold ${sc >= 80 ? 'bg-emerald-100 text-emerald-800' : sc >= 60 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'}`}>{sc}</span>
                    </li>
                  ) })}
                </ul>
              </section>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Session({ p, onBack, onNext }: { p: Prompt; onBack: () => void; onNext: () => void }) {
  const [rec, setRec] = useState<Recording | null>(null)
  const [text, setText] = useState('')
  const [audio, setAudio] = useState<string | null>(null)
  const [result, setResult] = useState<GradeResult | null>(null)
  const input: GradeInput = { prompt: p.prompt, keyPoints: p.keyPoints, modelAnswer: p.modelAnswer, answer: text, work: p.work, concepts, oral: { seconds: rec?.seconds ?? 0 }, audio: rec?.blob ?? undefined }
  const save = (r: GradeResult) => db.attempts.add({ questionId: p.id, workId: p.work.id, topic: 'בעל פה', type: 'oral', correct: null, score: r.score / 100, answer: text, at: Date.now() })
  const grade = () => { const r = gradeOnDevice(input); setResult(r); void save(r) }
  return (
    <section className="card p-5 md:p-6">
      <div className="mb-3 flex items-center justify-between">
        <span className="chip bg-violet-50 text-violet-700">{p.tag} · {p.work.title}</span>
        <span className="flex items-center gap-1 text-sm text-muted"><Timer size={15} /> עד {Math.round(p.seconds / 60 * 10) / 10} דקות</span>
      </div>
      <div className="flex items-start gap-3">
        <p className="flex-1 text-xl font-bold leading-9">{p.prompt}</p>
        <ListenButton label="" text={p.prompt} />
      </div>
      {p.tips.length > 0 && !result && (
        <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-950"><div className="mb-1 flex items-center gap-1.5 font-bold"><Lightbulb size={15} /> טיפ</div><ul className="list-disc pr-5">{p.tips.map((t) => <li key={t}>{t}</li>)}</ul></div>
      )}
      {!result && (
        <>
          <Recorder limit={p.seconds} onDone={(r) => { setRec(r); setText(r.text); if (r.blob?.size) setAudio(URL.createObjectURL(r.blob)) }} />
          {audio && <audio src={audio} controls className="mb-3 w-full" />}
          {rec && (
            <>
              <label className="text-xs font-semibold text-muted">מה שזוהה מהדיבור (אפשר לתקן)</label>
              <textarea className="input mt-1 min-h-28 leading-7" value={text} onChange={(e) => setText(e.target.value)} placeholder="אם הזיהוי לא עבד, כתוב בקצרה מה אמרת" />
              <button className="btn-primary mt-3 w-full" disabled={text.trim().length < 10 && !rec?.blob?.size} onClick={grade}>תן לי ציון</button>
            </>
          )}
        </>
      )}
      {result && <div className="mt-4"><GradeReport result={result} input={input} keyPoints={p.keyPoints} modelAnswer={p.modelAnswer} onAI={(r) => { setResult(r); void save(r) }} /></div>}
      <div className="mt-5 flex justify-between">
        <button className="btn-ghost" onClick={onBack}><RotateCcw size={15} /> לכל השאלות</button>
        {result && <button className="btn-primary" onClick={onNext}>שאלה אקראית נוספת</button>}
      </div>
    </section>
  )
}
