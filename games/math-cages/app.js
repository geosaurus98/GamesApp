import {
  LEVELS, newGame, mistakes, setValue, toggleNote, undo,
} from './logic.js';
import { load, store, toast, formatTime, fillStats } from '../../shared/util.js';
import {
  $, startPage, announce, arrowKeyGrid, dialogOpen, okToReplace, playClock, saveOnHide, undoKey,
} from '../../shared/shell.js';
import { recordGame, firstMove } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('math-cages');

const SAVE_KEY = 'cages.save.v1';
const BEST_KEY = 'cages.best.v1'; // { level: fastest ms }
const LEVEL_KEY = 'cages.level.v1';
const OP_NAMES = { '+': 'sum', '−': 'difference', '×': 'product', '÷': 'quotient' };

const board = $('board');

let state = null;
let cells = [];
let selected = -1;
let notesOn = false;

const save = () => store(SAVE_KEY, { state });
const resetFocus = arrowKeyGrid(board, () => cells, () => state.size);

const cageAt = (i) => state.cages.findIndex((c) => c.cells.includes(i));
const labelOf = (cage) => `${cage.target}${cage.op === '=' ? '' : cage.op}`;

function buildBoard() {
  const n = state.size;
  board.style.setProperty('--n', n);
  cells = state.values.map((_, i) => {
    const el = document.createElement('button');
    el.className = 'sq';
    el.dataset.i = i;
    const cage = cageAt(i);
    if (i % n === n - 1) el.classList.add('right');
    else if (cageAt(i + 1) !== cage) el.classList.add('cr');
    if (i >= n * (n - 1)) el.classList.add('bottom');
    else if (cageAt(i + n) !== cage) el.classList.add('cb');
    const { cells: members } = state.cages[cage];
    el.append(
      Object.assign(document.createElement('span'), { className: 'label', textContent: members[0] === i ? labelOf(state.cages[cage]) : '' }),
      Object.assign(document.createElement('span'), { className: 'value' }),
      Object.assign(document.createElement('span'), { className: 'notes' }),
    );
    return el;
  });
  board.replaceChildren(...cells);
  resetFocus();

  $('pad').replaceChildren(...Array.from({ length: n }, (_, k) => {
    const b = document.createElement('button');
    b.textContent = k + 1;
    b.dataset.v = k + 1;
    return b;
  }));
}

function renderTimer() {
  $('timer').textContent = formatTime(state.elapsedMs);
}

function render() {
  const n = state.size;
  const bad = mistakes(state);
  cells.forEach((el, i) => {
    const v = state.values[i];
    const notes = Array.from({ length: n }, (_, k) => k + 1).filter((k) => state.notes[i] & (1 << k));
    el.classList.toggle('selected', i === selected);
    el.classList.toggle('wrong', bad.has(i));
    el.children[1].textContent = v || '';
    el.children[2].textContent = v ? '' : notes.join(' ');
    const cage = state.cages[cageAt(i)];
    const rule = cage.op === '=' ? `must be ${cage.target}` : `${cage.cells.length} square cage, ${OP_NAMES[cage.op]} ${cage.target}`;
    const what = v ? `${v}${bad.has(i) ? ', wrong' : ''}` : notes.length ? `notes ${notes.join(' ')}` : 'blank';
    el.setAttribute('aria-label', `Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}, ${rule}, ${what}`);
    el.setAttribute('aria-pressed', String(i === selected));
  });
  $('level').textContent = `${LEVELS[state.level].label} · ${n} × ${n}`;
  $('notes-btn').setAttribute('aria-pressed', String(notesOn));
  $('undo-btn').disabled = state.status !== 'playing' || !state.history.length;
  renderTimer();
}

let isBest = false;
function finish() {
  recordGame('math-cages', { played: false, won: true });
  const bests = load(BEST_KEY, {});
  isBest = bests[state.level] == null || state.elapsedMs < bests[state.level];
  if (isBest) {
    bests[state.level] = state.elapsedMs;
    store(BEST_KEY, bests);
  }
  announce('Solved');
  feedback('win');
  setTimeout(() => {
    $('result-banner').textContent = '➗ Solved!';
    fillStats($('result-stats'), [
      ['Size', `${state.size} × ${state.size}`],
      ['Time', `${formatTime(state.elapsedMs)}${isBest ? ' ★ best!' : ''}`],
      ['Best', formatTime(load(BEST_KEY, {})[state.level])],
    ]);
    $('result').showModal();
  }, 600);
}

function enter(v) {
  if (dialogOpen() || state.status !== 'playing') return;
  if (selected < 0) {
    toast('Tap a square first');
    return;
  }
  const changed = v && notesOn ? toggleNote(state, selected, v) : setValue(state, selected, v);
  if (!changed) return;
  if (firstMove(state, 0)) recordGame('math-cages');
  if (state.status === 'won') finish();
  else feedback(mistakes(state).has(selected) ? 'bad' : 'tap');
  save();
  render();
}

function doUndo() {
  if (!undo(state)) return;
  save();
  render();
}

board.addEventListener('click', (e) => {
  const el = e.target.closest('.sq');
  if (!el) return;
  selected = Number(el.dataset.i);
  render();
});
board.addEventListener('focusin', (e) => {
  const el = e.target.closest('.sq');
  if (!el || selected === Number(el.dataset.i)) return;
  selected = Number(el.dataset.i);
  render();
});
$('pad').addEventListener('click', (e) => {
  const b = e.target.closest('[data-v]');
  if (b) enter(Number(b.dataset.v));
});
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey) return;
  if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') enter(0);
  else if (/^[1-9]$/.test(e.key) && Number(e.key) <= state.size) enter(Number(e.key));
  else if (e.key === 'n') $('notes-btn').click();
});
$('erase-btn').addEventListener('click', () => enter(0));
$('notes-btn').addEventListener('click', () => {
  notesOn = !notesOn;
  render();
});
$('undo-btn').addEventListener('click', doUndo);
undoKey(doUndo);

function startGame(level = state?.level ?? load(LEVEL_KEY, 'easy')) {
  state = newGame(level);
  selected = -1;
  store(LEVEL_KEY, state.level);
  save();
  buildBoard();
  render();
}

const inProgress = () => state.status === 'playing' && state.history.length > 0;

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
