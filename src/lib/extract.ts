// Text extraction for every supported format, entirely in the browser.
// Nothing is sent to any server.
import JSZip from 'jszip'
import { fixVisualHebrew } from './hebrew'

export type ExtractResult = { pages: string[]; method: 'text' | 'ocr' | 'mixed' | 'none' }

export const SUPPORTED = ['pdf', 'docx', 'pptx', 'xlsx', 'txt', 'md', 'jpg', 'jpeg', 'png', 'webp']
export const ACCEPT = '.pdf,.docx,.pptx,.xlsx,.txt,.md,.jpg,.jpeg,.png,.webp,.doc,.ppt,.xls'

export function extOf(name: string) {
  const m = /\.([^.]+)$/.exec(name.toLowerCase())
  return m ? m[1] : ''
}

export async function sha256(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer()
  const hash = await crypto.subtle.digest('SHA-256', buf)
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

type Progress = (msg: string) => void

export async function extractText(file: Blob, ext: string, progress: Progress = () => {}): Promise<ExtractResult> {
  switch (ext) {
    case 'txt':
    case 'md':
      return { pages: [await file.text()], method: 'text' }
    case 'docx':
      return extractDocx(file)
    case 'pptx':
      return extractPptx(file)
    case 'xlsx':
      return extractXlsx(file)
    case 'pdf':
      return extractPdf(file, progress)
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'webp':
      progress('מזהה טקסט בתמונה (OCR)…')
      return { pages: [await ocr(file)], method: 'ocr' }
    case 'doc':
    case 'ppt':
    case 'xls':
      throw new Error('פורמט Office ישן (‎.' + ext + '). הקובץ המקורי נשמר, אבל כדי לחלץ ממנו טקסט צריך לשמור אותו מחדש כ-‎.' + ext + 'x (למשל ב-Word: "שמירה בשם").')
    default:
      throw new Error('סוג קובץ לא נתמך: ' + (ext || 'ללא סיומת'))
  }
}

async function extractDocx(file: Blob): Promise<ExtractResult> {
  const mammoth = await import('mammoth')
  const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
  return { pages: [value], method: 'text' }
}

const xmlText = (xml: string, tag: string) =>
  [...xml.matchAll(new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, 'g'))].map((m) => decodeXml(m[1]))

function decodeXml(s: string) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
}

async function extractPptx(file: Blob): Promise<ExtractResult> {
  const zip = await JSZip.loadAsync(file)
  const slides = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(/(\d+)\.xml/.exec(a)![1]) - Number(/(\d+)\.xml/.exec(b)![1]))
  const pages: string[] = []
  for (const s of slides) {
    const xml = await zip.file(s)!.async('string')
    // keep paragraph breaks
    const paras = xml.split(/<\/a:p>/).map((p) => xmlText(p, 'a:t').join('')).filter(Boolean)
    pages.push(paras.join('\n'))
  }
  return { pages, method: 'text' }
}

async function extractXlsx(file: Blob): Promise<ExtractResult> {
  const zip = await JSZip.loadAsync(file)
  const shared = zip.file('xl/sharedStrings.xml')
  const strings = shared ? xmlText(await shared.async('string'), 't') : []
  const sheets = Object.keys(zip.files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()
  const pages: string[] = []
  for (const s of sheets) {
    const xml = await zip.file(s)!.async('string')
    const rows = xml.split('</row>').map((row) =>
      [...row.matchAll(/<c[^>]*?(t="(\w+)")?[^>]*>(?:<f>[^<]*<\/f>)?<v>([^<]*)<\/v>/g)]
        .map((m) => (m[2] === 's' ? strings[Number(m[3])] ?? '' : m[3]))
        .join(' | '),
    )
    pages.push(rows.filter(Boolean).join('\n'))
  }
  return { pages, method: 'text' }
}

async function extractPdf(file: Blob, progress: Progress): Promise<ExtractResult> {
  const pdfjs = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const pages: string[] = []
  let ocrPages = 0
  for (let i = 1; i <= doc.numPages; i++) {
    progress(`קורא עמוד ${i} מתוך ${doc.numPages}…`)
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    let line = ''
    const lines: string[] = []
    for (const item of content.items) {
      if (!('str' in item)) continue
      line += item.str
      if (item.hasEOL) {
        lines.push(line)
        line = ''
      } else line += ' '
    }
    if (line.trim()) lines.push(line)
    let text = fixVisualHebrew(lines.join('\n')).trim()
    // A page with (almost) no text layer is a scan: render it and OCR.
    if (text.replace(/\s/g, '').length < 20) {
      progress(`עמוד ${i} סרוק. מזהה טקסט (OCR)…`)
      const viewport = page.getViewport({ scale: 2 })
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise
      const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), 'image/png'))
      text = await ocr(blob)
      ocrPages++
    }
    pages.push(text)
  }
  const method = ocrPages === 0 ? 'text' : ocrPages === doc.numPages ? 'ocr' : 'mixed'
  return { pages, method }
}

/** OCR with Tesseract, Hebrew + English. Engine and language data ship with
 *  the app (public/tesseract), so this works offline. */
export async function ocr(image: Blob): Promise<string> {
  const { createWorker } = await import('tesseract.js')
  const base = new URL('./tesseract/', document.baseURI).href
  const worker = await createWorker(['heb', 'eng'], 1, {
    workerPath: base + 'worker.min.js',
    corePath: base,
    langPath: base + 'lang',
    gzip: true,
  })
  try {
    const { data } = await worker.recognize(image)
    return data.text.trim()
  } finally {
    await worker.terminate()
  }
}
