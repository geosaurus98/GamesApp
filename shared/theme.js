// Runs before the page paints (a plain script, not a module) so the chosen
// theme never flashes. It sets data-theme, data-contrast and data-symbols on
// <html>; the stylesheets do the rest.
(() => {
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  window.applyTheme = () => {
    let s = {};
    try {
      s = JSON.parse(localStorage.getItem('app.settings.v1')) ?? {};
    } catch {
      // No saved settings: use the defaults.
    }
    const root = document.documentElement;
    const theme = s.theme === 'light' || s.theme === 'dark' ? s.theme : dark.matches ? 'dark' : 'light';
    root.dataset.theme = theme;
    root.dataset.contrast = s.contrast ? 'high' : 'normal';
    root.dataset.symbols = s.symbols === false ? 'off' : 'on';
  };
  window.applyTheme();
  dark.addEventListener('change', window.applyTheme);
  // Pick up changes made on the settings page when coming back to this one.
  window.addEventListener('pageshow', window.applyTheme);
  window.addEventListener('storage', window.applyTheme);
})();
