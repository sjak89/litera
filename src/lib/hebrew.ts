// Helpers for Hebrew text that comes out of PDFs and OCR.

const HEB = /[\u0590-\u05FF]/
const FINALS = 'ךםןףץ'

export function hebrewRatio(text: string): number {
  let heb = 0
  let letters = 0
  for (const ch of text) {
    if (/\p{L}/u.test(ch)) {
      letters++
      if (HEB.test(ch)) heb++
    }
  }
  return letters ? heb / letters : 0
}

export function detectLanguage(text: string): 'he' | 'en' | 'mixed' | 'unknown' {
  if (!text.trim()) return 'unknown'
  const r = hebrewRatio(text)
  if (r > 0.7) return 'he'
  if (r < 0.15) return 'en'
  return 'mixed'
}

/**
 * Many Hebrew PDFs store text in visual order, so extraction returns each
 * line reversed ("םולש" instead of "שלום"). A final letter (ם ן ץ ף ך) can
 * only end a word, so if more words *start* with one than end with one, the
 * line is almost certainly reversed.
 */
export function looksReversed(line: string): boolean {
  const words = line.split(/\s+/).map((w) => w.replace(/[^\u05D0-\u05EA]/g, '')).filter((w) => w.length > 1)
  if (words.length < 2) return false
  let start = 0
  let end = 0
  for (const w of words) {
    if (FINALS.includes(w[0])) start++
    if (FINALS.includes(w[w.length - 1])) end++
  }
  return start > end && start >= 1
}

/** Reverse a visual-order line back to logical order, keeping numbers and
 *  Latin words readable. */
export function reverseLine(line: string): string {
  const reversed = [...line].reverse().join('')
  // Runs of digits / Latin letters were reversed too; flip them back.
  return reversed
    .replace(/[0-9A-Za-z.,:/%-]{2,}/g, (m) => [...m].reverse().join(''))
    .replace(/[()[\]{}]/g, (c) => ({ '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{' })[c]!)
}

export function fixVisualHebrew(text: string): string {
  return text
    .split('\n')
    .map((l) => (looksReversed(l) ? reverseLine(l) : l))
    .join('\n')
}

/** Normalise for search: strip niqqud, punctuation, unify final letters. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/[׳']/g, "'")
    .replace(/[ך]/g, 'כ').replace(/[ם]/g, 'מ').replace(/[ן]/g, 'נ').replace(/[ף]/g, 'פ').replace(/[ץ]/g, 'צ')
    .replace(/[^\p{L}\p{N}'\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const PREFIXES = ['וה', 'שה', 'בה', 'לה', 'מה', 'כה', 'ו', 'ה', 'ב', 'ל', 'מ', 'ש', 'כ']

/** Hebrew attaches prepositions to words ("בקונכייה"); produce variants. */
export function stems(word: string): string[] {
  const out = new Set([word])
  for (const p of PREFIXES) if (word.startsWith(p) && word.length - p.length >= 2) out.add(word.slice(p.length))
  return [...out]
}
