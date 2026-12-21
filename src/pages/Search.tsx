import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search as SearchIcon } from 'lucide-react'
import { search, type Hit } from '../lib/search'
import { useWorks } from '../lib/works'
import { Empty, OriginChip, PageHeader } from '../components/ui'

export default function Search() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const works = useWorks()
  const [hits, setHits] = useState<Hit[] | null>(null)
  const [input, setInput] = useState(q)
  useEffect(() => {
    setInput(q)
    if (!q) { setHits(null); return }
    void search(q, works, { limit: 50 }).then(setHits)
  }, [q, works])
  return (
    <div className="fade-in">
      <PageHeader icon={<SearchIcon />} title="חיפוש" subtitle="בעמודי הלימוד, במושגים ובכל הקבצים שהעלית" />
      <form onSubmit={(e) => { e.preventDefault(); setParams({ q: input }) }} className="mb-5 flex gap-2">
        <input className="input" autoFocus value={input} onChange={(e) => setInput(e.target.value)} placeholder="למשל: מוטיב האש, חזרזיר, אלגוריה…" />
        <button className="btn-primary">חפש</button>
      </form>
      {hits && hits.length === 0 && <Empty icon={<SearchIcon />} title="לא נמצא כלום">אין התאמות ל"{q}" בחומרים שלך.</Empty>}
      {hits && hits.length > 0 && (
        <ul className="space-y-2">
          {hits.map((h) => (
            <li key={h.id}>
              <Link to={h.href} className="card block p-4 hover:shadow-lg">
                <div className="flex flex-wrap items-center gap-2"><span className="font-bold">{h.title}</span>{h.location && <span className="text-xs text-muted">{h.location}</span>}<OriginChip origin={h.origin} /></div>
                <p className="mt-1 text-sm leading-6 text-slate-600">{h.snippet}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
