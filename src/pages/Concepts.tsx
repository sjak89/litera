import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { concepts } from '../content/concepts'
import { useWorks } from '../lib/works'
import { ListenButton, PageHeader } from '../components/ui'

export default function Concepts() {
  const works = useWorks()
  const [q, setQ] = useState('')
  const list = concepts.filter((c) => !q || c.term.includes(q) || c.short.includes(q))
  return (
    <div className="fade-in">
      <PageHeader icon={<Sparkles />} title="מושגים ספרותיים" subtitle="המושגים שמופיעים בחומרים שלך, עם הסבר ודוגמה מהיצירה" />
      <input className="input mb-5 max-w-sm" placeholder="חפש מושג…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid gap-4 md:grid-cols-2">
        {list.map((c) => (
          <section key={c.id} id={c.id} className="card scroll-mt-24 p-5">
            <div className="flex items-start justify-between gap-2"><h3 className="text-xl font-bold">{c.term}</h3><ListenButton label="" text={[c.term, c.short, c.detailed, c.example ?? '']} /></div>
            <p className="mt-1 font-medium text-brand-700">{c.short}</p>
            <p className="mt-2 leading-7 text-slate-700">{c.detailed}</p>
            {c.example && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm"><b>דוגמה: </b>{c.example}</p>}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {c.workIds.map((id) => { const w = works.find((x) => x.id === id); return w && <Link key={id} to={`/works/${id}`} className="chip bg-slate-100 text-slate-600 hover:bg-brand-50">{w.title}</Link> })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
