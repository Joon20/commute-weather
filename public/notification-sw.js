self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL('/?briefing=1', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    const existing = windows.find(client => new URL(client.url).origin === self.location.origin && 'navigate' in client);
    if (existing) {
      try {
        const client = await existing.navigate(target);
        if (client) return client.focus();
      } catch {}
    }
    return self.clients.openWindow(target);
  })());
});
