// Links to the home screen step back to it when it's already in the history,
// so the phone's Back button leaves the app from home instead of reopening
// the last game.

const HOME = new URL('../', import.meta.url);

const isHome = (address) => {
  const url = new URL(address);
  return url.origin === HOME.origin && url.pathname.replace(/index\.html$/, '') === HOME.pathname;
};

function goHome() {
  const nav = window.navigation;
  if (nav?.currentEntry) {
    const here = nav.currentEntry.index;
    const entries = nav.entries();
    for (let i = here - 1; i >= 0; i--) {
      if (isHome(entries[i].url)) {
        history.go(i - here);
        return;
      }
    }
  } else if (document.referrer && isHome(document.referrer) && history.length > 1) {
    history.back();
    return;
  }
  location.replace(HOME);
}

export function backToGames() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link || !isHome(link.href) || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    goHome();
  });
}
