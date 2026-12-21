import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertCircle, CheckCircle2, Clock, FileStack, FileText, FolderPlus, Folder as FolderIcon, ImageIcon, Loader2, RefreshCw, Search, Trash2, Upload, Eye } from 'lucide-react'
import { DOC_KIND_LABEL, type DocKind } from '../content/types'
import { db, uid, type FileStatus, type StoredFile } from '../db/db'
import { ACCEPT } from '../lib/extract'
import { addFile, deleteFile, findDuplicate, onProgress, retry, runQueue } from '../lib/pipeline'
import { useWorks } from '../lib/works'
import { Empty, OriginChip, PageHeader } from '../components/ui'

export const STATUS: Record<FileStatus, { label: string; cls: string; icon: React.ReactNode }> = {
  queued: { label: 'ממתין לעיבוד', cls: 'bg-slate-100 text-slate-600', icon: <Clock size={13} /> },
  processing: { label: 'בעיבוד', cls: 'bg-sky-50 text-sky-700', icon: <Loader2 size={13} className="animate-spin" /> },
  done: { label: 'עובד בהצלחה', cls: 'bg-emerald-50 text-emerald-700', icon: <CheckCircle2 size={13} /> },
  review: { label: 'דרוש אישור', cls: 'bg-amber-50 text-amber-700', icon: <Eye size={13} /> },
  error: { label: 'שגיאה', cls: 'bg-rose-50 text-rose-700', icon: <AlertCircle size={13} /> },
}

const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)}MB` : `${Math.max(1, Math.round(b / 1024))}KB`)

export default function Materials() {
  const works = useWorks()
  const files = useLiveQuery(() => db.files.orderBy('createdAt').reverse().toArray(), [], [])
  const folders = useLiveQuery(() => db.folders.toArray(), [], [])
  const [folder, setFolder] = useState<string | 'all'>('all')
  const [fWork, setFWork] = useState('all')
  const [fKind, setFKind] = useState('all')
  const [fType, setFType] = useState('all')
  const [fStatus, setFStatus] = useState<'all' | FileStatus>('all')
  const [fDate, setFDate] = useState('all')
  const [q, setQ] = useState('')
  const [drag, setDrag] = useState(false)
  const [dupes, setDupes] = useState<{ file: File; existing: StoredFile }[]>([])
  const [progress, setProgress] = useState<Record<string, string>>({})
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { const off = onProgress((id, msg) => setProgress((p) => ({ ...p, [id]: msg }))); return () => { off() } }, [])
  useEffect(() => { void runQueue() }, [])

  const upload = async (list: FileList | File[]) => {
    const pending: { file: File; existing: StoredFile }[] = []
    for (const f of Array.from(list)) {
      const existing = await findDuplicate(f)
      if (existing) pending.push({ file: f, existing })
      else await addFile(f, { folderId: folder === 'all' ? null : folder, workIds: fWork !== 'all' ? [fWork] : undefined })
    }
    setDupes(pending)
    void runQueue()
  }

  const counts = useMemo(() => {
    const c: Record<FileStatus, number> = { queued: 0, processing: 0, done: 0, review: 0, error: 0 }
    files.filter((f) => f.latest).forEach((f) => c[f.status]++)
    return c
  }, [files])

  const visible = files.filter((f) => {
    if (!f.latest) return false
    if (folder !== 'all' && f.folderId !== folder) return false
    if (fWork !== 'all' && !(fWork === 'none' ? f.workIds.length === 0 : f.workIds.includes(fWork))) return false
    if (fKind !== 'all' && f.kind !== fKind) return false
    if (fType !== 'all' && !(fType === 'image' ? ['png', 'jpg', 'jpeg', 'webp'].includes(f.ext) : f.ext.startsWith(fType))) return false
    if (fStatus !== 'all' && f.status !== fStatus) return false
    if (fDate !== 'all' && Date.now() - f.createdAt > Number(fDate) * 864e5) return false
    if (q && !`${f.name} ${f.description} ${f.notes} ${f.tags.join(' ')}`.includes(q)) return false
    return true
  })

  const newFolder = async () => {
    const name = prompt('שם התיקייה החדשה:')
    if (name?.trim()) await db.folders.add({ id: uid(), name: name.trim(), parentId: null, createdAt: Date.now() })
  }

  return (
    <div className="fade-in">
      <PageHeader icon={<FileStack />} title="החומרים שלי" subtitle="כל הסיכומים, המצגות והצילומים שלך. נשמרים במכשיר ומעובדים אוטומטית."
        actions={<><button className="btn-ghost" onClick={newFolder}><FolderPlus size={16} /> תיקייה חדשה</button><button className="btn-primary" onClick={() => input.current?.click()}><Upload size={16} /> העלאת קבצים</button></>} />

      {/* processing dashboard */}
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {(Object.keys(STATUS) as FileStatus[]).map((s) => (
          <button key={s} onClick={() => setFStatus(fStatus === s ? 'all' : s)} className={`card flex items-center justify-between px-4 py-3 text-right ${fStatus === s ? 'ring-2 ring-brand-500' : ''}`}>
            <span className={`chip ${STATUS[s].cls}`}>{STATUS[s].icon}{STATUS[s].label}</span>
            <span className="text-xl font-black">{counts[s]}</span>
          </button>
        ))}
      </div>

      {/* drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); void upload(e.dataTransfer.files) }}
        onClick={() => input.current?.click()}
        className={`mb-5 cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${drag ? 'border-brand-500 bg-brand-50' : 'border-slate-300 bg-white hover:border-brand-500'}`}
      >
        <Upload className="mx-auto text-brand-600" size={30} />
        <div className="mt-2 font-bold">גרור לכאן קבצים, או לחץ לבחירה</div>
        <div className="mt-1 text-sm text-muted">אפשר כמה קבצים בבת אחת. PDF, Word, PowerPoint, Excel, טקסט ותמונות (כולל צילום מחברת)</div>
        <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => { if (e.target.files) void upload(e.target.files); e.target.value = '' }} />
      </div>

      {dupes.length > 0 && (
        <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <div className="mb-2 font-bold text-amber-900">{dupes.length === 1 ? 'הקובץ הזה כבר קיים' : `${dupes.length} קבצים כבר קיימים`} בספרייה</div>
          {dupes.map((d, i) => (
            <div key={i} className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 py-2 text-sm">
              <span><b>{d.file.name}</b> זהה ל-"{d.existing.name}"</span>
              <span className="flex gap-2">
                <button className="btn-ghost !py-1.5" onClick={() => setDupes(dupes.filter((_, j) => j !== i))}>דלג</button>
                <button className="btn-soft !py-1.5" onClick={async () => { await addFile(d.file, { replaces: d.existing.id }); setDupes(dupes.filter((_, j) => j !== i)); void runQueue() }}>שמור כגרסה חדשה</button>
                <button className="btn-soft !py-1.5" onClick={async () => { await addFile(d.file); setDupes(dupes.filter((_, j) => j !== i)); void runQueue() }}>שמור בכל זאת</button>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-4">
        <aside className="space-y-1">
          <button onClick={() => setFolder('all')} className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${folder === 'all' ? 'bg-brand-600 text-white' : 'hover:bg-white'}`}><FileStack size={16} /> כל הקבצים</button>
          {folders.map((f) => (
            <div key={f.id} className="group flex items-center">
              <button onClick={() => setFolder(f.id)} className={`flex flex-1 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${folder === f.id ? 'bg-brand-600 text-white' : 'hover:bg-white'}`}><FolderIcon size={16} /> {f.name} <span className="mr-auto text-xs opacity-70">{files.filter((x) => x.folderId === f.id && x.latest).length}</span></button>
              <button title="מחק תיקייה" className="p-1 text-slate-400 opacity-0 hover:text-rose-600 group-hover:opacity-100" onClick={async () => {
                if (!confirm(`למחוק את התיקייה "${f.name}"? הקבצים בה לא יימחקו, הם יעברו ל"כל הקבצים".`)) return
                await db.files.where('folderId').equals(f.id).modify({ folderId: null })
                await db.folders.delete(f.id)
                setFolder('all')
              }}><Trash2 size={14} /></button>
            </div>
          ))}
        </aside>

        <div className="lg:col-span-3">
          <div className="mb-3 flex flex-wrap gap-2">
            <div className="relative min-w-48 flex-1"><Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className="input !pr-9" placeholder="חיפוש בשמות, תיאורים והערות" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <select className="input !w-auto" value={fWork} onChange={(e) => setFWork(e.target.value)}><option value="all">כל היצירות</option>{works.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}<option value="none">ללא שיוך</option></select>
            <select className="input !w-auto" value={fKind} onChange={(e) => setFKind(e.target.value)}><option value="all">כל הסוגים</option>{Object.entries(DOC_KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select className="input !w-auto" value={fType} onChange={(e) => setFType(e.target.value)}><option value="all">כל הפורמטים</option><option value="pdf">PDF</option><option value="doc">Word</option><option value="ppt">PowerPoint</option><option value="xls">Excel</option><option value="image">תמונות</option><option value="txt">טקסט</option></select>
            <select className="input !w-auto" value={fDate} onChange={(e) => setFDate(e.target.value)}><option value="all">כל התאריכים</option><option value="1">היום</option><option value="7">השבוע</option><option value="30">החודש</option></select>
          </div>
          <p className="mb-3 text-xs text-muted">החיפוש כאן הוא בשמות הקבצים. לחיפוש בתוך התוכן, השתמש בחיפוש הראשי למעלה.</p>

          {visible.length === 0 ? (
            <Empty icon={<FileText />} title={files.length ? 'אין קבצים שמתאימים לסינון' : 'עוד לא העלית חומרים'}>
              {files.length ? 'נסה לשנות את הסינון.' : 'אפשר להעלות סיכומים, מצגות, דפי עבודה וצילומי מחברת. כל קובץ נשמר כמו שהוא, הטקסט מחולץ ממנו ומשויך ליצירה המתאימה.'}
            </Empty>
          ) : (
            <ul className="card divide-y divide-slate-100">
              {visible.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500">{['png', 'jpg', 'jpeg', 'webp'].includes(f.ext) ? <ImageIcon size={18} /> : <FileText size={18} />}</div>
                  <Link to={`/materials/${f.id}`} className="min-w-0 flex-1">
                    <div className="truncate font-semibold hover:text-brand-600">{f.name}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <span>{f.ext.toUpperCase()} · {size(f.size)} · {new Date(f.createdAt).toLocaleDateString('he-IL')}</span>
                      {f.version > 1 && <span className="chip bg-violet-50 text-violet-700">גרסה {f.version}</span>}
                      {f.workIds.map((id) => <span key={id} className="chip bg-brand-50 text-brand-700">{works.find((w) => w.id === id)?.title ?? id}</span>)}
                      <span className="chip bg-slate-100">{DOC_KIND_LABEL[f.kind as DocKind]}</span>
                      <OriginChip origin={f.origin} />
                    </div>
                    {f.status === 'processing' && progress[f.id] && <div className="mt-1 text-xs text-sky-700">{progress[f.id]}</div>}
                    {f.status === 'error' && <div className="mt-1 text-xs text-rose-700">{f.error}</div>}
                    {f.status === 'review' && <div className="mt-1 text-xs text-amber-700">{f.reviewReasons?.join(' · ')}</div>}
                  </Link>
                  <span className={`chip ${STATUS[f.status].cls}`}>{STATUS[f.status].icon}{STATUS[f.status].label}</span>
                  {f.status === 'error' && <button className="btn-ghost !p-2" title="נסה שוב" onClick={() => retry(f.id)}><RefreshCw size={16} /></button>}
                  <button className="btn-ghost !p-2 text-rose-600" title="מחק" onClick={() => confirm(`למחוק את "${f.name}"? הקובץ המקורי והטקסט שחולץ ממנו יימחקו מהמכשיר.`) && deleteFile(f.id)}><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
