// Sends the daily practice notification. Run by .github/workflows/remind.yml.
// LITERA_PUSH is the value the app showed under Settings → Daily reminder:
// the device's own push subscription and VAPID keys, kept as a GitHub secret.
import webpush from 'web-push'
import { lordOfTheFlies } from '../src/content/works/lord-of-the-flies/index'

const raw = process.env.LITERA_PUSH
if (!raw) { console.log('LITERA_PUSH is not set: nothing to send.'); process.exit(0) }
const b = JSON.parse(raw) as { subscription: webpush.PushSubscription; vapidPublic: string; vapidPrivate: string; hour: number; minute: number }

const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jerusalem' }))
const mins = now.getHours() * 60 + now.getMinutes()
const target = b.hour * 60 + (b.minute || 0)
const force = process.env.FORCE === 'true'
// The job runs every 30 minutes; send only in the half hour that starts at the chosen time.
if (!force && !(mins >= target && mins < target + 30)) { console.log(`Not time yet (${now.toTimeString().slice(0, 5)} Israel, target ${b.hour}:${String(b.minute || 0).padStart(2, '0')}).`); process.exit(0) }

// Same "daily challenge" the home screen shows.
const qs = lordOfTheFlies.questions.filter((q) => q.type !== 'open')
const q = qs[Math.floor(Date.now() / 864e5) % qs.length]
const prompt = q.prompt.length > 110 ? q.prompt.slice(0, 107) + '…' : q.prompt
const payload = JSON.stringify({ title: '📚 הגיע הזמן לתרגל!', body: `האתגר של היום: ${prompt}`, path: '#/' })

webpush.setVapidDetails('mailto:litera-reminder@users.noreply.github.com', b.vapidPublic, b.vapidPrivate)
try {
  const r = await webpush.sendNotification(b.subscription, payload, { TTL: 6 * 3600, urgency: 'normal' })
  console.log('Sent, status', r.statusCode)
} catch (e) {
  const err = e as { statusCode?: number; body?: string }
  console.error('Push failed', err.statusCode, err.body)
  if (err.statusCode === 404 || err.statusCode === 410) console.error('The subscription expired. In the app: Settings → Daily reminder → turn on again, and replace the LITERA_PUSH secret.')
  process.exit(1)
}
