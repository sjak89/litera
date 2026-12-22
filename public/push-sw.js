// Daily practice reminder: shown when the free GitHub Actions job sends a push.
self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { body: event.data && event.data.text() } }
  const scope = self.registration.scope
  event.waitUntil(self.registration.showNotification(d.title || '📚 LITERA', {
    body: d.body || 'הגיע הזמן ל-20 דקות תרגול לבגרות',
    icon: scope + 'icon-192.png',
    badge: scope + 'icon-192.png',
    tag: 'litera-daily',
    data: { url: scope + (d.path || '#/practice') },
  }))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus() } }
    return self.clients.openWindow(url)
  }))
})
