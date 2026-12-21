import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { ArrowLeft, Bot, Mic, CalendarDays, FileStack, Flame, Headphones, PenLine, Target, Timer, Upload } from 'lucide-react'
import { db, getSetting } from '../db/db'
import { useWorks } from '../lib/works'
import { accuracy, SECTION_LABEL, SECTIONS, streak, studyPlan, weakQuestionIds, workProgress } from '../lib/stats'
import { Bar } from '../components/ui'
import { GENRE_LABEL } from '../content/types'
import { IslandScene } from '../components/art/lotf'

export default function Home() {
  const works = useWorks()
  const attempts = useLiveQuery(() => db.attempts.toArray(), [], [])
  const visits = useLiveQuery(() => db.visits.toArray(), [], [])
  const fileCount = useLiveQuery(() => db.files.count(), [], 0)
  const plan = useLiveQuery(async () => ({ exam: await getSetting<string | null>('examDate', null), minutes: await getSetting('minutesPerDay', 30), goal: await getSetting('dailyGoal', 10) }), [], { exam: null, minutes: 30, goal: 10 })

  const lastBackup = useLiveQuery(() => getSetting<number | null>('lastBackupAt', null), [], null)
  const needsBackup = fileCount + attempts.length > 0 && (!lastBackup || Date.now() - lastBackup > 14 * 864e5)

  const s = streak(attempts, visits)
  const acc = accuracy(attempts)
  const todayCount = attempts.filter((a) => new Date(a.at).toDateString() === new Date().toDateString()).length
  const today = studyPlan(works, visits, attempts, plan.exam, plan.minutes)[0]
  const weak = weakQuestionIds(attempts).length
  const daysLeft = plan.exam ? Math.ceil((new Date(plan.exam).getTime() - Date.now()) / 864e5) : null
  const lastVisit = [...visits].sort((a, b) => b.at - a.at)[0]
  const lastWork = works.find((w) => w.id === lastVisit?.workId)

  // Daily challenge: the same question for the whole day.
  const allQ = works.flatMap((w) => w.questions.filter((q) => q.type !== 'open').map((q) => ({ q, w })))
  const dayIndex = Math.floor(Date.now() / 864e5)
  const challenge = allQ.length ? allQ[dayIndex % allQ.length] : null

  return (
    <div className="fade-in space-y-6">
      {needsBackup && (
        <Link to="/settings#backup" className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>{lastBackup ? 'עברו יותר משבועיים מהגיבוי האחרון.' : 'עוד לא גיבית את החומרים וההתקדמות.'} כדאי לגבות כדי לא לאבד כלום.</span>
          <span className="shrink-0 font-semibold">לגיבוי ←</span>
        </Link>
      )}
      {/* hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-brand-600 via-violet-600 to-fuchsia-600 p-6 text-white shadow-lg md:p-8">
        <div className="absolute -left-10 -top-10 h-48 w-48 rounded-full bg-white/10" />
        <div className="absolute -bottom-16 left-24 h-40 w-40 rounded-full bg-orange-400/30" />
        <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[48%] md:block" style={{ WebkitMaskImage: 'linear-gradient(to left, transparent, black 45%)', maskImage: 'linear-gradient(to left, transparent, black 45%)' }}><IslandScene className="h-full w-full opacity-80" /></div>
        <div className="relative">
          <p className="text-sm font-medium text-white/80">{new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="mt-1 text-3xl font-black md:text-4xl">שלום! מה לומדים היום?</h1>
          <p className="mt-2 max-w-xl text-white/85">
            {daysLeft !== null && daysLeft >= 0 ? `נשארו ${daysLeft} ימים לבגרות. ` : ''}
            {lastWork ? `בפעם האחרונה למדת את "${lastWork.title}" (${SECTION_LABEL[lastVisit!.section] ?? ''}).` : 'כדאי להתחיל מהיצירה הראשונה בספרייה.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to={lastWork ? `/works/${lastWork.id}?tab=${nextSection(lastWork.id, visits)}` : `/works/${works[0]?.id}`} className="btn bg-white text-brand-700 hover:bg-white/90">
              המשך ללמוד <ArrowLeft size={16} />
            </Link>
            <Link to="/practice" className="btn bg-white/15 text-white hover:bg-white/25"><PenLine size={16} /> תרגול מהיר</Link>
            <Link to="/oral" className="btn bg-white/15 text-white hover:bg-white/25"><Mic size={16} /> תרגול בעל פה</Link>
          </div>
        </div>
      </section>

      {/* stats */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={<Flame className="text-orange-500" />} label="רצף ימים" value={s ? `${s}` : '0'} hint={s ? 'כל הכבוד, אל תשבור את הרצף' : 'תלמד היום כדי להתחיל רצף'} />
        <Stat icon={<Target className="text-brand-600" />} label="היעד היומי" value={`${todayCount}/${plan.goal}`} hint="שאלות שענית היום" bar={(todayCount / plan.goal) * 100} />
        <Stat icon={<PenLine className="text-emerald-600" />} label="דיוק בתרגולים" value={acc === null ? '—' : `${acc}%`} hint={acc === null ? 'עוד לא תרגלת' : `${attempts.length} תשובות`} />
        <Stat icon={<FileStack className="text-sky-600" />} label="החומרים שלי" value={`${fileCount}`} hint="קבצים שהעלית למכשיר" />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* today's plan */}
        <section className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold"><CalendarDays size={19} className="text-brand-600" /> התוכנית להיום</h2>
            <Link to="/progress#plan" className="text-sm font-medium text-brand-600">כל התוכנית</Link>
          </div>
          {today ? (
            <ul className="space-y-2">
              {today.items.map((it, i) => (
                <li key={i}>
                  <Link to={it.href} className="flex items-center justify-between rounded-xl border border-slate-200/70 px-4 py-3 transition hover:border-brand-500 hover:bg-brand-50/40">
                    <span className="font-medium">{it.label}</span>
                    <ArrowLeft size={16} className="text-slate-400" />
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/listen" className="flex items-center justify-between rounded-xl border border-dashed border-slate-300 px-4 py-3 text-slate-600 hover:border-brand-500">
                  <span className="flex items-center gap-2"><Headphones size={16} /> פעילות האזנה: סיכום למבחן בהקראה</span>
                  <ArrowLeft size={16} className="text-slate-400" />
                </Link>
              </li>
            </ul>
          ) : (
            <p className="text-sm text-muted">עברת על כל החומר! אפשר לעשות סימולציית בגרות.</p>
          )}
          {!plan.exam && <p className="mt-3 text-xs text-muted">רוצה תוכנית לפי מועד הבגרות? <Link to="/settings" className="font-medium text-brand-600">הגדר תאריך בחינה</Link></p>}
        </section>

        {/* daily challenge */}
        <section className="card p-5">
          <h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><Timer size={19} className="text-orange-500" /> האתגר היומי</h2>
          {challenge ? (
            <>
              <p className="text-xs text-muted">{challenge.w.title} · {challenge.q.topic}</p>
              <p className="mt-3 font-medium leading-7">{challenge.q.prompt}</p>
              <Link to={`/practice?q=${challenge.q.id}`} className="btn-primary mt-4 w-full">לפתור עכשיו</Link>
            </>
          ) : (
            <p className="text-sm text-muted">אין עדיין שאלות.</p>
          )}
          {weak > 0 && (
            <Link to="/practice?mode=weak" className="mt-3 block rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {weak} שאלות שטעית בהן מחכות לחזרה
            </Link>
          )}
        </section>
      </div>

      {/* works */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">היצירות שלי</h2>
          <Link to="/works" className="text-sm font-medium text-brand-600">לכל היצירות</Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {works.map((w) => {
            const p = workProgress(w, visits, attempts)
            return (
              <Link key={w.id} to={`/works/${w.id}`} className="card group flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className={`grid h-20 w-16 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${w.coverColor} font-serif text-lg font-bold text-white shadow`}>{w.title.split(' ')[0]}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-muted">{GENRE_LABEL[w.genre]} · {w.author}</div>
                  <div className="text-lg font-bold">{w.title}</div>
                  <div className="mt-2 flex items-center gap-2"><Bar value={p} /><span className="text-xs font-semibold text-slate-500">{p}%</span></div>
                </div>
              </Link>
            )
          })}
          <Link to="/materials" className="card flex items-center gap-4 border-dashed p-4 text-slate-500 hover:text-brand-600">
            <div className="grid h-20 w-16 place-items-center rounded-xl bg-slate-100"><Upload /></div>
            <div><div className="font-bold">הוספת חומר חדש</div><div className="text-sm">סיכומים, מצגות, צילומי מחברת…</div></div>
          </Link>
        </div>
      </section>

      <Link to="/tutor" className="card flex items-center gap-4 p-5 hover:shadow-lg">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-teal-400 to-sky-500 text-white"><Bot /></div>
        <div className="flex-1"><div className="font-bold">המורה האישי</div><div className="text-sm text-muted">שאל שאלה על החומר, וקבל תשובה עם הפניה למקור</div></div>
        <ArrowLeft className="text-slate-400" />
      </Link>
    </div>
  )
}

function nextSection(workId: string, visits: { workId: string; section: string }[]) {
  const seen = new Set(visits.filter((v) => v.workId === workId).map((v) => v.section))
  return SECTIONS.find((s) => !seen.has(s)) ?? 'overview'
}

function Stat({ icon, label, value, hint, bar }: { icon: React.ReactNode; label: string; value: string; hint: string; bar?: number }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-sm font-medium text-muted">{icon}{label}</div>
      <div className="mt-1 text-2xl font-black">{value}</div>
      {bar !== undefined && <div className="mt-1.5"><Bar value={bar} color="bg-brand-500" /></div>}
      <div className="mt-1 text-xs text-muted">{hint}</div>
    </div>
  )
}
