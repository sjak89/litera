import { IslandScene } from '../components/art/lotf'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Library } from 'lucide-react'
import { GENRE_LABEL, type Genre } from '../content/types'
import { db } from '../db/db'
import { useWorks } from '../lib/works'
import { workProgress } from '../lib/stats'
import { Bar, Empty, PageHeader } from '../components/ui'

export default function Works() {
  const [params, setParams] = useSearchParams()
  const genre = params.get('genre') as Genre | null
  const works = useWorks()
  const visits = useLiveQuery(() => db.visits.toArray(), [], [])
  const attempts = useLiveQuery(() => db.attempts.toArray(), [], [])
  const list = genre ? works.filter((w) => w.genre === genre) : works
  return (
    <div className="fade-in">
      <PageHeader icon={<Library />} title={genre ? GENRE_LABEL[genre] : 'יצירות ספרות'} subtitle="כל יצירה עם עמוד לימוד מלא: סיכום, דמויות, סמלים, ציטוטים ושאלות בגרות" />
      <div className="mb-5 flex flex-wrap gap-2">
        <button className={`chip !px-3 !py-1.5 !text-sm ${!genre ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`} onClick={() => setParams({})}>הכול</button>
        {(Object.keys(GENRE_LABEL) as Genre[]).map((g) => (
          <button key={g} className={`chip !px-3 !py-1.5 !text-sm ${genre === g ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`} onClick={() => setParams({ genre: g })}>
            {GENRE_LABEL[g]} ({works.filter((w) => w.genre === g).length})
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty icon={<BookOpen />} title={`עדיין אין יצירות ב${genre ? GENRE_LABEL[genre] : 'ספרייה'}`}>
          כשתעלה חומר על יצירה חדשה, אפשר ליצור לה עמוד ב<Link className="font-medium text-brand-600" to="/settings#works">הגדרות ← ניהול יצירות</Link>.
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((w) => {
            const p = workProgress(w, visits, attempts)
            return (
              <Link key={w.id} to={`/works/${w.id}`} className="card group overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className={`relative h-36 overflow-hidden bg-gradient-to-br ${w.coverColor} p-4 text-white`}>
                  {w.id === 'lord-of-the-flies' ? <IslandScene className="absolute inset-0 h-full w-full opacity-70 transition duration-500 group-hover:scale-105 group-hover:opacity-90 [mask-image:linear-gradient(to_right,black_15%,transparent_70%)]" /> : <div className="absolute -bottom-6 -left-6 h-24 w-24 rounded-full bg-white/10" />}
                  <div className="relative text-xs font-semibold text-white/80">{GENRE_LABEL[w.genre]} · {w.literature === 'world' ? 'ספרות עולם' : 'ספרות עברית'}</div>
                  <div className="relative mt-2 font-serif text-3xl font-bold">{w.title}</div>
                  <div className="relative text-sm text-white/85">{w.author}{w.year ? `, ${w.year}` : ''}</div>
                </div>
                <div className="p-4">
                  <p className="line-clamp-2 text-sm text-slate-600">{w.tagline}</p>
                  <div className="mt-3 flex items-center gap-2"><Bar value={p} /><span className="text-xs font-semibold text-slate-500">{p}%</span></div>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-xs text-muted">
                    <span className="chip bg-slate-100">{w.chapters.length} פרקים</span>
                    <span className="chip bg-slate-100">{w.questions.length} שאלות</span>
                    <span className="chip bg-slate-100">{w.sources.length} מקורות</span>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
