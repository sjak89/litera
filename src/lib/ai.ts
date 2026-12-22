// Optional AI provider layer. The app never needs it: every learning
// feature works without AI. The student can plug in any provider by
// pasting their own key in Settings; it is stored only on this device.
import { getSetting, setSetting } from '../db/db'

export type ProviderId = 'none' | 'gemini' | 'anthropic' | 'openai-compatible'

export interface AIConfig {
  provider: ProviderId
  apiKey: string
  model: string
  /** for OpenAI-compatible endpoints (OpenAI, OpenRouter, Groq, Ollama…) */
  baseUrl: string
}

export const DEFAULT_AI: AIConfig = { provider: 'none', apiKey: '', model: '', baseUrl: 'https://api.openai.com/v1' }
export const DEFAULT_MODELS: Record<ProviderId, string> = { none: '', gemini: 'gemini-2.5-flash', anthropic: 'claude-opus-5-5', 'openai-compatible': '' }

export async function getAIConfig(): Promise<AIConfig> {
  return { ...DEFAULT_AI, ...(await getSetting<Partial<AIConfig>>('ai', {})) }
}
export async function saveAIConfig(c: AIConfig) {
  await setSetting('ai', c)
}
export const aiEnabled = (c: AIConfig) => c.provider !== 'none' && !!c.apiKey && !!(c.model || DEFAULT_MODELS[c.provider])

export interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
}

export interface AIProvider {
  chat(system: string, messages: ChatMsg[]): Promise<string>
}

class AnthropicProvider implements AIProvider {
  private c: AIConfig
  constructor(c: AIConfig) { this.c = c }
  async chat(system: string, messages: ChatMsg[]) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk')
    // The key belongs to the student and stays on their own device.
    const client = new Anthropic({ apiKey: this.c.apiKey, dangerouslyAllowBrowser: true })
    // Server-side fallback: if the model declines for a safety reason, the API
    // retries on a suitable model instead of returning a refusal.
    const res = await client.beta.messages
      .stream({
        model: this.c.model || DEFAULT_MODELS.anthropic,
        max_tokens: 16000,
        system,
        messages,
        output_config: { effort: 'medium' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      })
      .finalMessage()
    if (res.stop_reason === 'refusal') throw new Error('הספק סירב לענות על הבקשה הזו.')
    return res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n')
  }
}

class OpenAICompatibleProvider implements AIProvider {
  private c: AIConfig
  constructor(c: AIConfig) { this.c = c }
  async chat(system: string, messages: ChatMsg[]) {
    const res = await fetch(this.c.baseUrl.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.c.apiKey}` },
      body: JSON.stringify({ model: this.c.model, messages: [{ role: 'system', content: system }, ...messages] }),
    })
    if (!res.ok) throw new Error(`שגיאה מהספק (${res.status}): ${(await res.text()).slice(0, 200)}`)
    const data = await res.json()
    return data.choices?.[0]?.message?.content ?? ''
  }
}

// Google Gemini: has a free tier (key from aistudio.google.com, no credit card)
// and accepts audio directly, so it can hear the oral answer itself.
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta'

export interface GeminiPart { text?: string; inline_data?: { mime_type: string; data: string } }

const GEMINI_FALLBACKS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-2.0-flash']
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Optional progress reporter, e.g. for the connection test in Settings. */
export let geminiStatus: ((msg: string) => void) | null = null
export const setGeminiStatus = (fn: ((msg: string) => void) | null) => { geminiStatus = fn }

/** fetch with a time limit, so a stuck request never leaves the screen on "checking…" forever */
async function gfetch(url: string, init: RequestInit, ms = 25000): Promise<Response> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), ms)
  try { return await fetch(url, { ...init, signal: ctl.signal }) }
  catch (e) { if (ctl.signal.aborted) return new Response(JSON.stringify({ error: { status: 'TIMEOUT', message: `no answer within ${ms / 1000}s` } }), { status: 504 }); throw new Error('אין חיבור לאינטרנט, או שהבקשה נחסמה. ' + (e instanceof Error ? e.message : '')) }
  finally { clearTimeout(t) }
}

export async function geminiGenerate(c: AIConfig, system: string, contents: { role: 'user' | 'model'; parts: GeminiPart[] }[], json = false): Promise<string> {
  const models = [...new Set([c.model || DEFAULT_MODELS.gemini, ...GEMINI_FALLBACKS])]
  const body = JSON.stringify({
    system_instruction: { parts: [{ text: system }] },
    contents,
    generationConfig: json ? { responseMimeType: 'application/json', temperature: 0.2 } : { temperature: 0.6 },
  })
  let last = ''
  let quota = false
  // Google's free tier is sometimes overloaded (5xx) or out of quota for one model (429):
  // retry a moment later, then move on to the next Flash model.
  const deadline = Date.now() + 75000
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (Date.now() > deadline) break
      geminiStatus?.(`מנסה את ${model}${attempt ? ' (ניסיון נוסף)' : ''}…`)
      const res = await gfetch(`${GEMINI}/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': c.apiKey }, body,
      })
      if (res.ok) {
        const data = await res.json()
        const cand = data.candidates?.[0]
        if (!cand?.content) throw new Error(cand?.finishReason === 'SAFETY' ? 'Gemini סירב לענות על הבקשה הזו.' : 'לא התקבלה תשובה מ-Gemini.')
        return (cand.content.parts as GeminiPart[]).map((p) => p.text ?? '').join('')
      }
      last = await googleError(res)
      if (res.status === 401 || res.status === 403 || res.status === 400) throw new Error(`שגיאה מ-Gemini: ${last}`)
      if (res.status === 429) { quota = true; break }
      if (res.status === 404) break
      geminiStatus?.(`${model} עמוס (${res.status}), ממשיך…`)
      await sleep(1000)
    }
  }
  if (quota) throw new Error('הגעת למכסה החינמית של Gemini לעכשיו. נסה שוב בעוד דקה, או מחר אם נגמרה המכסה היומית.')
  throw new Error(`השרתים של Google עמוסים כרגע. נסה שוב בעוד דקה. (${last})`)
}

async function googleError(res: Response): Promise<string> {
  const t = await res.text()
  try { const e = JSON.parse(t).error; return `${res.status} ${e?.status ?? ''}: ${e?.message ?? t}`.slice(0, 300) } catch { return `${res.status}: ${t.slice(0, 200)}` }
}

/** Picks the newest Flash model this key can use (the free tier's model list changes over time). */
export async function pickGeminiModel(apiKey: string): Promise<string> {
  geminiStatus?.('בודק את המפתח מול Google…')
  const res = await gfetch(`${GEMINI}/models?pageSize=200`, { headers: { 'x-goog-api-key': apiKey } }, 15000)
  if (res.ok) {
    const data = await res.json() as { models?: { name: string; supportedGenerationMethods?: string[] }[] }
    const names = (data.models ?? []).filter((m) => m.supportedGenerationMethods?.includes('generateContent')).map((m) => m.name.replace('models/', ''))
    const flash = names.filter((n) => /^gemini-[\d.]+-flash$/.test(n))
    const ver = (n: string) => parseFloat(n.split('-')[1])
    flash.sort((a, b) => ver(b) - ver(a))
    // Stable aliases first: the newest preview models are often "high demand" on the free tier.
    const pick = ['gemini-flash-latest', 'gemini-2.5-flash'].find((m) => names.includes(m)) ?? flash[0] ?? names.find((n) => n.includes('flash'))
    if (pick) return pick
  }
  // Some keys (the newer "AQ." auth keys) may not list models: try known Flash models directly.
  let last = res.ok ? '' : await googleError(res)
  for (const m of ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.0-flash']) {
    geminiStatus?.(`מנסה את ${m}…`)
    const r = await gfetch(`${GEMINI}/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }], generationConfig: { maxOutputTokens: 5 } }) })
    if (r.ok) return m
    last = await googleError(r)
    if (r.status === 401 || r.status === 403) break
    if (r.status === 429 || r.status >= 500) return m // the key works; the model is just busy right now
  }
  throw new Error(`Google דחה את המפתח. ההודעה מ-Google: ${last}`)
}

export async function blobToBase64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer())
  let s = ''
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(s)
}

class GeminiProvider implements AIProvider {
  private c: AIConfig
  constructor(c: AIConfig) { this.c = c }
  chat(system: string, messages: ChatMsg[]) {
    return geminiGenerate(this.c, system, messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })))
  }
}

export function getProvider(c: AIConfig): AIProvider | null {
  if (!aiEnabled(c)) return null
  if (c.provider === 'gemini') return new GeminiProvider(c)
  if (c.provider === 'anthropic') return new AnthropicProvider(c)
  if (c.provider === 'openai-compatible') return new OpenAICompatibleProvider(c)
  return null
}

export const TUTOR_SYSTEM = `אתה מורה פרטי לספרות שעוזר לתלמיד/ה בתיכון בישראל להתכונן לבגרות בספרות.
כללים:
- כתוב בעברית פשוטה וברורה, כמו מורה טוב שמסביר בפעם הראשונה.
- הסתמך קודם כל על קטעי המקור שמצורפים להודעה. בסוף כל טענה שמבוססת עליהם, ציין בסוגריים מרובעים את מספר הקטע, למשל [2].
- אם המידע לא מופיע בקטעים, אמור במפורש: "זה לא מופיע בחומרים שלך". אחר כך אפשר להוסיף ידע כללי, אבל סמן אותו כ"ידע כללי, לא מהחומרים שלך".
- לעולם אל תמציא ציטוטים, מספרי עמודים או מה ש"המורה כתבה".
- עודד למידה פעילה: כשמתאים, סיים בשאלה קצרה לתלמיד.
- כשבודקים תשובה: אמור מה נכון, מה חסר, איך לשפר, ומה חשוב לזכור. הבהר שזו הערכה משוערת ולא ציון בגרות רשמי.`
