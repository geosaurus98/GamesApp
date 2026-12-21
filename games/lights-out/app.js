import {
  LEVELS, SIZE, newGame, press, undo, restart, moves, isBetter, parText,
} from './logic.js';
import { load, store, formatTime, fillStats } from '../../shared/util.js';
import {
  $, startPage, announce, arrowKeyGrid, dialogOpen, okToReplace, playClock, saveOnHide, undoKey,
} from '../../shared/shell.js';
import { recordGame, firstMove } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('lights-out');

const SAVE_KEY = 'lightsout.save.v1';
const BEST_KEY = 'lightsout.best.v1'; // { level: { over, ms } }
const LEVEL_KEY = 'lightsout.level.v1';

const board = $('board');

let state = null;

const save = () => store(SAVE_KEY, { state });
const bestText = ({ over, ms }) => `${parText(over)} in ${formatTime(ms)}`;

// ---------- board ----------

const cells = Array.from({ length: SIZE * SIZE }, (_, i) => {
  const el = document.createElement('button');
  el.className = 'light';
  el.dataset.i = i;
  return el;
});
board.append(...cells);
const resetFocus = arrowKeyGrid(board, () => cells, () => SIZE);

function renderTimer() {
  $('timer').textContent = formatTime(state.elapsedMs);
}

function render() {
  cells.forEach((el, i) => {
    const on = state.lights[i];
    el.classList.toggle('on', on);
    el.setAttribute('aria-label', `Row ${Math.floor(i / SIZE) + 1}, column ${(i % SIZE) + 1}, ${on ? 'on' : 'off'}`);
  });
  $('level').textContent = LEVELS[state.level].label;
  $('moves').textContent = `Moves ${moves(state)} · Par ${state.par}`;
  const playing = state.status === 'playing';
  $('undo-btn').disabled = $('restart-btn').disabled = !playing || !moves(state);
  renderTimer();
}

// ---------- actions ----------

function tap(i) {
  if (dialogOpen()) return;
  const before = moves(state);
  if (!press(state, i)) return;
  if (firstMove(state, before)) recordGame('lights-out');
  const won = state.status === 'won';
  if (won) {
    recordGame('lights-out', { played: false, won: true });
    recordBest();
  }
  save();
  render();
  const lit = state.lights.filter(Boolean).length;
  announce(lit ? `${lit} light${lit === 1 ? '' : 's'} on` : 'All lights out');
  if (won) {
    feedback('win');
    setTimeout(showResult, 500);
  } else {
    feedback('place');
  }
}

let isBest = false;
function recordBest() {
  const bests = load(BEST_KEY, {});
  const result = { over: moves(state) - state.par, ms: state.elapsedMs };
  isBest = isBetter(result, bests[state.level]);
  if (!isBest) return;
  bests[state.level] = result;
  store(BEST_KEY, bests);
}

function showResult() {
  $('result-banner').textContent = '🌙 Lights out!';
  fillStats($('result-stats'), [
    ['Level', LEVELS[state.level].label],
    ['Moves', `${moves(state)} (par ${state.par})`],
    ['Time', formatTime(state.elapsedMs)],
    ['Best', `${bestText(load(BEST_KEY, {})[state.level])}${isBest ? ' ★' : ''}`],
  ]);
  $('result').showModal();
}

function startGame(level = state?.level ?? load(LEVEL_KEY, 'easy')) {
  state = newGame(level);
  store(LEVEL_KEY, state.level);
  save();
  resetFocus();
  render();
}

function doUndo() {
  if (!undo(state)) return;
  feedback('tap');
  save();
  render();
}

// ---------- buttons & dialogs ----------

const inProgress = () => state.status === 'playing' && moves(state) > 0;

board.addEventListener('click', (e) => {
  const el = e.target.closest('.light');
  if (el) tap(Number(el.dataset.i));
});
$('undo-btn').addEventListener('click', doUndo);
undoKey(doUndo);
$('restart-btn').addEventListener('click', () => {
  if (!restart(state)) return;
  save();
  render();
});
$('new-btn').addEventListener('click', () => {
  if (okToReplace(inProgress())) startGame();
});

function renderBests() {
  const bests = load(BEST_KEY, {});
  fillStats($('bests'), Object.entries(LEVELS)
    .filter(([k]) => bests[k])
    .map(([k, l]) => [`Best ${l.label}`, bestText(bests[k])]));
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

// ---------- timer ----------

// Counts from the first tap.
playClock(() => (state && inProgress() ? state : null), renderTimer);
saveOnHide(() => state && save());

// ---------- start ----------

const saved = load(SAVE_KEY, null)?.state;
if (saved && saved.level in LEVELS && saved.status === 'playing') {
  state = saved;
  resetFocus();
  render();
} else {
  startGame();
}
