self.addEventListener('push', e => {
  let d = { title: 'Venda aprovada', body: '' };
  try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: '/assets/logo.jpg', badge: '/assets/logo.jpg', tag: 'venda-' + Date.now() }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : clients.openWindow('/')));
});
