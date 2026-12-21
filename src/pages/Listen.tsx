import { useEffect, useState } from 'react'
import { Gauge, Headphones, Pause, Play, Repeat, SkipBack, SkipForward, Square } from 'lucide-react'
import type { Work } from '../content/types'
import { useWorks } from '../lib/works'
import { reader } from '../lib/tts'
import { useReader } from '../components/useReader'
import { Empty, PageHeader } from '../components/ui'

function tracks(w: Work): { id: string; title: string; text: string[] }[] {
  return [
    { id: 'exam', title: 'סיכום למבחן', text: w.explanations.exam.map((b) => b.text) },
    { id: 'short', title: 'הסבר קצר', text: w.explanations.short.map((b) => b.text) },
    { id: 'simple', title: 'הסבר פשוט', text: w.explanations.simple.map((b) => b.text) },
    { id: 'plot', title: 'העלילה פרק אחר פרק', text: w.chapters.map((c) => `פרק ${c.n}. ${c.title}. ${c.summary}`) },
    { id: 'chars', title: 'הדמויות', text: w.characters.map((c) => `${c.name}. ${c.represents}. ${c.description.map((d) => d.text).join(' ')}`) },
    { id: 'motifs', title: 'סמלים ומוטיבים', text: w.motifs.map((m) => `${m.name}. ${m.meaning.map((d) => d.text).join(' ')}`) },
    { id: 'deep', title: 'ניתוח מעמיק', text: w.explanations.deep.map((b) => b.text) },
    { id: 'flash', title: 'כרטיסיות חזרה', text: w.flashcards.map((f) => `${f.front} ... ${f.back}`) },
    { id: 'qs', title: 'שאלות בגרות', text: w.questions.filter((q) => q.type === 'open').map((q) => q.prompt) },
  ]
}

export default function Listen() {
  const works = useWorks()
  const st = useReader()
  const [rate, setRate] = useState(1)
  const [active, setActive] = useState('')
  const [hasVoice, setHasVoice] = useState(true)
  useEffect(() => {
    if (!reader.supported) return
    const check = () => setHasVoice(!!reader.hebrewVoice())
    check()
    speechSynthesis.addEventListener?.('voiceschanged', check)
    return () => speechSynthesis.removeEventListener?.('voiceschanged', check)
  }, [])
  if (!reader.supported) return <Empty icon={<Headphones />} title="הדפדפן הזה לא תומך בהקראה" />
  return (
    <div className="fade-in">
      <PageHeader icon={<Headphones />} title="הקראות" subtitle="האזנה לסיכומים ולהסברים, עם מהירות מתכווננת, השהיה וחזרה" />
      {!hasVoice && <div className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">לא נמצא קול עברי במכשיר. באייפון: הגדרות ← נגישות ← תוכן מוקרא ← קולות ← עברית. ב-Windows: הגדרות ← זמן ושפה ← דיבור.</div>}
      <section className="card mb-5 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-ghost !p-2" onClick={() => reader.back()} disabled={!st.speaking}><SkipForward size={20} /></button>
          <button className="btn-primary !rounded-full !p-4" onClick={() => (st.speaking ? (st.paused ? reader.resume() : reader.pause()) : undefined)} disabled={!st.speaking}>{st.paused || !st.speaking ? <Play size={22} /> : <Pause size={22} />}</button>
          <button className="btn-ghost !p-2" onClick={() => reader.next()} disabled={!st.speaking}><SkipBack size={20} /></button>
          <button className="btn-ghost !p-2" onClick={() => reader.repeat()} disabled={!st.speaking} title="חזור על המשפט"><Repeat size={20} /></button>
          <button className="btn-ghost !p-2" onClick={() => reader.stop()} disabled={!st.speaking}><Square size={18} /></button>
          <div className="mr-auto flex items-center gap-2 text-sm"><Gauge size={17} /> מהירות
            {[0.75, 1, 1.25, 1.5].map((r) => <button key={r} onClick={() => { setRate(r); reader.setRate(r) }} className={`chip !px-2.5 !py-1 ${rate === r ? 'bg-brand-600 text-white' : 'bg-slate-100'}`}>{r}x</button>)}
          </div>
        </div>
        <p className="mt-4 min-h-14 rounded-xl bg-slate-50 p-3 text-lg leading-8">{st.speaking ? reader.current() : 'בחר מה לשמוע מהרשימה.'}</p>
        {st.speaking && <div className="mt-1 text-xs text-muted">משפט {st.index + 1} מתוך {st.total}</div>}
      </section>
      {works.map((w) => (
        <div key={w.id} className="mb-6">
          <h2 className="mb-3 text-lg font-bold">{w.title}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tracks(w).map((t) => (
              <button key={t.id} onClick={() => { setActive(w.id + t.id); reader.setRate(rate); reader.play(t.text) }} className={`card flex items-center gap-3 p-4 text-right transition hover:shadow-lg ${active === w.id + t.id && st.speaking ? 'ring-2 ring-brand-500' : ''}`}>
                <div className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 text-brand-600"><Play size={18} /></div>
                <div><div className="font-bold">{t.title}</div><div className="text-xs text-muted">{t.text.length} קטעים</div></div>
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="text-xs text-muted">ההקראה משתמשת במנוע הדיבור המובנה של המכשיר. היא עובדת בלי אינטרנט ובלי שירות חיצוני. באייפון ההקראה נעצרת כשהמסך ננעל.</p>
    </div>
  )
}
