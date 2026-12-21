import {
  LEVELS, runs, rowOf, colOf, newGame, beginStroke, paint, undo,
} from './logic.js';
import { load, store, formatTime, fillStats } from '../../shared/util.js';
import {
  $, startPage, announce, arrowKeyGrid, dialogOpen, okToReplace, playClock, saveOnHide, undoKey,
} from '../../shared/shell.js';
import { recordGame, firstMove } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('nonograms');

const SAVE_KEY = 'nonograms.save.v1';
const BEST_KEY = 'nonograms.best.v1'; // { level: fastest ms }
const SOLVED_KEY = 'nonograms.solved.v1'; // names of the pictures solved
const LEVEL_KEY = 'nonograms.level.v1';
const LONG_PRESS_MS = 350;

const board = $('board');
const wrap = $('wrap');

let state = null;
let cells = [];
let crossMode = false;

const save = () => store(SAVE_KEY, { state });
const solved = () => load(SOLVED_KEY, []);

// ---------- layout ----------

// The clue columns take what they need; squares share the rest.
function fitBoard() {
  if (!state) return;
  const n = state.size;
  const rowClue = Math.max(...state.clues.rows.map((c) => c.length));
  const colClue = Math.max(...state.clues.cols.map((c) => c.length));
  const w = (wrap.clientWidth - 16 - Math.max(46, rowClue * 14 + 6)) / n;
  const h = (wrap.clientHeight - 10 - colClue * 17) / n;
  board.style.setProperty('--cell', `${Math.max(18, Math.min(52, Math.floor(Math.min(w, h))))}px`);
}
window.addEventListener('resize', fitBoard);

const resetFocus = arrowKeyGrid(board, () => cells, () => state.size);

function clueEl(kind, clue) {
  const el = document.createElement('div');
  el.className = `clue ${kind}`;
  el.setAttribute('aria-hidden', 'true'); // read out with each square instead
  el.append(...(clue.length ? clue : [0]).map((n) => Object.assign(document.createElement('span'), { textContent: n })));
  return el;
}

function buildBoard() {
  const n = state.size;
  board.style.setProperty('--n', n);
  cells = [];
  const nodes = [document.createElement('div')];
  nodes.push(...state.clues.cols.map((c) => clueEl('col', c)));
  for (let r = 0; r < n; r++) {
    nodes.push(clueEl('row', state.clues.rows[r]));
    for (let c = 0; c < n; c++) {
      const el = document.createElement('button');
      el.className = 'sq';
      el.dataset.i = r * n + c;
      if (!c) el.classList.add('left');
      if (!r) el.classList.add('top');
      if (c % 5 === 4 || c === n - 1) el.classList.add('br');
      if (r % 5 === 4 || r === n - 1) el.classList.add('bb');
      cells.push(el);
      nodes.push(el);
    }
  }
  board.replaceChildren(...nodes);
  resetFocus();
  fitBoard();
}

// ---------- rendering ----------

const clueText = (clue) => (clue.length ? clue.join(' ') : '0');

function renderTimer() {
  $('timer').textContent = formatTime(state.elapsedMs);
}

function render() {
  const n = state.size;
  cells.forEach((el, i) => {
    const mark = state.marks[i];
    const r = Math.floor(i / n);
    const c = i % n;
    el.classList.toggle('fill', mark === 1);
    el.classList.toggle('cross', mark === -1);
    const what = { 1: 'filled', '-1': 'crossed out', 0: 'blank' }[mark];
    el.setAttribute('aria-label', `Row ${r + 1} clue ${clueText(state.clues.rows[r])}, column ${c + 1} clue ${clueText(state.clues.cols[c])}, ${what}`);
  });
  // Grey out the clues of lines that match.
  for (const [kind, clues, line] of [['row', state.clues.rows, rowOf], ['col', state.clues.cols, colOf]]) {
    board.querySelectorAll(`.clue.${kind}`).forEach((el, k) => {
      el.classList.toggle('done', clueText(runs(line(state.marks, n, k))) === clueText(clues[k]));
    });
  }
  const solvedName = state.status === 'won' && state.name ? ` · ${state.name}` : '';
  $('level').textContent = `${LEVELS[state.level].label}${solvedName}`;
  $('undo-btn').disabled = state.status !== 'playing' || !state.history.some((s) => s.length);
  renderTimer();
}

function setCrossMode(on) {
  crossMode = on;
  $('mode-fill').classList.toggle('on', !on);
  $('mode-cross').classList.toggle('on', on);
  $('mode-fill').setAttribute('aria-checked', String(!on));
  $('mode-cross').setAttribute('aria-checked', String(on));
}

// ---------- painting ----------

// Tapping a square that already has the mark clears it.
const markFor = (i, cross) => {
  const mark = cross ? -1 : 1;
  return state.marks[i] === mark ? 0 : mark;
};

function apply(i, mark) {
  if (!paint(state, i, mark)) return;
  if (firstMove(state, 0)) recordGame('nonograms');
  feedback('tap');
  if (state.status === 'won') finish();
  save();
  render();
}

let isBest = false;
function finish() {
  recordGame('nonograms', { played: false, won: true });
  const bests = load(BEST_KEY, {});
  isBest = bests[state.level] == null || state.elapsedMs < bests[state.level];
  if (isBest) {
    bests[state.level] = state.elapsedMs;
    store(BEST_KEY, bests);
  }
  if (state.name) store(SOLVED_KEY, [...new Set([...solved(), state.name])]);
  announce(state.name ? `Solved. It's a ${state.name}.` : 'Solved.');
  feedback('win');
  setTimeout(showResult, 900);
}

function showResult() {
  $('result-banner').textContent = state.name ? `🖼️ ${state.name}!` : '🖼️ Solved!';
  const rows = [
    ['Size', LEVELS[state.level].label],
    ['Time', `${formatTime(state.elapsedMs)}${isBest ? ' ★ best!' : ''}`],
    ['Best', formatTime(load(BEST_KEY, {})[state.level])],
  ];
  fillStats($('result-stats'), rows);
  $('result').showModal();
}

// ---------- input: tap, drag, long-press ----------

let press = null;
let pressedAt = -1000;

function start(cross) {
  const i = press.i;
  press.mark = markFor(i, cross);
  press.painted = true;
  beginStroke(state);
  apply(i, press.mark);
}

board.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.sq');
  if (!el || press || (e.pointerType === 'mouse' && e.button !== 0) || state.status !== 'playing') return;
  press = {
    i: Number(el.dataset.i),
    id: e.pointerId,
    painted: false,
    timer: setTimeout(() => press && !press.painted && start(!crossMode), LONG_PRESS_MS),
  };
});

window.addEventListener('pointermove', (e) => {
  if (!press || e.pointerId !== press.id) return;
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
  if (!el) return;
  const i = Number(el.dataset.i);
  if (i === press.i) return;
  if (!press.painted) start(crossMode);
  press.i = i;
  // Dragging only changes blank squares, or clears ones it started by clearing.
  if (press.mark === 0 || state.marks[i] === 0) apply(i, press.mark);
});

function endPress() {
  if (!press) return;
  clearTimeout(press.timer);
  pressedAt = performance.now();
  press = null;
}

window.addEventListener('pointerup', (e) => {
  if (!press || e.pointerId !== press.id) return;
  if (!press.painted) start(crossMode);
  endPress();
});
window.addEventListener('pointercancel', endPress);

function single(i, cross) {
  if (dialogOpen() || state.status !== 'playing') return;
  beginStroke(state);
  apply(i, markFor(i, cross));
}

// Clicks that didn't start with a press come from a keyboard or screen reader.
board.addEventListener('click', (e) => {
  const el = e.target.closest('.sq');
  if (el && performance.now() - pressedAt > 600) single(Number(el.dataset.i), crossMode);
});
board.addEventListener('keydown', (e) => {
  const el = e.target.closest('.sq');
  if (el && e.key === 'x') single(Number(el.dataset.i), true);
});
board.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const el = e.target.closest('.sq');
  if (el && !press) single(Number(el.dataset.i), true);
});

// ---------- buttons & dialogs ----------

function startGame(level = state?.level ?? load(LEVEL_KEY, 'small')) {
  state = newGame(level, solved());
  store(LEVEL_KEY, state.level);
  save();
  buildBoard();
  render();
}

function doUndo() {
  if (!undo(state)) return;
  save();
  render();
}

const inProgress = () => state.status === 'playing' && state.marks.some(Boolean);

$('mode-fill').addEventListener('click', () => setCrossMode(false));
$('mode-cross').addEventListener('click', () => setCrossMode(true));
$('undo-btn').addEventListener('click', doUndo);
undoKey(doUndo);
$('new-btn').addEventListener('click', () => {
  if (okToReplace(inProgress())) startGame();
});

function renderBests() {
  const bests = load(BEST_KEY, {});
  fillStats($('bests'), [
    ['Pictures solved', solved().length],
    ...Object.entries(LEVELS).filter(([k]) => bests[k] != null).map(([k, l]) => [`Best, ${l.label.toLowerCase()}`, formatTime(bests[k])]),
  ]);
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

// ---------- start ----------

const saved = load(SAVE_KEY, null)?.state;
if (saved && saved.level in LEVELS && saved.status === 'playing') {
  state = saved;
  buildBoard();
  render();
} else {
  startGame();
}
