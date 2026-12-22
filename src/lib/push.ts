// Real daily notifications without a server of our own:
// the device creates its own VAPID key pair and push subscription, and the
// student stores them once as a GitHub secret. A scheduled GitHub Actions job
// (free on a public repo) then sends one push a day. Nothing secret is in the code.

const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0))

export type PushSupport = 'ok' | 'not-installed' | 'unsupported'

export function pushSupport(): PushSupport {
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent)
  if (isIOS && !standalone) return 'not-installed'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isIOS ? 'not-installed' : 'unsupported'
  return 'ok'
}

export interface PushBundle { subscription: PushSubscriptionJSON; vapidPublic: string; vapidPrivate: string; hour: number; minute: number }

/** Asks permission (must run from a tap), subscribes, and returns the one value to store as the GitHub secret. */
export async function createPushBundle(time: string): Promise<string> {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('לא ניתן אישור להתראות. אפשר לשנות בהגדרות האייפון ← התראות ← LITERA.')
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const pub = b64url(await crypto.subtle.exportKey('raw', keys.publicKey))
  const jwk = await crypto.subtle.exportKey('jwk', keys.privateKey)
  const reg = await navigator.serviceWorker.ready
  const old = await reg.pushManager.getSubscription()
  if (old) await old.unsubscribe()
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64url(pub) })
  const [hour, minute] = time.split(':').map(Number)
  const bundle: PushBundle = { subscription: sub.toJSON(), vapidPublic: pub, vapidPrivate: jwk.d!, hour, minute }
  return JSON.stringify(bundle)
}

export async function testLocalNotification() {
  const reg = await navigator.serviceWorker.ready
  await reg.showNotification('📚 LITERA', { body: 'ככה תיראה התזכורת היומית', icon: reg.scope + 'icon-192.png', tag: 'litera-test' })
}

/** github.com/<owner>/<repo> derived from <owner>.github.io/<repo>/ */
export function repoSecretsUrl(): string | null {
  const m = location.hostname.match(/^([^.]+)\.github\.io$/)
  const repo = location.pathname.split('/').filter(Boolean)[0]
  return m && repo ? `https://github.com/${m[1]}/${repo}/settings/secrets/actions/new` : null
}
