import { Link } from 'react-router-dom'
import { Clapperboard, ExternalLink } from 'lucide-react'
import { useWorks } from '../lib/works'
import { PageHeader } from '../components/ui'

export default function Videos() {
  const works = useWorks()
  return (
    <div className="fade-in">
      <PageHeader icon={<Clapperboard />} title="סרטוני למידה" subtitle="סרטונים מהחומרים ששיתפת, מסודרים לפי יצירה ונושא" />
      <p className="mb-5 text-sm text-muted">כרגע יש כאן רק סרטונים מהתיקייה ששלחת, כדי לא להפנות לסרטונים שלא נבדקו. הם נפתחים ב-Google Drive (ייתכן שתצטרך להתחבר).</p>
      {works.filter((w) => w.videos.length).map((w) => (
        <div key={w.id} className="mb-8">
          <h2 className="mb-3 text-lg font-bold"><Link to={`/works/${w.id}`} className="hover:text-brand-600">{w.title}</Link></h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {w.videos.map((v) => (
              <a key={v.id} href={v.url} target="_blank" rel="noreferrer" className="card group overflow-hidden hover:shadow-lg">
                <div className="grid h-28 place-items-center bg-gradient-to-br from-indigo-900 to-violet-700 text-white"><Clapperboard size={30} className="transition group-hover:scale-110" /></div>
                <div className="p-3"><div className="text-sm font-bold">{v.title}</div><div className="mt-1 flex items-center justify-between text-xs text-muted"><span className="chip bg-slate-100">{v.topic}</span><ExternalLink size={12} /></div></div>
              </a>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
