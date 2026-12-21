import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useLocation } from 'react-router-dom'
import { Bot, CalendarDays, Database, Download, HardDrive, Library, Settings as SettingsIcon, ShieldCheck, Upload } from 'lucide-react'
import { db, getSetting, requestPersistentStorage, setSetting, uid } from '../db/db'
import { DEFAULT_MODELS, getAIConfig, getProvider, saveAIConfig, type AIConfig, type ProviderId } from '../lib/ai'
import { exportBackup, importBackup } from '../lib/backup'
import { GENRE_LABEL, type Genre, type Work } from '../content/types'
import { PageHeader } from '../components/ui'

export default function Settings() {
  const { hash } = useLocation()
  useEffect(() => { if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 150) }, [hash])
  return (
    <div className="fade-in space-y-5">
      <PageHeader icon={<SettingsIcon />} title="הגדרות" />
      <PlanSettings />
      <BackupSettings />
      <AISettings />
      <WorksSettings />
      <StorageInfo />
    </div>
  )
}

function Card({ id, icon, title, children }: { id: string; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return <section id={id} className="card scroll-mt-24 p-5"><h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><span className="text-brand-600">{icon}</span>{title}</h2>{children}</section>
}

function PlanSettings() {
  const [exam, setExam] = useState('')
  const [minutes, setMinutes] = useState(30)
  const [goal, setGoal] = useState(10)
  const [saved, setSaved] = useState(false)
  useEffect(() => { void (async () => { setExam((await getSetting<string | null>('examDate', null)) ?? ''); setMinutes(await getSetting('minutesPerDay', 30)); setGoal(await getSetting('dailyGoal', 10)) })() }, [])
  const save = async () => { await setSetting('examDate', exam || null); await setSetting('minutesPerDay', minutes); await setSetting('dailyGoal', goal); setSaved(true); setTimeout(() => setSaved(false), 2000) }
  return (
    <Card id="plan" icon={<CalendarDays />} title="תוכנית לימוד ויעדים">
      <div className="grid gap-3 sm:grid-cols-3">
        <label><span className="mb-1 block text-sm font-semibold">תאריך הבגרות</span><input type="date" className="input" value={exam} onChange={(e) => setExam(e.target.value)} /></label>
        <label><span className="mb-1 block text-sm font-semibold">זמן לימוד ביום (דקות)</span><input type="number" min={10} max={240} className="input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /></label>
        <label><span className="mb-1 block text-sm font-semibold">יעד יומי (שאלות)</span><input type="number" min={1} max={100} className="input" value={goal} onChange={(e) => setGoal(Number(e.target.value))} /></label>
      </div>
      <button className="btn-primary mt-4" onClick={save}>{saved ? 'נשמר ✓' : 'שמירה'}</button>
    </Card>
  )
}

function BackupSettings() {
  const last = useLiveQuery(() => getSetting<number | null>('lastBackupAt', null))
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const doExport = async () => {
    setBusy(true)
    try {
      const blob = await exportBackup()
      const name = `litera-backup-${new Date().toISOString().slice(0, 10)}.zip`
      const file = new File([blob], name, { type: 'application/zip' })
      // On iPhone the share sheet lets you save to Files / iCloud Drive.
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'גיבוי LITERA' }).catch(() => {})
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
      setMsg('הגיבוי נוצר.')
    } catch (e) { setMsg('שגיאה: ' + (e instanceof Error ? e.message : e)) } finally { setBusy(false) }
  }
  const doImport = async (f: File) => {
    const replace = confirm('לשחזר במצב "החלפה"? \n\nאישור = מחיקת כל מה שיש עכשיו במכשיר והחלפה בגיבוי.\nביטול = מיזוג: רק מוסיף מה שחסר, בלי למחוק כלום.')
    if (replace && !confirm('בטוח? כל החומרים וההתקדמות הנוכחיים במכשיר יימחקו ויוחלפו.')) return
    setBusy(true)
    try { const r = await importBackup(f, replace ? 'replace' : 'merge'); setMsg(`השחזור הושלם: ${r.added} פריטים נוספו, ${r.skipped} כבר היו קיימים.`) } catch (e) { setMsg('שגיאה: ' + (e instanceof Error ? e.message : e)) } finally { setBusy(false) }
  }
  const days = last ? Math.floor((Date.now() - last) / 864e5) : null
  return (
    <Card id="backup" icon={<Database />} title="גיבוי והעברה בין מכשירים">
      <p className="text-sm text-muted">כל המידע שמור רק במכשיר הזה. הגיבוי יוצר קובץ אחד עם כל החומרים, ההערות וההתקדמות. כדי להעביר לטלפון או למחשב, שמור את הקובץ (למשל ב-iCloud Drive) ושחזר אותו במכשיר השני.</p>
      <p className={`mt-2 text-sm font-medium ${days === null || days > 7 ? 'text-amber-700' : 'text-emerald-700'}`}>{days === null ? 'עוד לא עשית גיבוי.' : days === 0 ? 'גיבוי אחרון: היום' : `גיבוי אחרון: לפני ${days} ימים`}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-primary" onClick={doExport} disabled={busy}><Download size={16} /> יצירת גיבוי</button>
        <button className="btn-soft" onClick={() => input.current?.click()} disabled={busy}><Upload size={16} /> שחזור מגיבוי</button>
        <input ref={input} type="file" accept=".zip" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = '' }} />
      </div>
      {msg && <p className="mt-3 text-sm">{msg}</p>}
      <p className="mt-2 text-xs text-muted">מפתח ה-AI לא נשמר בקובץ הגיבוי.</p>
    </Card>
  )
}

function AISettings() {
  const [c, setC] = useState<AIConfig | null>(null)
  const [test, setTest] = useState('')
  useEffect(() => { void getAIConfig().then(setC) }, [])
  if (!c) return null
  const set = (p: Partial<AIConfig>) => setC({ ...c, ...p })
  const save = async () => { await saveAIConfig(c); setTest('נשמר.') }
  const check = async () => {
    await saveAIConfig(c)
    const p = getProvider(c)
    if (!p) return setTest('חסר ספק, מפתח או מודל.')
    setTest('בודק…')
    try { const r = await p.chat('ענה במילה אחת.', [{ role: 'user', content: 'כתוב "עובד" בעברית.' }]); setTest('החיבור עובד: ' + r.slice(0, 40)) } catch (e) { setTest('החיבור נכשל: ' + (e instanceof Error ? e.message : e)) }
  }
  return (
    <Card id="ai" icon={<Bot />} title="מורה AI (לא חובה)">
      <p className="mb-3 text-sm text-muted">כל האפליקציה עובדת בלי AI. אם תחבר ספק, המורה האישי יסביר בשפה חופשית ויוכל לבדוק תשובות פתוחות. המפתח נשמר רק במכשיר הזה, והשימוש מחויב בחשבון שלך אצל הספק.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className="mb-1 block text-sm font-semibold">ספק</span>
          <select className="input" value={c.provider} onChange={(e) => { const p = e.target.value as ProviderId; set({ provider: p, model: c.model || DEFAULT_MODELS[p] }) }}>
            <option value="none">ללא AI</option>
            <option value="anthropic">Anthropic (Claude)</option>
            <option value="openai-compatible">ספק תואם OpenAI (OpenAI, OpenRouter, Groq ועוד)</option>
          </select>
        </label>
        {c.provider !== 'none' && <label><span className="mb-1 block text-sm font-semibold">מודל</span><input className="input" dir="ltr" value={c.model} onChange={(e) => set({ model: e.target.value })} placeholder={DEFAULT_MODELS[c.provider] || 'שם המודל'} /></label>}
        {c.provider !== 'none' && <label className="sm:col-span-2"><span className="mb-1 block text-sm font-semibold">מפתח API</span><input className="input" dir="ltr" type="password" value={c.apiKey} onChange={(e) => set({ apiKey: e.target.value })} placeholder="sk-…" autoComplete="off" /></label>}
        {c.provider === 'openai-compatible' && <label className="sm:col-span-2"><span className="mb-1 block text-sm font-semibold">כתובת השרת</span><input className="input" dir="ltr" value={c.baseUrl} onChange={(e) => set({ baseUrl: e.target.value })} /></label>}
      </div>
      <div className="mt-4 flex gap-2"><button className="btn-primary" onClick={save}>שמירה</button>{c.provider !== 'none' && <button className="btn-soft" onClick={check}>בדיקת חיבור</button>}</div>
      {test && <p className="mt-2 text-sm">{test}</p>}
    </Card>
  )
}

function WorksSettings() {
  const custom = useLiveQuery(() => db.customWorks.toArray(), [], [])
  const [f, setF] = useState({ title: '', author: '', genre: 'poetry' as Genre, literature: 'hebrew' as 'hebrew' | 'world', tagline: '', aliases: '' })
  const add = async () => {
    if (!f.title.trim() || !f.author.trim()) return
    const id = 'w-' + uid().slice(0, 8)
    const empty = { short: [], detailed: [], simple: [], exam: [], deep: [] }
    const work: Work = { id, title: f.title.trim(), author: f.author.trim(), genre: f.genre, literature: f.literature, tagline: f.tagline.trim() || 'עמוד לימוד חדש. החומרים שתעלה ישויכו לכאן.', aliases: [f.title.trim(), ...f.aliases.split(',').map((s) => s.trim()).filter(Boolean)], coverColor: ['from-sky-500 to-indigo-600', 'from-orange-400 to-rose-500', 'from-violet-500 to-fuchsia-600', 'from-teal-400 to-cyan-600'][custom.length % 4], explanations: empty, chapters: [], characters: [], motifs: [], themes: [], interpretations: [], quotes: [], questions: [], flashcards: [], videos: [], sources: [] }
    await db.customWorks.add({ id, work, createdAt: Date.now() })
    setF({ ...f, title: '', author: '', tagline: '', aliases: '' })
  }
  return (
    <Card id="works" icon={<Library />} title="ניהול יצירות">
      <p className="mb-3 text-sm text-muted">יצירה חדשה מקבלת עמוד משלה, וקבצים שתעלה עליה ישויכו אליה אוטומטית לפי השם והמילים שתכתוב כאן. אין צורך לשנות קוד.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <input className="input" placeholder="שם היצירה" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <input className="input" placeholder="שם היוצר/ת" value={f.author} onChange={(e) => setF({ ...f, author: e.target.value })} />
        <select className="input" value={f.genre} onChange={(e) => setF({ ...f, genre: e.target.value as Genre })}>{Object.entries(GENRE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select className="input" value={f.literature} onChange={(e) => setF({ ...f, literature: e.target.value as 'hebrew' | 'world' })}><option value="hebrew">ספרות עברית</option><option value="world">ספרות עולם</option></select>
        <input className="input sm:col-span-2" placeholder="משפט תיאור קצר (לא חובה)" value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} />
        <input className="input sm:col-span-2" placeholder="מילים לזיהוי אוטומטי, מופרדות בפסיקים (שמות דמויות למשל)" value={f.aliases} onChange={(e) => setF({ ...f, aliases: e.target.value })} />
      </div>
      <button className="btn-primary mt-3" onClick={add} disabled={!f.title.trim() || !f.author.trim()}>הוספת יצירה</button>
      {custom.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-100 text-sm">
          {custom.map((c) => <li key={c.id} className="flex items-center justify-between py-2"><span><b>{c.work.title}</b> · {c.work.author}</span><button className="text-rose-600" onClick={() => confirm(`למחוק את עמוד היצירה "${c.work.title}"? הקבצים ששויכו אליה לא יימחקו.`) && db.customWorks.delete(c.id)}>מחיקה</button></li>)}
        </ul>
      )}
    </Card>
  )
}

function StorageInfo() {
  const [est, setEst] = useState<{ usage?: number; quota?: number }>({})
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => { void navigator.storage?.estimate?.().then(setEst); void navigator.storage?.persisted?.().then(setPersisted) }, [])
  const mb = (n?: number) => (n ? `${(n / 1e6).toFixed(0)}MB` : '—')
  return (
    <Card id="storage" icon={<HardDrive />} title="אחסון במכשיר">
      <p className="text-sm">בשימוש: <b>{mb(est.usage)}</b> מתוך כ-{mb(est.quota)} זמינים.</p>
      <p className="mt-1 flex items-center gap-1.5 text-sm">{persisted ? <><ShieldCheck size={16} className="text-emerald-600" /> האחסון מוגן ממחיקה אוטומטית.</> : <>האחסון עדיין לא מוגן. <button className="font-semibold text-brand-600" onClick={async () => setPersisted(await requestPersistentStorage())}>בקש הגנה</button></>}</p>
      <p className="mt-2 text-xs text-muted">באייפון, הוסף את האפליקציה למסך הבית ועשה גיבוי מדי פעם. iOS עלול למחוק נתונים של אתרים שלא נפתחו זמן רב.</p>
    </Card>
  )
}
