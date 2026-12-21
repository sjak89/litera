import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, BookOpen, Clapperboard, ExternalLink, FileText, Lightbulb, MapPin, Quote as QuoteIcon, RotateCw, StickyNote, Trash2, User } from 'lucide-react'
import { DOC_KIND_LABEL, GENRE_LABEL, ORIGIN_LABEL, type Block, type Origin, type Work } from '../content/types'
import { db, uid } from '../db/db'
import { setSourceOrigin, useSourceOrigin, useWork } from '../lib/works'
import { Blocks, Empty, ListenButton, OriginChip, Sources, Tabs } from '../components/ui'

type Tab = 'overview' | 'plot' | 'characters' | 'symbols' | 'themes' | 'quotes' | 'questions' | 'flashcards' | 'videos' | 'sources'

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'סקירה' },
  { id: 'plot', label: 'עלילה לפי פרקים' },
  { id: 'characters', label: 'דמויות' },
  { id: 'symbols', label: 'סמלים ומוטיבים' },
  { id: 'themes', label: 'נושאים ופרשנות' },
  { id: 'quotes', label: 'ציטוטים' },
  { id: 'questions', label: 'שאלות בגרות' },
  { id: 'flashcards', label: 'כרטיסיות' },
  { id: 'videos', label: 'סרטונים' },
  { id: 'sources', label: 'מקורות וחומרים' },
]

type Mode = 'short' | 'detailed' | 'simple' | 'exam' | 'deep'
const MODES: { id: Mode; label: string }[] = [
  { id: 'short', label: 'הסבר קצר' },
  { id: 'detailed', label: 'הסבר מפורט' },
  { id: 'simple', label: 'הסבר פשוט' },
  { id: 'exam', label: 'סיכום למבחן' },
  { id: 'deep', label: 'ניתוח מעמיק' },
]

const text = (bs: Block[]) => bs.map((b) => b.text)

export default function WorkPage() {
  const { id } = useParams()
  const work = useWork(id)
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'overview'

  useEffect(() => {
    if (work) void db.visits.put({ key: `${work.id}:${tab}`, workId: work.id, section: tab, at: Date.now() })
  }, [work, tab])

  if (!work) return <Empty icon={<BookOpen />} title="היצירה לא נמצאה" />

  return (
    <div className="fade-in">
      <div className={`relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br ${work.coverColor} p-6 text-white shadow-lg md:p-8`}>
        <div className="absolute -left-12 -top-12 h-52 w-52 rounded-full bg-white/10" />
        <div className="relative">
          <Link to="/works" className="text-sm text-white/80 hover:text-white">יצירות ספרות ←</Link>
          <div className="mt-2 text-sm font-semibold text-white/80">{GENRE_LABEL[work.genre]} · {work.literature === 'world' ? 'ספרות עולם' : 'ספרות עברית'}{work.originalTitle ? ` · ${work.originalTitle}` : ''}</div>
          <h1 className="mt-1 font-serif text-4xl font-bold md:text-5xl">{work.title}</h1>
          <div className="mt-1 text-white/90">{work.author}{work.year ? `, ${work.year}` : ''}</div>
          <p className="mt-3 max-w-2xl text-white/85">{work.tagline}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to={`/practice?work=${work.id}`} className="btn bg-white text-slate-800 hover:bg-white/90">תרגול על היצירה</Link>
            <Link to={`/exam?work=${work.id}`} className="btn bg-white/15 text-white hover:bg-white/25">סימולציית בגרות</Link>
            <Link to={`/tutor?work=${work.id}`} className="btn bg-white/15 text-white hover:bg-white/25">שאל את המורה</Link>
          </div>
        </div>
      </div>

      <Tabs tabs={TABS} value={tab} onChange={(t) => setParams({ tab: t })} />

      {tab === 'overview' && <Overview work={work} />}
      {tab === 'plot' && <Plot work={work} />}
      {tab === 'characters' && <Characters work={work} />}
      {tab === 'symbols' && <Symbols work={work} />}
      {tab === 'themes' && <Themes work={work} />}
      {tab === 'quotes' && <Quotes work={work} />}
      {tab === 'questions' && <BagrutQuestions work={work} />}
      {tab === 'flashcards' && <Flashcards work={work} />}
      {tab === 'videos' && <Videos work={work} />}
      {tab === 'sources' && <SourcesTab work={work} />}
    </div>
  )
}

function Section({ title, icon, children, listen }: { title: string; icon?: React.ReactNode; children: React.ReactNode; listen?: string | string[] }) {
  return (
    <section className="card p-5 md:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">{icon}{title}</h2>
        {listen && <ListenButton text={listen} />}
      </div>
      {children}
    </section>
  )
}

function Overview({ work }: { work: Work }) {
  const [mode, setMode] = useState<Mode>('short')
  const blocks = work.explanations[mode]
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <section className="card p-5 md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {MODES.map((m) => (
                <button key={m.id} onClick={() => setMode(m.id)} className={`chip !px-3 !py-1.5 !text-sm ${mode === m.id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{m.label}</button>
              ))}
            </div>
            <ListenButton text={text(blocks)} />
          </div>
          {mode === 'exam' ? (
            <ul className="space-y-3">
              {blocks.map((b, i) => (
                <li key={i} className="rounded-xl border-r-4 border-brand-500 bg-brand-50/50 px-4 py-3">
                  <p className="leading-7 text-slate-800">{b.text}</p>
                  <Sources work={work} ids={b.sources} />
                </li>
              ))}
            </ul>
          ) : (
            <Blocks work={work} blocks={blocks} />
          )}
        </section>
        {work.context && <Section title="רקע היסטורי ומקור השם" icon={<Lightbulb size={19} className="text-amber-500" />} listen={text(work.context)}><Blocks work={work} blocks={work.context} /></Section>}
      </div>
      <div className="space-y-5">
        {work.authorBio && <Section title="על הסופר" icon={<User size={19} className="text-brand-600" />}><Blocks work={work} blocks={work.authorBio} /></Section>}
        <Section title="בקצרה">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Fact k="סוגה" v="ריאליזם אלגורי" /><Fact k="שנה" v={String(work.year ?? '—')} />
            <Fact k="פרקים" v={String(work.chapters.length)} /><Fact k="דמויות" v={String(work.characters.length)} />
            <Fact k="סמלים ומוטיבים" v={String(work.motifs.length)} /><Fact k="שאלות" v={String(work.questions.length)} />
          </dl>
        </Section>
        <Notes work={work} />
      </div>
    </div>
  )
}

function Fact({ k, v }: { k: string; v: string }) {
  return <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-muted">{k}</dt><dd className="font-bold">{v}</dd></div>
}

function Notes({ work }: { work: Work }) {
  const notes = useLiveQuery(() => db.notes.where('workId').equals(work.id).reverse().sortBy('updatedAt'), [work.id], [])
  const [draft, setDraft] = useState('')
  const add = async () => {
    if (!draft.trim()) return
    await db.notes.add({ id: uid(), workId: work.id, text: draft.trim(), createdAt: Date.now(), updatedAt: Date.now() })
    setDraft('')
  }
  return (
    <Section title="ההערות שלי" icon={<StickyNote size={19} className="text-violet-500" />}>
      <textarea className="input min-h-20" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="רשום לעצמך משהו על היצירה…" />
      <button className="btn-primary mt-2 w-full" onClick={add} disabled={!draft.trim()}>שמור הערה</button>
      <ul className="mt-3 space-y-2">
        {notes.map((n) => (
          <li key={n.id} className="group rounded-xl bg-violet-50/60 p-3 text-sm">
            <p className="whitespace-pre-wrap">{n.text}</p>
            <div className="mt-1 flex justify-between text-xs text-muted">
              {new Date(n.updatedAt).toLocaleDateString('he-IL')}
              <button className="text-rose-600 opacity-70 hover:opacity-100" onClick={() => confirm('למחוק את ההערה?') && db.notes.delete(n.id)}>מחק</button>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Plot({ work }: { work: Work }) {
  return (
    <Section title="העלילה פרק אחר פרק" icon={<BookOpen size={19} className="text-brand-600" />} listen={work.chapters.map((c) => `פרק ${c.n}, ${c.title}. ${c.summary}`)}>
      <ol className="relative mr-3 border-r-2 border-brand-100">
        {work.chapters.map((c) => (
          <li key={c.n} className="relative mb-6 pr-6">
            <span className="absolute -right-[13px] top-0 grid h-6 w-6 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white ring-4 ring-white">{c.n}</span>
            <h3 className="font-bold">{c.title}</h3>
            <p className="mt-1 leading-7 text-slate-700">{c.summary}</p>
            <Sources work={work} ids={c.sources} />
          </li>
        ))}
      </ol>
    </Section>
  )
}

function Characters({ work }: { work: Work }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {work.characters.map((c) => (
        <section key={c.id} className="card p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-xl font-bold">{c.name}</h3>
              <div className="text-sm text-muted">{c.role}</div>
            </div>
            <ListenButton label="" text={[`${c.name}. ${c.role}. מייצג: ${c.represents}.`, ...c.description.map((d) => d.text)]} />
          </div>
          <div className="my-3 rounded-xl bg-brand-50 px-3 py-2 text-sm"><span className="font-semibold text-brand-700">מייצג: </span>{c.represents}</div>
          <Blocks work={work} blocks={c.description} />
          {c.development && <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900"><b>התפתחות: </b>{c.development}</p>}
          {c.quote && <p className="mt-3 border-r-4 border-orange-300 pr-3 font-serif text-lg text-slate-700">{c.quote}</p>}
        </section>
      ))}
    </div>
  )
}

const KIND_LABEL = { symbol: 'סמלים', motif: 'מוטיבים', place: 'מקומות סמליים' }

function Symbols({ work }: { work: Work }) {
  return (
    <div className="space-y-6">
      {(['symbol', 'motif', 'place'] as const).map((k) => (
        <div key={k}>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">{k === 'place' && <MapPin size={18} />}{KIND_LABEL[k]}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {work.motifs.filter((m) => m.kind === k).map((m) => (
              <section key={m.id} className="card p-5">
                <div className="mb-2 flex items-center justify-between"><h3 className="text-lg font-bold">{m.name}</h3><ListenButton label="" text={[m.name, ...m.meaning.map((x) => x.text)]} /></div>
                <Blocks work={work} blocks={m.meaning} />
              </section>
            ))}
          </div>
        </div>
      ))}
      <p className="text-sm text-muted">הבדל חשוב: <Link className="font-medium text-brand-600" to="/concepts#symbol">סמל</Link> שומר על משמעות קבועה, ו<Link className="font-medium text-brand-600" to="/concepts#motif">מוטיב</Link> חוזר לאורך היצירה ומשמעותו מתרחבת.</p>
    </div>
  )
}

function Themes({ work }: { work: Work }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        {work.themes.map((t) => (
          <section key={t.id} className="card p-5"><h3 className="mb-2 text-lg font-bold">{t.name}</h3><Blocks work={work} blocks={t.body} /></section>
        ))}
      </div>
      <Section title="רבדים פרשניים: איך אפשר לקרוא את היצירה" icon={<Lightbulb size={19} className="text-amber-500" />}>
        <div className="space-y-4">
          {work.interpretations.map((t) => (
            <div key={t.id} className="rounded-xl bg-slate-50 p-4"><h4 className="mb-1 font-bold">{t.name}</h4><Blocks work={work} blocks={t.body} /></div>
          ))}
        </div>
      </Section>
      {work.ending && <Section title="הסיום ופירושו" listen={text(work.ending)}><Blocks work={work} blocks={work.ending} /></Section>}
    </div>
  )
}

function Quotes({ work }: { work: Work }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {work.quotes.map((q, i) => (
        <section key={i} className="card p-5">
          <QuoteIcon className="text-orange-300" />
          <p className="mt-2 font-serif text-xl leading-9 text-slate-800">"{q.text}"</p>
          <div className="mt-2 text-sm font-semibold text-brand-700">{q.speaker}</div>
          <p className="mt-1 text-sm text-slate-600">{q.context}</p>
          <Sources work={work} ids={q.sources} />
        </section>
      ))}
      <p className="text-xs text-muted md:col-span-2">הציטוטים מובאים כפי שהם מופיעים בחומרי הלימוד שהעלית, ולכן ייתכנו הבדלי נוסח מול התרגום שלך.</p>
    </div>
  )
}

function BagrutQuestions({ work }: { work: Work }) {
  const qs = work.questions.filter((q) => q.type === 'open')
  return (
    <div className="space-y-4">
      {qs.map((q) => q.type === 'open' && (
        <section key={q.id} className="card p-5">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {q.bagrut ? <span className="chip bg-orange-50 text-orange-700">בסגנון בגרות</span> : <span className="chip bg-sky-50 text-sky-700">שאלת עבודה</span>}
            <span className="chip bg-slate-100 text-slate-600">{q.topic}</span>
          </div>
          <p className="font-medium leading-7">{q.prompt}</p>
          {q.guidance && (
            <details className="mt-3 rounded-xl bg-amber-50 p-3 text-sm">
              <summary className="cursor-pointer font-semibold text-amber-900">איך לגשת לשאלה (מתוך דף החזרה)</summary>
              <ul className="mt-2 list-disc space-y-1 pr-5 text-amber-950">{q.guidance.map((g, i) => <li key={i}>{g}</li>)}</ul>
            </details>
          )}
          <div className="mt-3 flex items-center justify-between">
            <Sources work={work} ids={q.sources} />
            <Link to={`/practice?q=${q.id}`} className="btn-soft">לענות ולקבל משוב <ArrowLeft size={15} /></Link>
          </div>
        </section>
      ))}
    </div>
  )
}

function Flashcards({ work }: { work: Work }) {
  const [i, setI] = useState(0)
  const [flip, setFlip] = useState(false)
  const card = work.flashcards[i]
  if (!card) return <Empty icon={<FileText />} title="אין כרטיסיות" />
  const go = (d: number) => { setFlip(false); setI((i + d + work.flashcards.length) % work.flashcards.length) }
  return (
    <div className="mx-auto max-w-xl">
      <button onClick={() => setFlip(!flip)} className={`card flex min-h-64 w-full flex-col items-center justify-center p-8 text-center transition ${flip ? 'bg-brand-50' : ''}`}>
        <div className="text-xs font-semibold text-muted">{flip ? 'תשובה' : 'שאלה'} · {i + 1}/{work.flashcards.length}</div>
        <div className={`mt-3 ${flip ? 'text-lg leading-8 text-slate-800' : 'text-2xl font-bold'}`}>{flip ? card.back : card.front}</div>
        {!flip && <div className="mt-4 flex items-center gap-1 text-sm text-brand-600"><RotateCw size={14} /> לחץ להפוך</div>}
      </button>
      <div className="mt-3 flex justify-between">
        <button className="btn-ghost" onClick={() => go(-1)}>הקודם</button>
        <Sources work={work} ids={card.sources} />
        <button className="btn-primary" onClick={() => go(1)}>הבא</button>
      </div>
    </div>
  )
}

function Videos({ work }: { work: Work }) {
  return (
    <div>
      <p className="mb-4 text-sm text-muted">הסרטונים נמצאים בתיקיית ה-Drive ששיתפת. הם נפתחים ב-Google Drive, וייתכן שתצטרך להתחבר לחשבון שלך שם.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {work.videos.map((v) => (
          <a key={v.id} href={v.url} target="_blank" rel="noreferrer" className="card group overflow-hidden hover:shadow-lg">
            <div className="grid h-32 place-items-center bg-gradient-to-br from-slate-800 to-slate-600 text-white"><Clapperboard size={34} className="opacity-80 transition group-hover:scale-110" /></div>
            <div className="p-4"><div className="font-bold">{v.title}</div><div className="mt-1 flex items-center justify-between text-xs text-muted"><span className="chip bg-slate-100">{v.topic}</span><ExternalLink size={13} /></div></div>
          </a>
        ))}
      </div>
    </div>
  )
}

function SourcesTab({ work }: { work: Work }) {
  const originOf = useSourceOrigin(work)
  const uploads = useLiveQuery(() => db.files.where('workIds').equals(work.id).filter((f) => f.latest).toArray(), [work.id], [])
  return (
    <div className="space-y-5">
      <Section title={`הקבצים שהעלית ושויכו ל"${work.title}"`} icon={<FileText size={19} className="text-brand-600" />}>
        {uploads.length ? (
          <ul className="divide-y divide-slate-100">
            {uploads.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2 py-2.5">
                <Link to={`/materials/${f.id}`} className="font-medium hover:text-brand-600">{f.name}</Link>
                <span className="flex gap-1.5"><span className="chip bg-slate-100">{DOC_KIND_LABEL[f.kind]}</span><OriginChip origin={f.origin} /></span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">עדיין לא העלית קבצים ליצירה הזו. ב<Link to="/materials" className="font-medium text-brand-600">החומרים שלי</Link> אפשר להעלות סיכומים, מצגות וצילומים, והם ישויכו לכאן אוטומטית.</p>
        )}
      </Section>
      <Section title="המקורות שעליהם מבוסס עמוד הלימוד" icon={<BookOpen size={19} className="text-emerald-600" />}>
        <p className="mb-3 text-sm text-muted">אלה הקבצים מתיקיית ה-Drive "בעל זבוב – ויליאם גולדינג". לא כתוב בהם מי המחבר, ולכן הם מסומנים כ"מסמך שהועלה". אם אתה יודע שמסמך הוא מהמורה או שלך, שנה את הסימון.</p>
        <ul className="divide-y divide-slate-100">
          {work.sources.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium hover:text-brand-600">{s.title} <ExternalLink size={12} /></a>
                <div className="text-xs text-muted">{DOC_KIND_LABEL[s.kind]} · {s.fileType.toUpperCase()}{s.note ? ` · ${s.note}` : ''}</div>
              </div>
              <select className="input !w-auto !py-1.5 !text-xs" value={originOf(s)} onChange={(e) => setSourceOrigin(work.id, s.id, e.target.value as Origin)}>
                {(['uploaded', 'teacher', 'personal'] as Origin[]).map((o) => <option key={o} value={o}>{ORIGIN_LABEL[o]}</option>)}
              </select>
            </li>
          ))}
        </ul>
      </Section>
      <p className="flex items-center gap-1 text-xs text-muted"><Trash2 size={12} /> מחיקת הערה או עמוד לימוד לא מוחקת אף קובץ מקורי.</p>
    </div>
  )
}
