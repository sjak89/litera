// Optional AI provider layer. The app never needs it: every learning
// feature works without AI. The student can plug in any provider by
// pasting their own key in Settings; it is stored only on this device.
import { getSetting, setSetting } from '../db/db'

export type ProviderId = 'none' | 'anthropic' | 'openai-compatible'

export interface AIConfig {
  provider: ProviderId
  apiKey: string
  model: string
  /** for OpenAI-compatible endpoints (OpenAI, OpenRouter, Groq, Ollama…) */
  baseUrl: string
}

export const DEFAULT_AI: AIConfig = { provider: 'none', apiKey: '', model: '', baseUrl: 'https://api.openai.com/v1' }
export const DEFAULT_MODELS: Record<ProviderId, string> = { none: '', anthropic: 'claude-opus-5-5', 'openai-compatible': '' }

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

export function getProvider(c: AIConfig): AIProvider | null {
  if (!aiEnabled(c)) return null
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
