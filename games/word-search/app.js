import {
  LEVELS, newGame, lineCells, select,
} from './logic.js';
import { load, store, formatTime, fillStats } from '../../shared/util.js';
import {
  $, startPage, announce, arrowKeyGrid, dialogOpen, okToReplace, playClock, saveOnHide,
} from '../../shared/shell.js';
import { recordGame, firstMove } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('word-search');

const SAVE_KEY = 'wordsearch.save.v1';
const BEST_KEY = 'wordsearch.best.v1'; // { level: fastest ms }
const LEVEL_KEY = 'wordsearch.level.v1';

const board = $('board');

let state = null;
let cells = [];
let anchor = null; // the first letter of a word chosen by tapping both ends
let drag = null; // { id, from, to }

const save = () => store(SAVE_KEY, { state });
const resetFocus = arrowKeyGrid(board, () => cells, () => state.size);

function buildBoard() {
  board.style.setProperty('--n', state.size);
  cells = [...state.letters].map((letter, i) => {
    const el = document.createElement('button');
    el.className = 'letter';
    el.dataset.i = i;
    el.textContent = letter;
    return el;
  });
  board.replaceChildren(...cells);
  resetFocus();
}

function renderTimer() {
  $('timer').textContent = formatTime(state.elapsedMs);
}

function render() {
  const done = new Set(state.found.flatMap((f) => lineCells(state.size, f.from, f.to)));
  const picked = new Set(drag ? lineCells(state.size, drag.from, drag.to) ?? [drag.from] : anchor == null ? [] : [anchor]);
  cells.forEach((el, i) => {
    el.classList.toggle('found', done.has(i));
    el.classList.toggle('picked', picked.has(i));
    el.setAttribute('aria-label', `${state.letters[i]}, row ${Math.floor(i / state.size) + 1}, column ${(i % state.size) + 1}${done.has(i) ? ', found' : ''}${i === anchor ? ', start of word' : ''}`);
  });
  $('words').replaceChildren(...state.words.map((word) => {
    const li = document.createElement('li');
    li.textContent = word;
    if (state.found.some((f) => f.word === word)) {
      li.className = 'done';
      li.setAttribute('aria-label', `${word}, found`);
    }
    return li;
  }));
  $('theme').textContent = `${state.theme} · ${state.found.length}/${state.words.length}`;
  renderTimer();
}

let isBest = false;
function tryWord(a, b) {
  const word = select(state, a, b);
  if (!word) return false;
  if (firstMove(state, 0)) recordGame('word-search');
  announce(`Found ${word}. ${state.words.length - state.found.length} to go.`);
  if (state.status === 'won') {
    recordGame('word-search', { played: false, won: true });
    const bests = load(BEST_KEY, {});
    isBest = bests[state.level] == null || state.elapsedMs < bests[state.level];
    if (isBest) {
      bests[state.level] = state.elapsedMs;
      store(BEST_KEY, bests);
    }
    feedback('win');
    setTimeout(showResult, 600);
  } else {
    feedback('place');
  }
  save();
  return true;
}

// Tapping the first and last letters works as well as swiping.
function tap(i) {
  if (state.status !== 'playing') return;
  if (anchor == null) anchor = i;
  else {
    if (anchor !== i && !tryWord(anchor, i)) feedback('bad');
    anchor = null;
  }
  render();
}

const letterAt = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest('.letter');

let releasedAt = -1000;
board.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.letter');
  if (!el || drag || (e.pointerType === 'mouse' && e.button !== 0) || state.status !== 'playing') return;
  drag = { id: e.pointerId, from: Number(el.dataset.i), to: Number(el.dataset.i) };
  render();
});
window.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const el = letterAt(e);
  // Keep the last straight line while the finger wanders off it.
  if (!el || !lineCells(state.size, drag.from, Number(el.dataset.i)) || Number(el.dataset.i) === drag.to) return;
  drag.to = Number(el.dataset.i);
  render();
});
window.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const { from, to } = drag;
  drag = null;
  releasedAt = performance.now();
  if (from === to) tap(from);
  else {
    anchor = null;
    tryWord(from, to);
    render();
  }
});
window.addEventListener('pointercancel', () => {
  drag = null;
  render();
});
// Clicks that didn't start with a press come from a keyboard or screen reader.
board.addEventListener('click', (e) => {
  const el = e.target.closest('.letter');
  if (el && !dialogOpen() && performance.now() - releasedAt > 600) tap(Number(el.dataset.i));
});

// ---------- buttons & dialogs ----------

function showResult() {
  $('result-banner').textContent = '🔎 All found!';
  fillStats($('result-stats'), [
    ['Size', LEVELS[state.level].label],
    ['Time', `${formatTime(state.elapsedMs)}${isBest ? ' ★ best!' : ''}`],
    ['Best', formatTime(load(BEST_KEY, {})[state.level])],
  ]);
  $('result').showModal();
}

function startGame(level = state?.level ?? load(LEVEL_KEY, 'easy')) {
  state = newGame(level, state?.theme);
  anchor = null;
  store(LEVEL_KEY, state.level);
  save();
  buildBoard();
  render();
}

const inProgress = () => state.status === 'playing' && state.found.length > 0;

$('new-btn').addEventListener('click', () => {
  if (okToReplace(inProgress())) startGame();
});
function renderBests() {
  const bests = load(BEST_KEY, {});
  fillStats($('bests'), Object.entries(LEVELS).filter(([k]) => bests[k] != null).map(([k, l]) => [`Best, ${l.label}`, formatTime(bests[k])]));
}
$('menu-btn').addEventListener('click', () => {
  renderBests();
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
$('level-btn').addEventListener('click', () => {
  $('result').close();
  startGame();
  renderBests();
  $('menu').showModal();
});

// The clock runs from the start: looking is the game.
playClock(() => (state?.status === 'playing' && !dialogOpen() ? state : null), renderTimer);
saveOnHide(() => state && save());

const saved = load(SAVE_KEY, null)?.state;
if (saved && saved.level in LEVELS && saved.status === 'playing') {
  state = saved;
  buildBoard();
  render();
} else {
  startGame();
}
