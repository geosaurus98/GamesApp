// What every game page does the same way: start-up, menus and win screens,
// the play clock, daily/practice tabs, and help for screen readers.
import { load, store, dayNumber } from './util.js';
import { backToGames } from './back.js';
import { RECENT_KEY, setUpStats } from './stats.js';

// A game page kept in memory by the browser must not save its old state over a
// backup restored since it was opened.
const RESTORED_KEY = 'app.restored.v1';
const restoredAt = load(RESTORED_KEY, null);
const outOfDate = () => load(RESTORED_KEY, null) !== restoredAt;
window.addEventListener('pageshow', () => outOfDate() && location.reload());

export const $ = (id) => document.getElementById(id);

// Call once at the top of each game. `id` is the game's id in games.js.
export function startPage(id) {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../../sw.js').catch(() => {});
  setUpStats();
  store(RECENT_KEY, { ...load(RECENT_KEY, {}), [id]: Date.now() });
  wireDialogs(id);
  backToGames();
}

function button(tag, text, attrs = {}) {
  const el = Object.assign(document.createElement(tag), { className: 'btn wide', textContent: text });
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

// Every ☰ menu ends with the same three buttons and every end-of-game screen
// (data-end) can go back to the games. Dialogs close from [data-close] or a
// tap outside.
function wireDialogs(id) {
  $('menu')?.append(
    button('a', 'All my stats', { href: `../../stats/#${id}` }),
    button('a', 'Back to games', { href: '../../' }),
    button('button', 'Close', { 'data-close': '' }),
  );
  for (const dialog of document.querySelectorAll('dialog[data-end]')) {
    dialog.insertBefore(button('a', 'Back to games', { href: '../../' }), dialog.querySelector(':scope > [data-close]'));
  }
  for (const dialog of document.querySelectorAll('dialog')) {
    const title = dialog.querySelector('h2, .banner');
    if (title) dialog.setAttribute('aria-labelledby', title.id ||= `${dialog.id}-title`);
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
    });
  }
}

export const dialogOpen = () => !!document.querySelector('dialog[open]');

// Ask before throwing away a game in progress. Returns true to go ahead.
export const okToReplace = (inProgress) => !inProgress || confirm('Start a new game? Your current one will be lost.');

// Counts play time while the page is visible. running() returns the state to
// time, or null when nothing should be counted.
export function playClock(running, paint) {
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    const state = document.visibilityState === 'visible' ? running() : null;
    if (state) {
      state.elapsedMs += now - last;
      paint();
    }
    last = now;
  }, 500);
  document.addEventListener('visibilitychange', () => { last = performance.now(); });
}

// Ctrl+Z / Cmd+Z on a real keyboard.
export function undoKey(undo) {
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
      e.preventDefault();
      undo();
    }
  });
}

// Save when the app is hidden or closed.
export function saveOnHide(save) {
  const safely = () => outOfDate() || save();
  document.addEventListener('visibilitychange', safely);
  window.addEventListener('pagehide', safely);
}

// Daily / Practice tabs. Links from the home screen's Today section add
// ?daily so they always open the daily puzzle.
export function dailyTabs(key, day, onSwitch) {
  if (new URLSearchParams(location.search).has('daily')) {
    store(key, 'daily');
    // Used once, so that a reload keeps whichever tab is open.
    history.replaceState(history.state, '', location.pathname);
  }
  // A page left open over midnight gets the new puzzle when you come back.
  const rollOver = () => {
    if (document.visibilityState === 'visible' && dayNumber() !== day) location.reload();
  };
  document.addEventListener('visibilitychange', rollOver);
  window.addEventListener('pageshow', rollOver);
  const tabs = {
    mode: load(key, 'daily'),
    set(mode) {
      tabs.mode = mode;
      store(key, mode);
      tabs.render();
    },
    render() {
      $('tab-daily').textContent = `Daily #${day + 1}`;
      for (const mode of ['daily', 'practice']) {
        $(`tab-${mode}`).classList.toggle('on', tabs.mode === mode);
        $(`tab-${mode}`).setAttribute('aria-pressed', String(tabs.mode === mode));
      }
    },
  };
  for (const mode of ['daily', 'practice']) {
    $(`tab-${mode}`).addEventListener('click', () => {
      if (tabs.mode !== mode) onSwitch(mode);
    });
  }
  return tabs;
}

// The card over an arcade game's board: start, paused and game over. `label`
// is what its button says; a finished game also offers the way home.
export function arcadeOverlay(onButton) {
  const home = button('a', 'Back to games', { href: '../../' });
  $('overlay-btn').after(home);
  // The tap that paused the game can land on this button as it appears, so
  // ignore a click whose press started somewhere else.
  let press = null;
  window.addEventListener('pointerdown', (e) => { press = { target: e.target, at: performance.now() }; }, true);
  $('overlay-btn').addEventListener('click', (e) => {
    const strayTap = press && press.target !== e.currentTarget && performance.now() - press.at < 500;
    if (!strayTap) onButton();
  });
  return {
    show(title, text, label, over = false) {
      $('overlay-title').textContent = title;
      $('overlay-text').textContent = text;
      $('overlay-btn').textContent = label;
      home.hidden = !over;
      $('overlay').hidden = false;
    },
    hide() { $('overlay').hidden = true; },
  };
}

// Read something out without showing it.
export function announce(text) {
  let live = $('sr-live');
  if (!live) {
    live = Object.assign(document.createElement('div'), { id: 'sr-live', className: 'sr-only' });
    live.setAttribute('role', 'status');
    document.body.append(live);
  }
  live.textContent = text;
}

// One Tab stop for a grid of buttons, with arrow keys to move around it.
export function arrowKeyGrid(container, cells, columns) {
  const focusable = (el) => {
    container.querySelector('[tabindex="0"]')?.setAttribute('tabindex', '-1');
    el.tabIndex = 0;
  };
  container.addEventListener('focusin', (e) => {
    if (cells().includes(e.target)) focusable(e.target);
  });
  container.addEventListener('keydown', (e) => {
    const list = cells();
    const i = list.indexOf(document.activeElement);
    const cols = columns();
    const step = { ArrowUp: -cols, ArrowDown: cols, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (i < 0 || !step) return;
    e.preventDefault();
    e.stopPropagation();
    const next = i + step;
    const sameRow = Math.floor(next / cols) === Math.floor(i / cols);
    if (list[next] && (Math.abs(step) !== 1 || sameRow || cols === 1)) list[next].focus();
  });
  return () => {
    cells().forEach((el, i) => { el.tabIndex = i ? -1 : 0; });
  };
}
