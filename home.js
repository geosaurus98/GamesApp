import {
  CATEGORIES, DAILY_GAMES, GAMES, continueList, yourGames,
} from './shared/games.js';
import { FAVOURITES_KEY, RECENT_KEY, setUpStats } from './shared/stats.js';
import { dayNumber, load, store } from './shared/util.js';

const CATEGORY_KEY = 'app.category.v1';
const YOURS = '★ Yours';
const HOLD_MS = 450;

const $ = (id) => document.getElementById(id);
const get = (key) => load(key, null);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const emoji = (game) => {
  const node = el('span', { className: 'emoji', textContent: game.emoji });
  node.setAttribute('aria-hidden', 'true');
  return node;
};
const url = (game) => `games/${game.id}/`;

// ---------- Today ----------

function streakText({ status, streak }) {
  if (!streak) return '';
  const days = `🔥 ${streak} day${streak === 1 ? '' : 's'}`;
  return status === 'done' ? days : `${days}, play to keep it`;
}

function renderToday() {
  const now = new Date();
  const today = dayNumber(now);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const minutes = Math.ceil((midnight - now) / 60000);
  $('next-puzzles').textContent = `new puzzles in ${Math.floor(minutes / 60)}h ${minutes % 60}m`;

  $('today').replaceChildren(...DAILY_GAMES.map((game) => {
    const t = game.today(get, today);
    const detail = [t.note, streakText(t)].filter(Boolean).join(' · ') || "Today's puzzle is ready";
    return el(
      'a',
      { className: 'row', href: `${url(game)}?daily` },
      emoji(game),
      el('span', { className: 'what' }, el('b', { textContent: game.name }), el('small', { textContent: detail })),
      el('span', {
        className: `pill ${t.status}`,
        textContent: { new: 'Play', started: 'Continue', done: '✓ Done' }[t.status],
      }),
    );
  }));
}

// ---------- Continue ----------

function renderContinue() {
  const list = continueList(get, get(RECENT_KEY) ?? {});
  $('continue-section').hidden = !list.length;
  $('continue').replaceChildren(...list.map(({ game, note }) => el(
    'a',
    { className: 'resume', href: url(game) },
    emoji(game),
    el('b', { textContent: game.name }),
    el('small', { textContent: note }),
  )));
}

// ---------- games ----------

let category = get(CATEGORY_KEY) ?? YOURS;
if (!CATEGORIES.includes(category)) category = YOURS;

const favourites = () => get(FAVOURITES_KEY) ?? [];

// Games with saves from before "recently played" was remembered come last.
function recentlyPlayed() {
  const keys = Object.keys(localStorage);
  const played = GAMES.filter((g) => keys.some((k) => k.startsWith(g.prefix))).map((g) => [g.id, 0]);
  return { ...Object.fromEntries(played), ...get(RECENT_KEY) };
}

for (const name of [YOURS, ...CATEGORIES]) {
  const chip = el('button', { className: 'chip', textContent: name });
  chip.addEventListener('click', () => {
    category = name;
    store(CATEGORY_KEY, name);
    renderGames();
    chip.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
  $('chips').append(chip);
}

function renderGames() {
  for (const chip of $('chips').children) chip.setAttribute('aria-pressed', String(chip.textContent === category));
  const starred = favourites();
  const yours = yourGames(starred, recentlyPlayed());
  const isYours = category === YOURS;
  const list = !isYours ? GAMES.filter((g) => g.category === category) : yours.length ? yours : GAMES;
  $('tiles').replaceChildren(...list.map((game) => {
    const tile = el('a', { className: 'tile', href: url(game), draggable: false }, emoji(game), el('b', { textContent: game.name }));
    tile.dataset.id = game.id;
    if (starred.includes(game.id)) {
      const star = el('span', { className: 'star', textContent: '★' });
      star.setAttribute('role', 'img');
      star.setAttribute('aria-label', 'Favourite');
      tile.append(star);
    }
    return tile;
  }));
  $('tiles-hint').textContent = isYours && !yours.length
    ? 'Games you play will show up here. Hold a game to make it a favourite.'
    : 'Hold a game for favourites and stats.';
}

// ---------- hold a tile for options ----------

let chosen = null;
let holdTimer = 0;
let held = false;

function showOptions(game) {
  chosen = game;
  held = true;
  $('options-emoji').textContent = game.emoji;
  $('options-name').textContent = game.name;
  $('options-desc').textContent = game.desc;
  $('options-play').href = url(game);
  $('options-stats').href = `stats/#${game.id}`;
  $('options-favourite').textContent = favourites().includes(game.id) ? '★ Remove from favourites' : '☆ Add to favourites';
  if (!$('options').open) $('options').showModal();
}

const tileGame = (e) => GAMES.find((g) => g.id === e.target.closest('.tile')?.dataset.id);
let start = null;
$('tiles').addEventListener('pointerdown', (e) => {
  const game = tileGame(e);
  held = false;
  start = { x: e.clientX, y: e.clientY };
  if (game && e.button === 0) holdTimer = setTimeout(showOptions, HOLD_MS, game);
});
window.addEventListener('pointermove', (e) => {
  if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) clearTimeout(holdTimer);
});
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => clearTimeout(holdTimer));
// Android's own long-press, a right click, and the keyboard's menu key.
$('tiles').addEventListener('contextmenu', (e) => {
  const game = tileGame(e);
  if (!game) return;
  e.preventDefault();
  clearTimeout(holdTimer);
  showOptions(game);
});
// Letting go after a hold shouldn't also open the game or close the options.
window.addEventListener('click', (e) => {
  if (!held) return;
  held = false;
  if (e.detail && (e.target.closest('.tile') || e.target === $('options'))) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

$('options').addEventListener('click', (e) => {
  if (e.target === $('options')) $('options').close();
});
$('options-close').addEventListener('click', () => $('options').close());
$('options-favourite').addEventListener('click', () => {
  const list = favourites();
  store(FAVOURITES_KEY, list.includes(chosen.id) ? list.filter((id) => id !== chosen.id) : [...list, chosen.id]);
  $('options').close();
  renderGames();
});

// ---------- start ----------

function render() {
  renderToday();
  renderContinue();
  renderGames();
}

setUpStats();
render();
// Coming back from a game, or after midnight, everything may have changed.
window.addEventListener('pageshow', (e) => e.persisted && render());
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && render());
setInterval(renderToday, 30000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
