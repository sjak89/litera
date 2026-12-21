import { Link } from 'react-router-dom'
import { BookOpen, Drama, Feather, GraduationCap, Globe, Languages, ScrollText, Sparkles, Timer } from 'lucide-react'
import { GENRE_LABEL, type Genre } from '../content/types'
import { concepts } from '../content/concepts'
import { useWorks } from '../lib/works'
import { PageHeader } from '../components/ui'

const ICONS: Record<Genre, React.ReactNode> = { poetry: <Feather />, story: <ScrollText />, novel: <BookOpen />, drama: <Drama /> }

export default function Curriculum() {
  const works = useWorks()
  const qCount = works.reduce((a, w) => a + w.questions.filter((q) => q.type === 'open' && q.bagrut).length, 0)
  return (
    <div className="fade-in">
      <PageHeader icon={<GraduationCap />} title="תוכנית הלימודים" subtitle="מבנה הלימוד לבגרות בספרות. היצירות כאן הן אלה שיש עליהן חומר בספרייה שלך." />
      <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        רשימת יצירות החובה משתנה לפי שאלון, מגמה ושנה, ולכן היא לא מוזנת כאן מראש. יצירות נוספות יתווספו לפי החומר שתעלה. כדי לוודא מה נדרש ממך, בדוק מול המורה ומול תוכנית הלימודים הרשמית של משרד החינוך.
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {(Object.keys(GENRE_LABEL) as Genre[]).map((g) => {
          const list = works.filter((w) => w.genre === g)
          return (
            <div key={g} className="card p-5">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">{ICONS[g]}</div>
                <div className="flex-1">
                  <div className="font-bold">{GENRE_LABEL[g]}</div>
                  <div className="text-xs text-muted">{list.length ? `${list.length} יצירות` : 'אין עדיין חומר'}</div>
                </div>
                <Link to={`/works?genre=${g}`} className="text-sm font-medium text-brand-600">פתח</Link>
              </div>
              {list.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {list.map((w) => (
                    <li key={w.id}><Link to={`/works/${w.id}`} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm hover:bg-brand-50"><span className="font-medium">{w.title}</span><span className="text-muted">{w.author}</span></Link></li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
        <Card icon={<Languages />} title="ספרות עברית" sub={`${works.filter((w) => w.literature === 'hebrew').length} יצירות`} to="/works" />
        <Card icon={<Globe />} title="ספרות עולם" sub={`${works.filter((w) => w.literature === 'world').length} יצירות`} to="/works" />
        <Card icon={<Sparkles />} title="מושגים ספרותיים" sub={`${concepts.length} מושגים`} to="/concepts" />
        <Card icon={<Timer />} title="שאלות בגרות" sub={`${qCount} שאלות בסגנון בגרות`} to="/exam" />
      </div>
    </div>
  )
}

function Card({ icon, title, sub, to }: { icon: React.ReactNode; title: string; sub: string; to: string }) {
  return (
    <Link to={to} className="card flex items-center gap-3 p-5 hover:shadow-lg">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">{icon}</div>
      <div className="flex-1"><div className="font-bold">{title}</div><div className="text-xs text-muted">{sub}</div></div>
    </Link>
  )
}
