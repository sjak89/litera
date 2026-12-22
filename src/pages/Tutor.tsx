import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bot, Send, Sparkles, User } from 'lucide-react'
import { getAIConfig, getProvider, TUTOR_SYSTEM, type ChatMsg } from '../lib/ai'
import { search, type Hit } from '../lib/search'
import { useWorks } from '../lib/works'
import { ListenButton, OriginChip, PageHeader } from '../components/ui'

interface Turn { role: 'user' | 'assistant'; content: string; hits?: Hit[]; mode?: 'ai' | 'search'; error?: string }

const SUGGEST = ['תסכם לי את כל החומר שיש לי על בעל זבוב', 'מה המשמעות של הקונכייה?', 'תמצא לי את כל מה שיש על מוטיב האש', 'מה ההבדל בין ראלף לג\'ק?', 'למה סיימון נרצח?', 'מה זה דאוס אקס מכינה?']

export default function Tutor() {
  const works = useWorks()
  const [params] = useSearchParams()
  const [workId, setWorkId] = useState(params.get('work') ?? 'all')
  const cfg = useLiveQuery(getAIConfig)
  const provider = cfg ? getProvider(cfg) : null
  const [turns, setTurns] = useState<Turn[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => end.current?.scrollIntoView({ behavior: 'smooth' }), [turns])

  const ask = async (text: string) => {
    if (!text.trim() || busy) return
    setInput('')
    const history = [...turns, { role: 'user' as const, content: text }]
    setTurns(history)
    setBusy(true)
    const hits = await search(text, works, { workId: workId === 'all' ? undefined : workId, limit: 8 })
    if (!provider) {
      setTurns([...history, { role: 'assistant', content: hits.length ? 'הנה מה שמצאתי בחומרים שלך:' : 'לא מצאתי את זה בחומרים שלך. נסה לנסח אחרת, או להשתמש במילת מפתח (שם דמות, סמל או מושג).', hits, mode: 'search' }])
      setBusy(false)
      return
    }
    const context = hits.map((h, i) => `[${i + 1}] (${h.kind === 'upload' ? `קובץ שהעלה התלמיד: ${h.title}${h.location ? ', ' + h.location : ''}` : h.title}) ${h.snippet}`).join('\n')
    const msgs: ChatMsg[] = [
      ...history.slice(-8, -1).map((t) => ({ role: t.role, content: t.content })),
      { role: 'user', content: `${workId !== 'all' ? `ההקשר: היצירה "${works.find((w) => w.id === workId)?.title}".\n` : ''}קטעי מקור מהחומרים של התלמיד:\n${context || '(לא נמצאו קטעים רלוונטיים)'}\n\nהשאלה: ${text}` },
    ]
    try {
      const answer = await provider.chat(TUTOR_SYSTEM, msgs)
      setTurns([...history, { role: 'assistant', content: answer, hits, mode: 'ai' }])
    } catch (e) {
      setTurns([...history, { role: 'assistant', content: 'המורה ה-AI לא זמין כרגע. הנה מה שמצאתי בחומרים שלך:', hits, mode: 'search', error: e instanceof Error ? e.message : String(e) }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fade-in flex flex-col">
      <PageHeader icon={<Bot />} title="המורה האישי" subtitle={provider ? 'עונה לפי החומרים שלך, עם הפניה למקור' : 'מחפש תשובות בחומרים שלך ומראה מאיפה הן'}
        actions={<select className="input !w-auto" value={workId} onChange={(e) => setWorkId(e.target.value)}><option value="all">כל החומרים</option>{works.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}</select>} />
      {!provider && (
        <Link to="/settings#ai" className="shine mb-4 flex items-center gap-4 rounded-3xl bg-gradient-to-l from-orange-400 to-rose-500 p-5 text-white shadow-md">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/20"><Bot size={30} /></div>
          <div className="flex-1"><div className="text-lg font-extrabold">חבר AI למורה, בחינם</div><div className="text-sm text-white/90">כרגע המורה רק מחפש בחומרים שלך. עם Gemini (חינם) או Claude הוא יסביר, ישאל אותך שאלות ויבדוק תשובות. לוקח 3 דקות.</div></div>
        </Link>
      )}
      <div className="card flex min-h-[55vh] flex-col p-4">
        <div className="flex-1 space-y-4 overflow-y-auto">
          {turns.length === 0 && (
            <div className="py-6 text-center">
              <Sparkles className="mx-auto text-brand-500" />
              <p className="mt-2 font-semibold">על מה תרצה לדבר?</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">{SUGGEST.map((s) => <button key={s} onClick={() => ask(s)} className="chip !px-3 !py-1.5 !text-sm bg-brand-50 text-brand-700 hover:bg-brand-100">{s}</button>)}</div>
            </div>
          )}
          {turns.map((t, i) => (
            <div key={i} className={`flex gap-3 ${t.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${t.role === 'user' ? 'bg-slate-200' : 'bg-gradient-to-br from-teal-400 to-sky-500 text-white'}`}>{t.role === 'user' ? <User size={16} /> : <Bot size={16} />}</div>
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${t.role === 'user' ? 'bg-brand-600 text-white' : 'bg-slate-50'}`}>
                {t.mode === 'ai' && <div className="mb-1 flex items-center gap-2"><OriginChip origin="ai" /><ListenButton label="" text={t.content} /></div>}
                <p className="whitespace-pre-wrap leading-7">{t.content}</p>
                {t.error && <p className="mt-1 text-xs text-rose-700">{t.error}</p>}
                {t.hits && t.hits.length > 0 && (
                  <ol className="mt-3 space-y-2">
                    {t.hits.map((h, j) => (
                      <li key={h.id} className="rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200">
                        <div className="mb-1 flex flex-wrap items-center gap-1.5"><span className="font-bold text-brand-700">[{j + 1}]</span><Link to={h.href} className="font-semibold hover:text-brand-600">{h.title}</Link>{h.location && <span className="text-xs text-muted">{h.location}</span>}<OriginChip origin={h.origin} /></div>
                        <p className="leading-6 text-slate-700">{h.snippet}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          ))}
          {busy && <div className="text-sm text-muted">חושב…</div>}
          <div ref={end} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); void ask(input) }} className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
          <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="שאל שאלה על החומר…" />
          <button className="btn-primary" disabled={busy || !input.trim()}><Send size={16} /></button>
        </form>
      </div>
    </div>
  )
}
