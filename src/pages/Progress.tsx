import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BarChart3, CalendarDays, Flame, Target, Trophy } from 'lucide-react'
import { db, getSetting } from '../db/db'
import { useWorks } from '../lib/works'
import { accuracy, SECTION_LABEL, SECTIONS, streak, studyPlan, topicStats, workProgress } from '../lib/stats'
import { Bar, Empty, PageHeader, Ring } from '../components/ui'

export default function Progress() {
  const works = useWorks()
  const attempts = useLiveQuery(() => db.attempts.toArray(), [], [])
  const visits = useLiveQuery(() => db.visits.toArray(), [], [])
  const exams = useLiveQuery(() => db.exams.orderBy('at').reverse().toArray(), [], [])
  const cfg = useLiveQuery(async () => ({ exam: await getSetting<string | null>('examDate', null), minutes: await getSetting('minutesPerDay', 30) }), [], { exam: null, minutes: 30 })
  const overall = works.length ? Math.round(works.reduce((a, w) => a + workProgress(w, visits, attempts), 0) / works.length) : 0
  const acc = accuracy(attempts)
  const topics = topicStats(attempts)
  const recent = [...visits].sort((a, b) => b.at - a.at).slice(0, 6)
  const plan = studyPlan(works, visits, attempts, cfg.exam, cfg.minutes)
  const last14 = [...Array(14)].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (13 - i))
    const key = d.toDateString()
    return { label: d.toLocaleDateString('he-IL', { day: 'numeric' }), n: attempts.filter((a) => new Date(a.at).toDateString() === key).length + visits.filter((v) => new Date(v.at).toDateString() === key).length }
  })
  const maxDay = Math.max(1, ...last14.map((d) => d.n))

  return (
    <div className="fade-in space-y-5">
      <PageHeader icon={<BarChart3 />} title="ההתקדמות שלי" subtitle="מחושב רק לפי מה שעשית בפועל במכשיר הזה" />
      <div className="grid gap-4 md:grid-cols-4">
        <div className="card flex items-center gap-4 p-5"><Ring value={overall} /><div><div className="text-sm text-muted">התקדמות כללית</div><div className="font-bold">{works.length} יצירות</div></div></div>
        <div className="card p-5"><div className="flex items-center gap-2 text-sm text-muted"><Flame size={16} className="text-orange-500" /> רצף ימים</div><div className="text-3xl font-black">{streak(attempts, visits)}</div></div>
        <div className="card p-5"><div className="flex items-center gap-2 text-sm text-muted"><Target size={16} className="text-emerald-600" /> דיוק בתרגולים</div><div className="text-3xl font-black">{acc === null ? '—' : `${acc}%`}</div><div className="text-xs text-muted">{attempts.length} תשובות</div></div>
        <div className="card p-5"><div className="flex items-center gap-2 text-sm text-muted"><Trophy size={16} className="text-amber-500" /> סימולציות</div><div className="text-3xl font-black">{exams.length}</div><div className="text-xs text-muted">{exams[0] ? `אחרונה: ${Math.round((exams[0].autoScore / exams[0].maxScore) * 100)}%` : 'עוד לא עשית'}</div></div>
      </div>

      <section className="card p-5">
        <h2 className="mb-4 font-bold">פעילות ב-14 הימים האחרונים</h2>
        <div className="flex h-32 items-end gap-1.5">
          {last14.map((d, i) => <div key={i} className="flex flex-1 flex-col items-center gap-1"><div className="w-full rounded-t-md bg-brand-500/80 transition-all" style={{ height: `${(d.n / maxDay) * 100}%`, minHeight: d.n ? 4 : 0 }} title={`${d.n} פעולות`} /><span className="text-[10px] text-muted">{d.label}</span></div>)}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-bold">לפי יצירה</h2>
          {works.map((w) => {
            const seen = new Set(visits.filter((v) => v.workId === w.id).map((v) => v.section))
            return (
              <div key={w.id} className="mb-4">
                <div className="mb-1 flex justify-between text-sm"><Link to={`/works/${w.id}`} className="font-semibold hover:text-brand-600">{w.title}</Link><span>{workProgress(w, visits, attempts)}%</span></div>
                <Bar value={workProgress(w, visits, attempts)} />
                <div className="mt-2 flex flex-wrap gap-1">{SECTIONS.map((s) => <Link key={s} to={`/works/${w.id}?tab=${s}`} className={`chip ${seen.has(s) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{seen.has(s) ? '✓ ' : ''}{SECTION_LABEL[s]}</Link>)}</div>
              </div>
            )
          })}
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-bold">נושאים חזקים וחלשים</h2>
          {topics.length ? (
            <ul className="space-y-2.5">
              {topics.map((t) => (
                <li key={t.topic}><div className="mb-1 flex justify-between text-sm"><span>{t.topic} <span className="text-xs text-muted">({t.n})</span></span><span className={t.pct < 60 ? 'font-bold text-rose-600' : t.pct >= 80 ? 'font-bold text-emerald-600' : ''}>{t.pct}%</span></div><Bar value={t.pct} color={t.pct < 60 ? 'bg-rose-500' : t.pct >= 80 ? 'bg-emerald-500' : 'bg-amber-500'} /></li>
              ))}
            </ul>
          ) : <Empty icon={<Target />} title="עוד אין נתונים">אחרי כמה תרגולים יופיעו כאן הנושאים שלך.</Empty>}
          {topics.some((t) => t.pct < 60) && <Link to="/practice?mode=weak" className="btn-soft mt-4 w-full">תרגול ממוקד בנקודות החלשות</Link>}
        </section>
      </div>

      <section className="card p-5">
        <h2 className="mb-3 font-bold">נלמד לאחרונה</h2>
        {recent.length ? <ul className="flex flex-wrap gap-2">{recent.map((v) => <li key={v.key}><Link to={`/works/${v.workId}?tab=${v.section}`} className="chip !px-3 !py-1.5 bg-slate-100 hover:bg-brand-50">{works.find((w) => w.id === v.workId)?.title} · {SECTION_LABEL[v.section]}</Link></li>)}</ul> : <p className="text-sm text-muted">עוד לא למדת כלום. זה הזמן להתחיל!</p>}
      </section>

      <section id="plan" className="card scroll-mt-24 p-5">
        <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><CalendarDays size={18} className="text-brand-600" /> תוכנית הלימודים האישית</h2><Link to="/settings#plan" className="text-sm text-brand-600">שינוי הגדרות</Link></div>
        <p className="mb-3 text-sm text-muted">{cfg.exam ? `עד הבגרות ב-${new Date(cfg.exam).toLocaleDateString('he-IL')}` : 'לא הוגדר תאריך בחינה. התוכנית מחושבת לשבועיים.'} · {cfg.minutes} דקות ביום</p>
        {plan.length ? (
          <ol className="grid gap-3 md:grid-cols-2">
            {plan.map((d, i) => (
              <li key={i} className="rounded-xl border border-slate-200/70 p-3">
                <div className="mb-1 text-sm font-bold">{i === 0 ? 'היום' : d.date}</div>
                <ul className="space-y-1 text-sm">{d.items.map((it, j) => <li key={j}><Link to={it.href} className="hover:text-brand-600">• {it.label}</Link></li>)}</ul>
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-muted">סיימת את כל החומר!</p>}
      </section>
    </div>
  )
}
