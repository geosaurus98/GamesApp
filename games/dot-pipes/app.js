import {
  LEVELS, adjacent, newGame, dotAt, pipeAt, joined, filled, begin, extend, clear,
} from './logic.js';
import { load, store, formatTime, fillStats } from '../../shared/util.js';
import {
  $, startPage, announce, arrowKeyGrid, dialogOpen, okToReplace, playClock, saveOnHide,
} from '../../shared/shell.js';
import { recordGame, firstMove } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';
import { COLOURS, shapeOf } from '../../shared/pegs.js';

startPage('dot-pipes');

const SAVE_KEY = 'pipes.save.v1';
const BEST_KEY = 'pipes.best.v1'; // { level: fastest ms }
const LEVEL_KEY = 'pipes.level.v1';
const SVG = 'http://www.w3.org/2000/svg';

const board = $('board');

let state = null;
let cells = [];
let lines = [];
let drawing = null; // { k, id } while a finger or the keyboard is drawing

const save = () => store(SAVE_KEY, { state });
const resetFocus = arrowKeyGrid(board, () => cells, () => state.size);

function buildBoard() {
  const n = state.size;
  board.style.setProperty('--n', n);
  cells = Array.from({ length: n * n }, (_, i) => {
    const el = document.createElement('button');
    el.dataset.i = i;
    const k = dotAt(state, i);
    if (k >= 0) {
      const dot = document.createElement('span');
      dot.className = `dot c${k}`;
      dot.textContent = shapeOf(k);
      el.append(dot);
    }
    return el;
  });
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
  svg.setAttribute('aria-hidden', 'true');
  lines = state.pairs.map((_, k) => {
    const line = document.createElementNS(SVG, 'polyline');
    line.setAttribute('class', `c${k}`);
    svg.append(line);
    return line;
  });
  board.replaceChildren(...cells, svg);
  resetFocus();
}

function renderTimer() {
  $('timer').textContent = formatTime(state.elapsedMs);
}

function render() {
  const n = state.size;
  state.paths.forEach((path, k) => {
    const points = path.map((i) => `${(i % n) + 0.5},${Math.floor(i / n) + 0.5}`);
    lines[k].setAttribute('points', (points.length > 1 ? points : []).join(' '));
  });
  cells.forEach((el, i) => {
    const dot = dotAt(state, i);
    const k = pipeAt(state, i);
    el.className = k >= 0 ? `sq full c${k}` : 'sq';
    const parts = [`Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}`];
    if (dot >= 0) parts.push(`${COLOURS[dot][0]} dot${joined(state, dot) ? ', joined' : ''}`);
    else parts.push(k >= 0 ? `${COLOURS[k][0]} pipe` : 'empty');
    el.setAttribute('aria-label', parts.join(', '));
  });
  const done = state.paths.filter((_, k) => joined(state, k)).length;
  $('joined').textContent = `Joined ${done}/${state.pairs.length}`;
  $('full').textContent = `Filled ${Math.floor((filled(state) / n ** 2) * 100)}%`;
  renderTimer();
}

let isBest = false;
function finish() {
  drawing = null;
  recordGame('dot-pipes', { played: false, won: true });
  const bests = load(BEST_KEY, {});
  isBest = bests[state.level] == null || state.elapsedMs < bests[state.level];
  if (isBest) {
    bests[state.level] = state.elapsedMs;
    store(BEST_KEY, bests);
  }
  announce('Solved');
  feedback('win');
  setTimeout(() => {
    $('result-banner').textContent = '🔗 Solved!';
    fillStats($('result-stats'), [
      ['Size', `${state.size} × ${state.size}`],
      ['Time', `${formatTime(state.elapsedMs)}${isBest ? ' ★ best!' : ''}`],
      ['Best', formatTime(load(BEST_KEY, {})[state.level])],
    ]);
    $('result').showModal();
  }, 600);
}

// Draws towards square i, straight along a row or column if the finger jumped.
function drawTo(i) {
  const { k } = drawing;
  const n = state.size;
  const was = joined(state, k);
  for (let guard = 0; guard < n && state.status === 'playing'; guard++) {
    const end = state.paths[k].at(-1);
    if (end === i || end == null) break;
    let next = i;
    if (!adjacent(end, i, n)) {
      if (Math.floor(end / n) === Math.floor(i / n)) next = end + Math.sign(i - end);
      else if (end % n === i % n) next = end + Math.sign(i - end) * n;
      else break;
    }
    if (!extend(state, k, next)) break;
    if (firstMove(state, 0)) recordGame('dot-pipes');
  }
  if (state.status === 'won') finish();
  else if (!was && joined(state, k)) {
    feedback('place');
    announce(`${COLOURS[k][0]} joined`);
  }
  save();
  render();
}

function press(i, id) {
  const k = begin(state, i);
  if (k < 0) return;
  drawing = { k, id };
  feedback('tap');
  save();
  render();
}

function lift() {
  if (!drawing) return;
  // A lone square isn't a pipe.
  if (state.paths[drawing.k].length < 2) state.paths[drawing.k] = [];
  drawing = null;
  save();
  render();
}

board.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.sq');
  if (!el || (e.pointerType === 'mouse' && e.button !== 0) || (drawing && drawing.id !== 'keys')) return;
  press(Number(el.dataset.i), e.pointerId);
});
window.addEventListener('pointermove', (e) => {
  if (!drawing || e.pointerId !== drawing.id) return;
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
  if (el) drawTo(Number(el.dataset.i));
});
const release = (e) => drawing && e.pointerId === drawing.id && lift();
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

// Keyboard: Enter starts on a dot or pipe, the arrows draw, Enter lets go.
board.addEventListener('keydown', (e) => {
  const el = e.target.closest('.sq');
  if (!el || dialogOpen() || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  if (drawing) lift();
  else press(Number(el.dataset.i), 'keys');
});
board.addEventListener('focusin', (e) => {
  const el = e.target.closest('.sq');
  if (el && drawing?.id === 'keys') drawTo(Number(el.dataset.i));
});

const inProgress = () => state.status === 'playing' && filled(state) > 0;

function startGame(level = state?.level ?? load(LEVEL_KEY, 'small')) {
  state = newGame(level);
  drawing = null;
  store(LEVEL_KEY, state.level);
  save();
  buildBoard();
  render();
}

$('clear-btn').addEventListener('click', () => {
  clear(state);
  drawing = null;
  save();
  render();
});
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

playClock(() => (state && inProgress() ? state : null), renderTimer);
saveOnHide(() => state && save());

const saved = load(SAVE_KEY, null)?.state;
if (saved && saved.level in LEVELS && saved.status === 'playing') {
  state = saved;
  buildBoard();
  render();
} else {
  startGame();
}
