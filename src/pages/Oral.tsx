import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, ChevronDown, ClipboardList, GraduationCap, Lightbulb, Loader2, Mic, Play, RotateCcw, Timer, Trophy } from 'lucide-react'
import type { Work } from '../content/types'
import { db } from '../db/db'
import { useWorks } from '../lib/works'
import { concepts } from '../content/concepts'
import { gradeLabel, gradeOnDevice, gradeWithAI, type GradeInput, type GradeResult } from '../lib/grade'
import { aiEnabled, getAIConfig } from '../lib/ai'
import { reader } from '../lib/tts'
import { Empty, ListenButton, PageHeader } from '../components/ui'
import { Recorder, type Recording } from '../components/Recorder'
import { GradeReport } from '../components/GradeReport'
import { liveSupported } from '../lib/stt'

// The oral exam is organised the way an examiner runs it: an opening question,
// then characters, symbols and concepts, themes and meaning, and a Bagrut-style question.
const SECTIONS = [
  { id: 'open', title: 'פתיחה: היצירה במשפטים', desc: 'הבוחן מתחיל בשאלה כללית. מראים שמכירים את העלילה ואת המסר.', color: 'from-sky-500 to-indigo-600', emoji: '📖' },
  { id: 'chars', title: 'דמויות', desc: 'מי הדמות, מה היא מייצגת, ואיך היא משתנה.', color: 'from-violet-500 to-fuchsia-600', emoji: '🧑‍🤝‍🧑' },
  { id: 'symbols', title: 'סמלים ומושגים', desc: 'סמל, משמעותו, והתפתחותו לאורך הרומן. מושגים ספרותיים.', color: 'from-amber-500 to-orange-600', emoji: '🐚' },
  { id: 'themes', title: 'נושאים ומשמעות', desc: 'מה הרומן אומר על האדם והחברה, וחיבור לימינו.', color: 'from-emerald-500 to-teal-600', emoji: '💭' },
  { id: 'bagrut', title: 'שאלות בגרות', desc: 'שאלות מתוך מבחני בגרות אמיתיים, לענות עליהן בעל פה.', color: 'from-rose-500 to-pink-600', emoji: '🎓' },
] as const
type SectionId = (typeof SECTIONS)[number]['id']

const ORAL_SECTION: Record<string, SectionId> = { 'oral-1': 'open', 'oral-2': 'chars', 'oral-4': 'chars', 'oral-3': 'symbols', 'oral-6': 'symbols', 'oral-5': 'themes', 'oral-7': 'themes', 'oral-8': 'themes' }
const TOPIC_SECTION: Record<string, SectionId> = { 'עלילה': 'open', 'דמויות': 'chars', 'סמלים': 'symbols', 'מושגים': 'symbols', 'בגרות': 'bagrut' }

interface Prompt { id: string; prompt: string; keyPoints: string[]; tips: string[]; seconds: number; modelAnswer?: string; work: Work; section: SectionId; examName?: string }

const minutes = (s: number) => `${Math.round((s / 60) * 10) / 10} דק׳`
const scoreCls = (s: number) => (s >= 80 ? 'bg-emerald-100 text-emerald-800' : s >= 60 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800')

export default function Oral() {
  const works = useWorks()
  const [params] = useSearchParams()
  const workId = params.get('work')
  const prompts = useMemo<Prompt[]>(() => works.filter((w) => !workId || w.id === workId).flatMap((w) => [
    ...(w.extras?.oral ?? []).map((o) => ({ ...o, work: w, section: ORAL_SECTION[o.id] ?? 'themes' })),
    ...w.questions.flatMap((q) => (q.type === 'open' ? [{ id: q.id, prompt: q.prompt, keyPoints: q.keyPoints, tips: q.guidance ?? [], seconds: q.exam ? 180 : 150, modelAnswer: q.modelAnswer, work: w, section: (q.exam ? 'bagrut' : TOPIC_SECTION[q.topic] ?? 'themes') as SectionId, examName: q.exam?.name }] : [])),
  ]), [works, workId])
  const history = useLiveQuery(() => db.attempts.where('type').equals('oral').toArray(), [], [])
  const best = useMemo(() => {
    const m = new Map<string, number>()
    history.forEach((a) => m.set(a.questionId, Math.max(m.get(a.questionId) ?? 0, Math.round((a.score ?? 0) * 100))))
    return m
  }, [history])
  const [mode, setMode] = useState<{ kind: 'list' } | { kind: 'one'; p: Prompt } | { kind: 'exam'; qs: Prompt[] }>({ kind: 'list' })
  const [open, setOpen] = useState<SectionId | null>('open')

  if (!prompts.length) return <Empty icon={<Mic />} title="אין עדיין שאלות בעל פה" />

  const startExam = () => {
    const pick = (id: SectionId) => { const list = prompts.filter((p) => p.section === id); return list[Math.floor(Math.random() * list.length)] }
    const qs = SECTIONS.map((s) => pick(s.id)).filter(Boolean)
    setMode({ kind: 'exam', qs })
    if (qs[0]) reader.play(qs[0].prompt, 'oral-exam')
  }

  return (
    <div>
      <PageHeader icon={<Mic />} title="בחינה בעל פה" subtitle="שאלות מסודרות לפי חלקי הבחינה. עונים בקול ומקבלים ציון ומה להגיד יותר." />
      <AnimatePresence mode="wait">
        {mode.kind === 'exam' ? (
          <motion.div key="exam" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <OralExam qs={mode.qs} onExit={() => setMode({ kind: 'list' })} />
          </motion.div>
        ) : mode.kind === 'one' ? (
          <motion.div key={mode.p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Session p={mode.p} onBack={() => setMode({ kind: 'list' })} />
          </motion.div>
        ) : (
          <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-5">
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-violet-700 via-fuchsia-600 to-rose-500 p-6 text-white shadow-lg">
              <div className="absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
              <div className="relative">
                <div className="flex items-center gap-2 text-sm font-semibold text-white/85"><GraduationCap size={18} /> סימולציה של בחינה בעל פה</div>
                <h2 className="mt-1 text-2xl font-black">5 שאלות, כמו מול הבוחן</h2>
                <ol className="mt-3 grid gap-1 text-sm text-white/90 sm:grid-cols-2">
                  {SECTIONS.map((s, i) => <li key={s.id}>{i + 1}. {s.emoji} {s.title.split(':')[0]}</li>)}
                </ol>
                <p className="mt-3 text-sm text-white/80">הבוחן מקריא כל שאלה, אתה עונה בקול, וממשיכים. בסוף מקבלים ציון לכל שאלה וציון כללי.</p>
                <motion.button whileTap={{ scale: 0.97 }} onClick={startExam} className="btn mt-4 bg-white text-violet-700 hover:bg-white/90"><Play size={16} /> התחל בחינה</motion.button>
              </div>
            </section>

            {!liveSupported() && <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">בדפדפן הזה אין זיהוי דיבור מובנה. ההקלטה עדיין עובדת, ואם חיברת את Gemini הוא מקשיב להקלטה עצמה.</p>}

            <section>
              <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold"><ClipboardList size={20} className="text-brand-600" /> תרגול לפי חלקי הבחינה</h2>
              <div className="space-y-3">
                {SECTIONS.map((s) => {
                  const list = prompts.filter((p) => p.section === s.id)
                  if (!list.length) return null
                  const done = list.filter((p) => best.has(p.id)).length
                  const isOpen = open === s.id
                  return (
                    <div key={s.id} className="card overflow-hidden">
                      <button onClick={() => setOpen(isOpen ? null : s.id)} className="flex w-full items-center gap-3 p-4 text-right">
                        <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${s.color} text-2xl`}>{s.emoji}</div>
                        <div className="min-w-0 flex-1">
                          <div className="font-extrabold">{s.title}</div>
                          <div className="text-xs text-muted">{s.desc}</div>
                        </div>
                        <span className="chip shrink-0 bg-slate-100 text-slate-600">{done}/{list.length}</span>
                        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition ${isOpen ? 'rotate-180' : ''}`} />
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.ul initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden border-t border-slate-100">
                            {list.map((p, i) => (
                              <li key={p.id}>
                                <button onClick={() => setMode({ kind: 'one', p })} className="flex w-full items-start gap-3 px-4 py-3 text-right hover:bg-slate-50">
                                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">{i + 1}</span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block font-semibold leading-7">{p.prompt}</span>
                                    <span className="text-xs text-muted">עד {minutes(p.seconds)}{p.examName ? ` · ${p.examName}` : ''}</span>
                                  </span>
                                  {best.has(p.id) ? <span className={`chip shrink-0 font-bold ${scoreCls(best.get(p.id)!)}`}>{best.get(p.id)}</span> : <Mic size={17} className="mt-1 shrink-0 text-slate-300" />}
                                </button>
                              </li>
                            ))}
                          </motion.ul>
                        )}
                      </AnimatePresence>
                    </div>
                  )
                })}
              </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const inputFor = (p: Prompt, text: string, rec: Recording | null): GradeInput => ({ prompt: p.prompt, keyPoints: p.keyPoints, modelAnswer: p.modelAnswer, answer: text, work: p.work, concepts, oral: { seconds: rec?.seconds ?? 0 }, audio: rec?.blob ?? undefined })
const saveAttempt = (p: Prompt, r: GradeResult, text: string) => db.attempts.add({ questionId: p.id, workId: p.work.id, topic: 'בעל פה', type: 'oral', correct: null, score: r.score / 100, answer: text, at: Date.now() })

function QuestionCard({ p, n, total }: { p: Prompt; n?: number; total?: number }) {
  const s = SECTIONS.find((x) => x.id === p.section)!
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className={`chip bg-gradient-to-l ${s.color} text-white`}>{s.emoji} {n ? `שאלה ${n} מתוך ${total} · ` : ''}{s.title.split(':')[0]}</span>
        <span className="flex items-center gap-1 text-sm text-muted"><Timer size={15} /> עד {minutes(p.seconds)}</span>
      </div>
      <div className="flex items-start gap-3">
        <p className="flex-1 text-xl font-bold leading-9">{p.prompt}</p>
        <ListenButton label="" text={p.prompt} />
      </div>
    </>
  )
}

/** Practice one question, with tips and immediate feedback. */
function Session({ p, onBack }: { p: Prompt; onBack: () => void }) {
  const [rec, setRec] = useState<Recording | null>(null)
  const [text, setText] = useState('')
  const [audio, setAudio] = useState<string | null>(null)
  const [result, setResult] = useState<GradeResult | null>(null)
  const input = inputFor(p, text, rec)
  const grade = () => { const r = gradeOnDevice(input); setResult(r); void saveAttempt(p, r, text) }
  return (
    <section className="card p-5 md:p-6">
      <QuestionCard p={p} />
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
      {result && <div className="mt-4"><GradeReport result={result} input={input} keyPoints={p.keyPoints} modelAnswer={p.modelAnswer} onAI={(r) => { setResult(r); void saveAttempt(p, r, text) }} /></div>}
      <div className="mt-5 flex justify-between">
        <button className="btn-ghost" onClick={onBack}><RotateCcw size={15} /> לכל השאלות</button>
        {result && <button className="btn-soft" onClick={() => { setResult(null); setRec(null); setText(''); setAudio(null) }}>לנסות שוב</button>}
      </div>
    </section>
  )
}

interface Answered { p: Prompt; input: GradeInput; text: string; result: GradeResult | null; error?: string }

/** A full mock oral exam: five questions in order, feedback at the end like a real examiner. */
function OralExam({ qs, onExit }: { qs: Prompt[]; onExit: () => void }) {
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Answered[]>([])
  const [rec, setRec] = useState<Recording | null>(null)
  const [text, setText] = useState('')
  const [shown, setShown] = useState<number | null>(null)
  const finished = i >= qs.length
  const p = qs[Math.min(i, qs.length - 1)]

  const next = async () => {
    const input = inputFor(p, text, rec)
    const idx = answers.length
    const base = gradeOnDevice(input)
    setAnswers((a) => [...a, { p, input, text, result: null }])
    setRec(null); setText(''); setI(i + 1)
    if (i + 1 < qs.length) reader.play(qs[i + 1].prompt, 'oral-exam')
    // Grade in the background while the student goes on to the next question.
    const cfg = await getAIConfig()
    let r = base
    let error: string | undefined
    if (aiEnabled(cfg)) { try { r = await gradeWithAI(cfg, input) } catch (e) { error = e instanceof Error ? e.message : String(e) } }
    void saveAttempt(p, r, text)
    setAnswers((a) => a.map((x, j) => (j === idx ? { ...x, result: r, error } : x)))
  }

  if (finished) {
    const graded = answers.filter((a) => a.result)
    const pending = answers.length - graded.length
    const avg = graded.length ? Math.round(graded.reduce((s, a) => s + a.result!.score, 0) / graded.length) : 0
    return (
      <section className="space-y-4">
        <div className="card overflow-hidden">
          <div className="bg-gradient-to-l from-violet-700 to-fuchsia-600 p-6 text-center text-white">
            <Trophy className="mx-auto" size={34} />
            <div className="mt-1 text-sm font-semibold text-white/85">סיימת את הבחינה!</div>
            {pending ? (
              <div className="mt-2 flex items-center justify-center gap-2 text-lg font-bold"><Loader2 className="animate-spin" size={20} /> בודק את התשובות… ({graded.length}/{answers.length})</div>
            ) : (
              <>
                <div className="mt-1 text-6xl font-black">{avg}</div>
                <div className="font-bold">{gradeLabel(avg)}</div>
              </>
            )}
            <p className="mt-2 text-xs text-white/75">הערכה משוערת, לא ציון בגרות רשמי.</p>
          </div>
          <ul className="divide-y divide-slate-100">
            {answers.map((a, j) => {
              const s = SECTIONS.find((x) => x.id === a.p.section)!
              return (
                <li key={j}>
                  <button className="flex w-full items-center gap-3 p-4 text-right hover:bg-slate-50" onClick={() => setShown(shown === j ? null : j)} disabled={!a.result}>
                    <span className="text-2xl">{s.emoji}</span>
                    <span className="min-w-0 flex-1"><span className="block text-xs text-muted">{s.title.split(':')[0]}</span><span className="line-clamp-2 font-semibold">{a.p.prompt}</span></span>
                    {a.result ? <span className={`chip shrink-0 font-bold ${scoreCls(a.result.score)}`}>{a.result.score}</span> : <Loader2 size={18} className="shrink-0 animate-spin text-slate-400" />}
                  </button>
                  {shown === j && a.result && (
                    <div className="px-4 pb-4">
                      {a.error && <p className="mb-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-900">הבדיקה המדויקת לא הצליחה ({a.error}). מוצגת הערכה מהמכשיר.</p>}
                      <GradeReport result={a.result} input={a.input} keyPoints={a.p.keyPoints} modelAnswer={a.p.modelAnswer} onAI={(r) => setAnswers((x) => x.map((y, k) => (k === j ? { ...y, result: r } : y)))} />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
        <div className="flex justify-between">
          <button className="btn-ghost" onClick={onExit}><RotateCcw size={15} /> חזרה</button>
        </div>
      </section>
    )
  }

  return (
    <section className="card p-5 md:p-6">
      <div className="mb-4 flex gap-1.5">
        {qs.map((_, j) => <div key={j} className={`h-2 flex-1 rounded-full ${j < i ? 'bg-emerald-500' : j === i ? 'bg-violet-500' : 'bg-slate-200'}`} />)}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
          <QuestionCard p={p} n={i + 1} total={qs.length} />
          <Recorder key={i} limit={p.seconds} onDone={(r) => { setRec(r); setText(r.text) }} />
          {rec && (
            <>
              <label className="text-xs font-semibold text-muted">מה שזוהה מהדיבור (אפשר לתקן)</label>
              <textarea className="input mt-1 min-h-24 leading-7" value={text} onChange={(e) => setText(e.target.value)} placeholder="אם הזיהוי לא עבד, כתוב בקצרה מה אמרת" />
              <button className="btn-primary mt-3 w-full" disabled={text.trim().length < 10 && !rec.blob?.size} onClick={() => void next()}>
                {i + 1 < qs.length ? <>לשאלה הבאה <CheckCircle2 size={16} /></> : <>סיום הבחינה <Trophy size={16} /></>}
              </button>
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <button className="btn-ghost mt-4 text-sm" onClick={() => confirm('לצאת מהבחינה? התשובות שכבר נתת יישמרו.') && onExit()}>יציאה מהבחינה</button>
    </section>
  )
}
