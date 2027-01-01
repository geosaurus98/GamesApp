// Registers the offline worker and, when a newer version has taken over from
// the one this page was loaded with, offers to reload.

function offerReload() {
  if (document.getElementById('update-bar')) return;
  const bar = document.createElement('div');
  bar.id = 'update-bar';
  bar.className = 'update-bar';
  bar.setAttribute('role', 'status');
  const button = (text, label, run) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = text;
    if (label) el.setAttribute('aria-label', label);
    el.addEventListener('click', run);
    return el;
  };
  const text = document.createElement('span');
  text.textContent = 'Update ready';
  bar.append(text, button('Reload', '', () => location.reload()), button('✕', 'Not now', () => bar.remove()));
  document.body.append(bar);
}

export function startOffline(worker) {
  if (!('serviceWorker' in navigator)) return;
  // The very first visit also gets a controller, which isn't an update.
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled) offerReload();
    controlled = true;
  });
  navigator.serviceWorker.register(worker).then((registration) => {
    // An installed app is often just brought back, not reopened, so look again.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {});
    });
  }).catch(() => {});
}
