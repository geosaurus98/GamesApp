// App-wide settings, shared by every page. shared/theme.js reads the same
// key for the look; feedback.js reads it for sound and vibration.
import { load, store } from './util.js';

export const SETTINGS_KEY = 'app.settings.v1';
export const DEFAULTS = {
  theme: 'auto', // auto | light | dark
  contrast: false,
  symbols: true, // marks as well as colours
  sound: false,
  vibration: true,
};

export const readSettings = () => ({ ...DEFAULTS, ...load(SETTINGS_KEY, {}) });

export function saveSettings(change) {
  const next = { ...readSettings(), ...change };
  store(SETTINGS_KEY, next);
  window.applyTheme?.();
  return next;
}
