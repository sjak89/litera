import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Check, Download, FileText, RefreshCw, Replace, Trash2 } from 'lucide-react'
import { DOC_KIND_LABEL, ORIGIN_LABEL, type DocKind, type Origin } from '../content/types'
import { concepts } from '../content/concepts'
import { db } from '../db/db'
import { addFile, confirmFile, deleteFile, processFile, retry, runQueue } from '../lib/pipeline'
import { reverseLine } from '../lib/hebrew'
import { ACCEPT } from '../lib/extract'
import { useWorks } from '../lib/works'
import { Empty, ListenButton } from '../components/ui'
import { STATUS } from './Materials'

export default function MaterialDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const works = useWorks()
  const file = useLiveQuery(() => db.files.get(id!), [id])
  const blob = useLiveQuery(() => db.blobs.get(id!), [id])
  const text = useLiveQuery(() => db.texts.get(id!), [id])
  const logs = useLiveQuery(() => db.logs.where('fileId').equals(id!).reverse().sortBy('at'), [id], [])
  const versions = useLiveQuery(async () => (file ? db.files.where('versionGroup').equals(file.versionGroup).sortBy('version') : []), [file?.versionGroup], [])
  const folders = useLiveQuery(() => db.folders.toArray(), [], [])
  const [url, setUrl] = useState<string>()
  const [page, setPage] = useState(Number(params.get('page') ?? 1) - 1)
  const [flip, setFlip] = useState(false)
  const replaceInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!blob) return
    const u = URL.createObjectURL(blob.blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])

  if (file === undefined) return null
  if (!file) return <Empty icon={<FileText />} title="הקובץ לא נמצא"><Link to="/materials" className="text-brand-600">חזרה לחומרים</Link></Empty>

  const isImg = ['png', 'jpg', 'jpeg', 'webp'].includes(file.ext)
  const pages = text?.pages ?? []
  const pageText = pages[page] ?? ''
  const shown = flip ? pageText.split('\n').map(reverseLine).join('\n') : pageText
  const update = (patch: Parameters<typeof db.files.update>[1]) => db.files.update(file.id, { ...patch, updatedAt: Date.now() })

  return (
    <div className="fade-in space-y-5">
      <Link to="/materials" className="inline-flex items-center gap-1 text-sm text-muted hover:text-brand-600"><ArrowRight size={15} /> החומרים שלי</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <input className="w-full bg-transparent text-2xl font-extrabold outline-none focus:rounded-lg focus:bg-white focus:px-2" defaultValue={file.name} onBlur={(e) => e.target.value.trim() && e.target.value !== file.name && update({ name: e.target.value.trim() })} title="לחץ כדי לשנות שם" />
          <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
            <span className={`chip ${STATUS[file.status].cls}`}>{STATUS[file.status].icon}{STATUS[file.status].label}</span>
            <span className="chip bg-slate-100">{file.ext.toUpperCase()}</span>
            {file.version > 1 && <span className="chip bg-violet-50 text-violet-700">גרסה {file.version}</span>}
            {text && <span className="chip bg-slate-100">טקסט: {text.method === 'ocr' ? 'OCR' : text.method === 'mixed' ? 'טקסט + OCR' : text.method === 'none' ? 'לא נמצא' : 'שכבת טקסט'} · שפה: {text.language === 'he' ? 'עברית' : text.language === 'en' ? 'אנגלית' : text.language === 'mixed' ? 'מעורבת' : 'לא ידועה'}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {url && <a className="btn-ghost" href={url} download={file.name}><Download size={16} /> הורדת המקור</a>}
          <button className="btn-ghost" onClick={() => replaceInput.current?.click()}><Replace size={16} /> העלאת גרסה חדשה</button>
          <button className="btn-ghost" onClick={() => (file.status === 'error' ? retry(file.id) : processFile(file.id))}><RefreshCw size={16} /> עיבוד מחדש</button>
          <button className="btn-danger" onClick={async () => { if (confirm(`למחוק את "${file.name}"? הקובץ המקורי והטקסט שחולץ ממנו יימחקו מהמכשיר.`)) { await deleteFile(file.id); nav('/materials') } }}><Trash2 size={16} /> מחיקה</button>
          <input ref={replaceInput} type="file" accept={ACCEPT} className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const nid = await addFile(f, { replaces: file.id }); void runQueue(); nav(`/materials/${nid}`) } }} />
        </div>
      </div>

      {file.status === 'error' && <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800"><b>העיבוד נכשל: </b>{file.error}<br />הקובץ המקורי שמור ולא נפגע.</div>}

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-2.5 text-sm font-bold">הקובץ המקורי</div>
            {url && isImg && <img src={url} alt={file.name} className="max-h-[70vh] w-full object-contain bg-slate-50" />}
            {url && file.ext === 'pdf' && <iframe src={url} title={file.name} className="h-[70vh] w-full bg-slate-50" />}
            {url && !isImg && file.ext !== 'pdf' && <div className="p-6 text-sm text-muted">אין תצוגה מקדימה לסוג הקובץ הזה. <a href={url} download={file.name} className="font-medium text-brand-600">הורד אותו</a> כדי לפתוח.</div>}
          </section>
          <section className="card p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold">הטקסט שחולץ {pages.length > 1 && `· עמוד ${page + 1} מתוך ${pages.length}`}</div>
              <div className="flex items-center gap-2">
                {pageText && <ListenButton label="" text={shown} />}
                <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={flip} onChange={(e) => setFlip(e.target.checked)} /> הטקסט הפוך? תקן</label>
                {pages.length > 1 && <><button className="btn-ghost !px-2 !py-1" disabled={page === 0} onClick={() => setPage(page - 1)}>הקודם</button><button className="btn-ghost !px-2 !py-1" disabled={page >= pages.length - 1} onClick={() => setPage(page + 1)}>הבא</button></>}
              </div>
            </div>
            {pageText ? <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-sans text-sm leading-7">{shown}</pre> : <p className="text-sm text-muted">{file.status === 'queued' || file.status === 'processing' ? 'הקובץ עדיין בעיבוד…' : 'לא חולץ טקסט מהקובץ.'}</p>}
          </section>
        </div>

        <div className="space-y-5 lg:col-span-2">
          {file.status === 'review' && (
            <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
              <div className="font-bold text-amber-900">צריך את האישור שלך</div>
              <ul className="mt-1 list-disc pr-5 text-sm text-amber-900">{file.reviewReasons?.map((r) => <li key={r}>{r}</li>)}</ul>
              <p className="mt-2 text-sm">בדוק את השיוך למטה ולחץ "אישור".</p>
              <button className="btn-primary mt-2" onClick={() => confirmFile(file.id, {})}><Check size={16} /> אישור הסיווג</button>
            </section>
          )}
          <section className="card space-y-3 p-4">
            <div className="text-sm font-bold">סיווג ושיוך</div>
            <Field label="יצירות">
              <div className="flex flex-wrap gap-1.5">
                {works.map((w) => {
                  const on = file.workIds.includes(w.id)
                  const score = text?.detected.works.find((d) => d.id === w.id)?.score
                  return <button key={w.id} className={`chip !px-3 !py-1.5 ${on ? 'bg-brand-600 text-white' : 'bg-slate-100'}`} onClick={() => update({ workIds: on ? file.workIds.filter((x) => x !== w.id) : [...file.workIds, w.id] })}>{w.title}{score ? ` · זוהה (${score})` : ''}</button>
                })}
              </div>
            </Field>
            <Field label="סוג המסמך">
              <select className="input" value={file.kind} onChange={(e) => update({ kind: e.target.value as DocKind })}>{Object.entries(DOC_KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </Field>
            <Field label="מקור">
              <select className="input" value={file.origin} onChange={(e) => update({ origin: e.target.value as Origin })}>{(['personal', 'teacher', 'uploaded', 'external'] as Origin[]).map((o) => <option key={o} value={o}>{ORIGIN_LABEL[o]}</option>)}</select>
            </Field>
            <Field label="תיקייה">
              <select className="input" value={file.folderId ?? ''} onChange={(e) => update({ folderId: e.target.value || null })}><option value="">ללא תיקייה</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
            </Field>
            <Field label="תיאור"><input className="input" defaultValue={file.description} onBlur={(e) => update({ description: e.target.value })} placeholder="למשל: סיכום של המורה לפרקים 1–5" /></Field>
            <Field label="הערות אישיות"><textarea className="input min-h-20" defaultValue={file.notes} onBlur={(e) => update({ notes: e.target.value })} /></Field>
          </section>
          {text && (
            <section className="card p-4 text-sm">
              <div className="mb-2 font-bold">מה זוהה בקובץ</div>
              <Row k="סוג משוער" v={DOC_KIND_LABEL[text.detected.kindGuess]} />
              <Row k="שאלות" v={text.detected.hasQuestions ? 'יש שאלות בקובץ' : 'לא זוהו'} />
              <Row k="מושגים" v={text.detected.concepts.map((c) => concepts.find((x) => x.id === c)?.term).join(', ') || '—'} />
              <Row k="סמלים ונושאים" v={text.detected.themes.join(', ') || '—'} />
              <p className="mt-2 text-xs text-muted">הזיהוי נעשה במכשיר לפי מילות מפתח. הוא עוזר לסדר, אבל לא מחליף את האישור שלך.</p>
            </section>
          )}
          {versions.length > 1 && (
            <section className="card p-4 text-sm">
              <div className="mb-2 font-bold">היסטוריית גרסאות</div>
              <ul className="space-y-1">{versions.map((v) => <li key={v.id}><Link to={`/materials/${v.id}`} className={`flex justify-between rounded-lg px-2 py-1 hover:bg-slate-50 ${v.id === file.id ? 'font-bold text-brand-700' : ''}`}><span>גרסה {v.version}{v.latest ? ' (נוכחית)' : ''}</span><span className="text-muted">{new Date(v.createdAt).toLocaleDateString('he-IL')}</span></Link></li>)}</ul>
            </section>
          )}
          <section className="card p-4 text-xs">
            <div className="mb-2 text-sm font-bold">יומן עיבוד</div>
            <ul className="space-y-1">{logs.map((l) => <li key={l.id} className={l.level === 'error' ? 'text-rose-700' : l.level === 'warn' ? 'text-amber-700' : 'text-slate-600'}>{new Date(l.at).toLocaleTimeString('he-IL')} · {l.message}</li>)}</ul>
          </section>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">{label}</span>{children}</label>
}
function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex gap-2 py-0.5"><span className="w-24 shrink-0 text-muted">{k}</span><span>{v}</span></div>
}
