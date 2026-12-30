import {
  LEVELS, TIME_MS, pointsFor, touching, solve, newGame, addWord, score, wordOf,
} from './logic.js';
import { load, store, toast, formatTime, fillStats } from '../../shared/util.js';
import {
  $, startPage, announce, arrowKeyGrid, arcadeOverlay, dialogOpen, okToReplace, playClock, saveOnHide,
} from '../../shared/shell.js';
import { recordGame } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('word-grid');

const SAVE_KEY = 'wordgrid.save.v1';
const BEST_KEY = 'wordgrid.best.v1'; // { level: highest score }
const LEVEL_KEY = 'wordgrid.level.v1';

const board = $('board');

let words = [];
let dictionary = new Set();
let state = null;
let cells = [];
let path = []; // the squares chosen so far
let drag = null; // { id, moved }
let paused = true;

const save = () => store(SAVE_KEY, { state });
const resetFocus = arrowKeyGrid(board, () => cells, () => state.size);
const overlay = arcadeOverlay(() => {
  if (state.status === 'over') startGame();
  else resume();
});

function buildBoard() {
  board.style.setProperty('--n', state.size);
  cells = state.cells.map((letter, i) => {
    const el = document.createElement('button');
    el.className = 'letter';
    el.dataset.i = i;
    el.textContent = letter === 'QU' ? 'Qu' : letter;
    return el;
  });
  board.replaceChildren(...cells);
  resetFocus();
}

const left = () => Math.max(0, TIME_MS - state.elapsedMs);
const running = () => state?.status === 'playing' && !paused;

function renderClock() {
  $('clock').textContent = formatTime(left() + 999);
  $('clock').classList.toggle('low', left() < 20000);
}

function render() {
  const hide = state.status === 'ready' || (state.status === 'playing' && paused);
  board.classList.toggle('hidden', hide);
  cells.forEach((el, i) => {
    el.classList.toggle('on', path.includes(i));
    el.disabled = !running();
    el.setAttribute('aria-label', hide ? 'Hidden letter' : `${state.cells[i]}, row ${Math.floor(i / state.size) + 1}, column ${(i % state.size) + 1}`);
  });
  $('spelling').textContent = wordOf(state.cells, path).toUpperCase();
  $('points').textContent = `Score ${score(state)}`;
  $('found').replaceChildren(...[...state.found].reverse().map((w) => Object.assign(document.createElement('li'), { textContent: `${w} +${pointsFor(w)}` })));
  renderClock();
}

function pause() {
  if (!running()) return;
  paused = true;
  path = [];
  drag = null;
  save();
  overlay.show('Paused', 'The letters are hidden while you’re away', 'Resume');
  render();
}

function resume() {
  if (state.status === 'ready') {
    state.status = 'playing';
    recordGame('word-grid');
    save();
  }
  paused = false;
  overlay.hide();
  render();
}

function submit() {
  if (path.length > 1) {
    const why = addWord(state, path, dictionary);
    const word = wordOf(state.cells, path);
    if (why) {
      feedback('bad');
      toast(why, 900);
      announce(why);
    } else {
      feedback('place');
      announce(`${word}, ${pointsFor(word)} points`);
      save();
    }
  }
  path = [];
  render();
}

// Tap letters one at a time; tapping the last one again enters the word.
function tap(i) {
  if (!running()) return;
  if (path.at(-1) === i) {
    submit();
    return;
  }
  if (path.includes(i)) path.length = path.indexOf(i) + 1;
  else if (!path.length || touching(path.at(-1), i, state.size)) path.push(i);
  else path = [i];
  render();
}

let releasedAt = -1000;
board.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.letter');
  if (!el || drag || !running() || (e.pointerType === 'mouse' && e.button !== 0)) return;
  drag = { id: e.pointerId, from: Number(el.dataset.i), moved: false };
  el.releasePointerCapture?.(e.pointerId);
});
window.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.letter');
  if (!el) return;
  // Only the middle of a square counts, so diagonals can be swiped.
  const box = el.getBoundingClientRect();
  if (Math.hypot(e.clientX - box.x - box.width / 2, e.clientY - box.y - box.height / 2) > box.width * 0.4) return;
  const i = Number(el.dataset.i);
  if (!drag.moved) {
    if (i === drag.from) return;
    drag.moved = true;
    path = [drag.from];
  }
  if (i === path.at(-1)) return;
  if (i === path.at(-2)) path.pop();
  else if (!path.includes(i) && touching(path.at(-1), i, state.size)) path.push(i);
  else return;
  render();
});
window.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const { moved, from } = drag;
  drag = null;
  releasedAt = performance.now();
  if (moved) submit();
  else tap(from);
});
window.addEventListener('pointercancel', () => {
  drag = null;
  path = [];
  render();
});
// Keyboard and screen reader presses arrive as clicks with no press of their own.
board.addEventListener('click', (e) => {
  const el = e.target.closest('.letter');
  if (el && !dialogOpen() && (e.detail === 0 || performance.now() - releasedAt > 600)) tap(Number(el.dataset.i));
});

// ---------- the end of a round ----------

function finish() {
  state.status = 'over';
  path = [];
  drag = null;
  const points = score(state);
  const bests = load(BEST_KEY, {});
  const isBest = points > 0 && (bests[state.level] == null || points > bests[state.level]);
  if (isBest) {
    bests[state.level] = points;
    store(BEST_KEY, bests);
  }
  save();
  render();
  feedback('win');
  announce(`Time. ${points} points.`);

  const all = solve(state.cells, state.size, words);
  const missed = all.filter((w) => !state.found.includes(w)).sort((a, b) => b.length - a.length || a.localeCompare(b));
  $('result-banner').textContent = `⏱️ ${points} points`;
  fillStats($('result-stats'), [
    ['Words found', `${state.found.length} of ${all.length}`],
    ['Best', `${bests[state.level] ?? 0}${isBest ? ' ★ new!' : ''}`],
  ]);
  $('missed').textContent = missed.length ? `You missed: ${missed.slice(0, 30).join(', ')}` : '';
  overlay.show('Time’s up', `${points} points`, 'Play again', true);
  $('result').showModal();
}

playClock(() => (running() && !dialogOpen() ? state : null), () => {
  renderClock();
  if (!left()) finish();
});

// ---------- buttons & dialogs ----------

function showReady() {
  overlay.show(`${LEVELS[state.level].label} letters`, 'Make as many words as you can in three minutes', 'Start');
}

function startGame(level = state?.level ?? load(LEVEL_KEY, '4')) {
  state = newGame(level, words);
  path = [];
  paused = true;
  store(LEVEL_KEY, state.level);
  save();
  buildBoard();
  showReady();
  render();
}

const inProgress = () => state.status === 'playing';

$('new-btn').addEventListener('click', () => {
  if (okToReplace(inProgress())) startGame();
});
$('menu-btn').addEventListener('click', () => {
  pause();
  const bests = load(BEST_KEY, {});
  fillStats($('bests'), Object.entries(LEVELS).filter(([k]) => bests[k] != null).map(([k, l]) => [`Best, ${l.label}`, bests[k]]));
  $('menu').showModal();
});
for (const btn of document.querySelectorAll('[data-level]')) {
  btn.addEventListener('click', () => {
    if (!okToReplace(inProgress())) return;
    $('menu').close();
    startGame(btn.dataset.level);
  });
}
$('again-btn').addEventListener('click', () => {
  $('result').close();
  startGame();
});
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && pause());
saveOnHide(() => state && save());

// ---------- start ----------

async function start() {
  overlay.show('Word Grid', 'Loading the dictionary…', 'Start');
  $('overlay-btn').disabled = true;
  try {
    const res = await fetch('../bananagrams/words.txt');
    if (!res.ok) throw new Error(res.status);
    words = (await res.text()).split('\n').filter(Boolean);
  } catch {
    overlay.show('Word Grid', 'The dictionary didn’t load. Check your connection and reopen the game.', 'Start');
    return;
  }
  dictionary = new Set(words);
  $('overlay-btn').disabled = false;
  const saved = load(SAVE_KEY, null)?.state;
  if (saved && saved.level in LEVELS && saved.status !== 'over') {
    state = saved;
    buildBoard();
    if (state.status === 'playing') overlay.show('Paused', `${formatTime(left() + 999)} left`, 'Resume');
    else showReady();
    render();
  } else {
    startGame();
  }
}
start();
