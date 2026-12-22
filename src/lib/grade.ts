// Grading for open answers, written or spoken.
//
// Two levels:
//  * instant, on the device, no AI: checks which key points the answer
//    covers, whether it uses examples from the work and literary terms, and
//    (for oral answers) pace and filler words. It is a rough estimate.
//  * with an AI provider: a detailed rubric grade with feedback on what to
//    add. Still an estimate, never an official Bagrut grade.
import type { Concept, Work } from '../content/types'
import { normalize, stems } from './hebrew'
import { blobToBase64, geminiGenerate, getProvider, type AIConfig } from './ai'

export interface Criterion { name: string; score: number; max: number; note: string }
export interface GradeResult {
  score: number
  criteria: Criterion[]
  covered: boolean[]
  missing: string[]
  strengths: string[]
  improve: string[]
  summary: string
  source: 'device' | 'ai'
  stats?: { words: number; seconds?: number; wpm?: number; fillers: number }
  /** set when the AI listened to the recording itself */
  heard?: boolean
  transcript?: string
  delivery?: string[]
}

export interface GradeInput {
  prompt: string
  keyPoints: string[]
  modelAnswer?: string
  answer: string
  work?: Work
  concepts: Concept[]
  oral?: { seconds: number }
  /** the recording itself, sent to Gemini so it can hear delivery, not only the transcript */
  audio?: Blob
}

const STOP = new Set(['של', 'את', 'על', 'עם', 'הוא', 'היא', 'הם', 'זה', 'זו', 'גם', 'כי', 'אבל', 'או', 'לא', 'כל', 'מה', 'מי', 'איך', 'אם', 'יש', 'אין', 'אחד', 'אחת', 'רק', 'עוד', 'כמו', 'בין', 'אחרי', 'לפני', 'למשל', 'כלומר', 'שלו', 'שלה', 'אותו', 'אותה', 'היה', 'היתה', 'הייתה', 'להיות', 'בו', 'בה', 'לו', 'לה', 'כך', 'מול', 'אל'])
const FILLERS = ['אממ', 'אמ', 'אהה', 'אה', 'כאילו', 'כזה', 'יעני', 'בקיצור', 'נו', 'אוקיי']
const CONNECTORS = ['ראשית', 'שנית', 'בנוסף', 'לעומת', 'בניגוד', 'לכן', 'משום', 'מכיוון', 'לסיכום', 'כלומר', 'למשל', 'לדוגמה', 'אולם', 'אך', 'כך ש', 'בסוף', 'בהתחלה']

function contentWords(s: string): string[] {
  return normalize(s).split(' ').filter((w) => w.length >= 3 && !STOP.has(w))
}

/** All stems of the answer, so "בקונכייה" matches "קונכייה". */
function stemSet(s: string): Set<string> {
  const out = new Set<string>()
  for (const w of normalize(s).split(' ')) for (const st of stems(w)) if (st.length >= 2) out.add(st)
  return out
}

function covers(answer: Set<string>, point: string): boolean {
  const words = contentWords(point)
  if (!words.length) return false
  let hit = 0
  for (const w of words) if (stems(w).some((s) => answer.has(s)) || [...answer].some((a) => a.length >= 4 && (a.startsWith(w.slice(0, 4)) || w.startsWith(a.slice(0, 4))))) hit++
  return hit / words.length >= (words.length <= 3 ? 0.5 : 0.4)
}

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(n)))

export function gradeOnDevice(g: GradeInput): GradeResult {
  const ans = g.answer.trim()
  const set = stemSet(ans)
  const norm = normalize(ans)
  const words = ans.split(/\s+/).filter(Boolean).length
  const covered = g.keyPoints.map((k) => covers(set, k))
  const coverage = g.keyPoints.length ? covered.filter(Boolean).length / g.keyPoints.length : 0

  // examples from the work: character names, places, chapter titles, quotes
  const names = g.work ? [...g.work.characters.map((c) => c.name.split(' ')[0].replace(/[()]/g, '')), ...g.work.motifs.map((m) => m.name.replace(/^ה/, '').split(' ')[0])] : []
  const exampleHits = new Set(names.filter((n) => n.length >= 2 && norm.includes(normalize(n)))).size
  const hasQuote = /["״„”“]/.test(ans)
  const chapterRef = /פרק\s*\d+|בפרק|בסוף|בתחילת/.test(ans)
  const conceptHits = g.concepts.filter((c) => norm.includes(normalize(c.term.split(' ')[0]))).length
  const connectorHits = CONNECTORS.filter((c) => norm.includes(c)).length
  const fillers = FILLERS.reduce((n, f) => n + (norm.match(new RegExp(`(^| )${f}( |$)`, 'g'))?.length ?? 0), 0)

  const criteria: Criterion[] = []
  const oral = g.oral
  const cMax = oral ? 45 : 50
  criteria.push({ name: 'תוכן ונקודות מפתח', max: cMax, score: clamp(coverage * cMax * 1.1, cMax), note: `כיסית ${covered.filter(Boolean).length} מתוך ${g.keyPoints.length} נקודות` })
  criteria.push({ name: 'דוגמאות מהיצירה', max: 20, score: clamp(exampleHits * 5 + (hasQuote ? 5 : 0) + (chapterRef ? 4 : 0), 20), note: exampleHits ? `הזכרת ${exampleHits} דמויות, סמלים או מקומות${hasQuote ? ' וציטוט' : ''}` : 'לא הזכרת דמויות או אירועים מהיצירה' })
  criteria.push({ name: 'מושגים ספרותיים', max: oral ? 10 : 15, score: clamp(conceptHits * (oral ? 5 : 6) + (norm.includes('מייצג') || norm.includes('מסמל') ? 3 : 0), oral ? 10 : 15), note: conceptHits ? `השתמשת ב-${conceptHits} מושגים` : 'אפשר להוסיף מושג כמו סמל, מוטיב, אלגוריה' })
  if (oral) {
    const wpm = oral.seconds > 5 ? Math.round((words / oral.seconds) * 60) : 0
    const paceOk = wpm >= 80 && wpm <= 170
    const fluency = clamp((paceOk ? 10 : wpm ? 6 : 3) + Math.max(0, 5 - fillers), 15)
    criteria.push({ name: 'שטף ודיבור', max: 15, score: fluency, note: wpm ? `${wpm} מילים לדקה${fillers ? `, ${fillers} מילות מילוי ("אממ", "כאילו")` : ''}` : 'הקלטה קצרה מדי למדידה' })
    criteria.push({ name: 'מבנה', max: 10, score: clamp(connectorHits * 3 + (words > 60 ? 3 : 0), 10), note: connectorHits ? 'השתמשת במילות קישור' : 'חסרות מילות קישור כמו "בנוסף", "לעומת", "לסיכום"' })
  } else {
    const lenScore = words >= 120 ? 8 : words >= 70 ? 6 : words >= 35 ? 3 : 1
    criteria.push({ name: 'מבנה וניסוח', max: 15, score: clamp(lenScore + connectorHits * 2, 15), note: `${words} מילים${connectorHits ? ', עם מילות קישור' : ''}` })
  }
  const score = clamp(criteria.reduce((n, c) => n + c.score, 0), 100)
  const missing = g.keyPoints.filter((_, i) => !covered[i])
  const strengths: string[] = []
  if (coverage >= 0.6) strengths.push('כיסית את רוב הנקודות החשובות')
  if (exampleHits >= 2) strengths.push('נתת דוגמאות מהיצירה')
  if (conceptHits) strengths.push('השתמשת במושגים ספרותיים')
  if (connectorHits >= 2) strengths.push('התשובה בנויה ברצף עם מילות קישור')
  const improve: string[] = []
  if (missing.length) improve.push(`הוסף: ${missing.slice(0, 3).join('; ')}`)
  if (exampleHits < 2) improve.push('הדגם כל טענה באירוע או בדמות מהיצירה')
  if (!hasQuote && !oral) improve.push('ציטוט קצר מהיצירה מחזק את התשובה')
  if (!conceptHits) improve.push('שלב מושג ספרותי (סמל, מוטיב, אלגוריה, נקודת מפנה)')
  if (oral && fillers > 3) improve.push('נסה להחליף "אממ" ו"כאילו" בהפסקה קצרה')
  if (!oral && words < 70) improve.push('התשובה קצרה. בבגרות צריך לפרט ולנמק')
  return {
    score, criteria, covered, missing, strengths, improve, source: 'device',
    summary: score >= 85 ? 'תשובה מצוינת!' : score >= 70 ? 'תשובה טובה, עם כמה דברים להוסיף.' : score >= 50 ? 'כיוון נכון, אבל חסרים חלקים חשובים.' : 'צריך להרחיב ולהוסיף נקודות מרכזיות.',
    stats: { words, seconds: oral?.seconds, wpm: oral && oral.seconds > 5 ? Math.round((words / oral.seconds) * 60) : undefined, fillers },
  }
}

const GRADER_SYSTEM = `אתה בוחן מנוסה בבגרות בספרות בישראל. אתה בודק תשובה של תלמיד/ה ומחזיר ציון מפורט ומשוב מעשי.
החזר JSON בלבד, בלי טקסט לפניו או אחריו, במבנה:
{"score": מספר 0-100,
 "criteria": [{"name": "...", "score": מספר, "max": מספר, "note": "משפט קצר"}],
 "covered": [true/false לכל נקודת מפתח לפי הסדר],
 "strengths": ["..."], "improve": ["מה בדיוק להוסיף או לשנות, ספציפי"], "summary": "2-3 משפטים"}
קריטריונים: תוכן ונקודות מפתח (40), הדגמה מהיצירה (20), הבנה ופרשנות (20), מבנה וניסוח (20).
בתשובה בעל פה: החלף "מבנה וניסוח" ב"שטף, ביטחון ומבנה בעל פה" (20), והתייחס לתמלול כאל דיבור (אל תוריד על פיסוק).
היה הוגן ומדויק. ב-improve כתוב משפטים שהתלמיד יכול להגיד או לכתוב, למשל "הוסף שבפרק 4 האש כבתה כשעברה אונייה".
אל תמציא ציטוטים. זו הערכה משוערת, לא ציון רשמי.`

export async function gradeWithAI(cfg: AIConfig, g: GradeInput): Promise<GradeResult> {
  const provider = getProvider(cfg)
  if (!provider) throw new Error('לא הוגדר ספק AI')
  const msg = `${g.work ? `יצירה: ${g.work.title} / ${g.work.author}\n` : ''}שאלה: ${g.prompt}
סוג: ${g.oral ? `תשובה בעל פה (תמלול, ${g.oral.seconds} שניות)` : 'תשובה בכתב'}
נקודות מפתח:
${g.keyPoints.map((k, i) => `${i + 1}. ${k}`).join('\n')}
${g.modelAnswer ? `\nתשובה לדוגמה (להשוואה בלבד):\n${g.modelAnswer}\n` : ''}
התשובה של התלמיד:
"""${g.answer}"""`
  let raw: string
  const hear = cfg.provider === 'gemini' && g.oral && g.audio && g.audio.size > 0 && g.audio.size < 18e6
  if (hear) {
    const audioNote = `\n\nמצורפת ההקלטה עצמה. התמלול למעלה נעשה במכשיר ועלול להכיל טעויות: הקשב להקלטה וקבע לפיה מה התלמיד אמר.
הוסף לשורש ה-JSON גם "transcript": תמלול מדויק של ההקלטה, ו-"delivery": ["2-4 הערות על אופן הדיבור: קצב, היסוסים, ביטחון, בהירות, הפסקות"].`
    raw = await geminiGenerate(cfg, GRADER_SYSTEM, [{ role: 'user', parts: [
      { text: msg + audioNote },
      { inline_data: { mime_type: (g.audio!.type || 'audio/mp4').split(';')[0], data: await blobToBase64(g.audio!) } },
    ] }], true)
  } else if (cfg.provider === 'gemini') {
    raw = await geminiGenerate(cfg, GRADER_SYSTEM, [{ role: 'user', parts: [{ text: msg }] }], true)
  } else {
    raw = await provider.chat(GRADER_SYSTEM, [{ role: 'user', content: msg }])
  }
  const json = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)
  const p = JSON.parse(json) as Partial<GradeResult> & { transcript?: string; delivery?: string[] }
  const covered = g.keyPoints.map((_, i) => !!p.covered?.[i])
  const said = typeof p.transcript === 'string' && p.transcript.trim() ? p.transcript.trim() : g.answer
  const words = said.trim().split(/\s+/).filter(Boolean).length
  return {
    transcript: hear ? said : undefined,
    delivery: hear ? (p.delivery ?? []).map(String) : undefined,
    heard: !!hear,
    score: clamp(Number(p.score) || 0, 100),
    criteria: (p.criteria ?? []).map((c) => ({ name: String(c.name), score: Number(c.score) || 0, max: Number(c.max) || 20, note: String(c.note ?? '') })),
    covered,
    missing: g.keyPoints.filter((_, i) => !covered[i]),
    strengths: (p.strengths ?? []).map(String),
    improve: (p.improve ?? []).map(String),
    summary: String(p.summary ?? ''),
    source: 'ai',
    stats: { words, seconds: g.oral?.seconds, wpm: g.oral && g.oral.seconds > 5 ? Math.round((words / g.oral.seconds) * 60) : undefined, fillers: 0 },
  }
}

export function gradeLabel(score: number) {
  return score >= 90 ? 'מצוין' : score >= 80 ? 'טוב מאוד' : score >= 70 ? 'טוב' : score >= 55 ? 'מספיק' : 'צריך חיזוק'
}
