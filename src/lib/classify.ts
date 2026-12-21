// Rule-based document analysis. It runs offline and never guesses silently:
// anything it isn't sure about is sent to "needs review" for the student.
import type { Concept, DocKind, Work } from '../content/types'
import { normalize } from './hebrew'

export interface Classification {
  works: { id: string; score: number }[]
  concepts: string[]
  themes: string[]
  hasQuestions: boolean
  kindGuess: DocKind
  reviewReasons: string[]
}

function count(hay: string, needle: string) {
  const n = normalize(needle)
  if (!n) return 0
  let c = 0
  let i = hay.indexOf(n)
  while (i !== -1) {
    c++
    i = hay.indexOf(n, i + n.length)
  }
  return c
}

const KIND_RULES: [DocKind, RegExp][] = [
  ['bagrut', /בגרות|שאלון|בחינת הבגרות|מבחן/],
  ['lesson-plan', /מערך שיעור|מערכי שיעור/],
  ['presentation', /מצגת/],
  ['worksheet', /דף עבודה|מטלה|שאלות על|ענו על|ענה על/],
  ['analysis', /ניתוח|פרשנות|עיון/],
  ['summary', /סיכום|תמצית|תקציר/],
  ['essay', /עבודה בנושא|עבודה/],
]

export function classify(name: string, text: string, works: Work[], concepts: Concept[], ext: string): Classification {
  const hay = normalize(name + ' ' + text)
  const nameN = normalize(name)
  const reviewReasons: string[] = []

  const scored = works
    .map((w) => {
      let score = 0
      // Title or author in the file name is strong evidence.
      if (nameN.includes(normalize(w.title))) score += 10
      if (nameN.includes(normalize(w.author.split(' ').slice(-1)[0]))) score += 5
      score += count(hay, w.title) * 3
      score += count(hay, w.author) * 3
      // multi-word aliases ("lord of the flies") are much stronger than a single name
      for (const a of w.aliases) score += Math.min(count(hay, a), 5) * (a.trim().includes(' ') ? 3 : 1)
      return { id: w.id, score }
    })
    .filter((s) => s.score >= 3)
    .sort((a, b) => b.score - a.score)

  const conceptHits = concepts.filter((c) => count(hay, c.term) > 0).map((c) => c.id)
  const themeHits = new Set<string>()
  for (const w of works.filter((w) => scored.some((s) => s.id === w.id))) {
    for (const m of w.motifs) if (count(hay, m.name.replace(/^ה/, '').replace(/[()"]/g, '').split(' ')[0]) > 0) themeHits.add(m.name)
    for (const t of w.themes) if (count(hay, t.name.split(':')[0]) > 0) themeHits.add(t.name)
  }

  const hasQuestions = /\?|שאלה|שאלות|הסבר|נמק|תאר|הדגם/.test(text)
  let kindGuess: DocKind = 'other'
  for (const [k, re] of KIND_RULES) if (re.test(name) || re.test(text.slice(0, 600))) { kindGuess = k; break }
  if (kindGuess === 'other' && ['png', 'jpg', 'jpeg', 'webp'].includes(ext)) kindGuess = 'infographic'
  if (kindGuess === 'other' && ext === 'pptx') kindGuess = 'presentation'
  if (kindGuess === 'other' && hasQuestions) kindGuess = 'worksheet'

  if (!text.trim()) reviewReasons.push('לא נמצא טקסט בקובץ')
  if (scored.length === 0) reviewReasons.push('לא זוהתה יצירה. צריך לשייך ידנית')
  else if (scored[0].score < 8) reviewReasons.push('השיוך ליצירה לא ודאי')
  if (scored.length > 1 && scored[1].score > scored[0].score * 0.6) reviewReasons.push('הקובץ עשוי להתאים ליותר מיצירה אחת')
  if (kindGuess === 'other') reviewReasons.push('לא זוהה סוג המסמך')

  return { works: scored, concepts: conceptHits, themes: [...themeHits], hasQuestions, kindGuess, reviewReasons }
}
