import {
  LEVELS, COLOUR_COUNT, patch, newGame, choose, restart,
} from './logic.js';
import { load, store, fillStats } from '../../shared/util.js';
import {
  $, startPage, announce, dialogOpen, okToReplace, saveOnHide,
} from '../../shared/shell.js';
import { recordGame, firstMove, firstFinish } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';
import { COLOURS, shapeOf } from '../../shared/pegs.js';

startPage('colour-flood');

const SAVE_KEY = 'flood.save.v1';
const BEST_KEY = 'flood.best.v1'; // { level: fewest moves }
const LEVEL_KEY = 'flood.level.v1';

const board = $('board');

let state = null;
let squares = [];

const save = () => store(SAVE_KEY, { state });

const palette = Array.from({ length: COLOUR_COUNT }, (_, colour) => {
  const el = document.createElement('button');
  el.className = `c${colour}`;
  el.dataset.colour = colour;
  el.textContent = shapeOf(colour);
  el.setAttribute('aria-label', COLOURS[colour][0]);
  return el;
});
$('palette').append(...palette);

// ---------- rendering ----------

function buildBoard() {
  board.style.setProperty('--n', state.size);
  squares = state.cells.map(() => document.createElement('i'));
  board.replaceChildren(...squares);
}

function render() {
  const mine = patch(state.cells, state.size);
  state.cells.forEach((colour, i) => {
    squares[i].className = `c${colour}${mine.has(i) ? ' mine' : ''}`;
    squares[i].textContent = shapeOf(colour);
  });
  board.setAttribute('aria-label', `Your patch is ${COLOURS[state.cells[0]][0]} and covers ${mine.size} of ${state.cells.length} squares`);
  $('level').textContent = LEVELS[state.level].label;
  $('moves').textContent = `Moves ${state.used} of ${state.limit}`;
  palette.forEach((el, colour) => { el.disabled = state.status !== 'playing' || colour === state.cells[0]; });
  $('restart-btn').disabled = !state.used;
}

// ---------- moves ----------

let isBest = false;
function pick(colour) {
  if (dialogOpen() || !choose(state, colour)) return;
  if (firstMove(state, 0)) recordGame('colour-flood');
  if (state.status === 'won') {
    if (firstFinish(state)) recordGame('colour-flood', { played: false, won: true });
    const bests = load(BEST_KEY, {});
    isBest = bests[state.level] == null || state.used < bests[state.level];
    if (isBest) {
      bests[state.level] = state.used;
      store(BEST_KEY, bests);
    }
  }
  save();
  render();
  announce(`${board.getAttribute('aria-label')}. ${state.limit - state.used} moves left.`);
  if (state.status === 'playing') {
    feedback('tap');
    return;
  }
  feedback(state.status === 'won' ? 'win' : 'lose');
  setTimeout(showResult, 500);
}

function showResult() {
  const won = state.status === 'won';
  const best = load(BEST_KEY, {})[state.level];
  $('result-banner').textContent = won ? '🎨 Flooded!' : 'Out of moves';
  const rows = [['Size', LEVELS[state.level].label]];
  if (won) rows.push(['Moves', `${state.used} of ${state.limit}${isBest ? ' ★ best!' : ''}`]);
  else rows.push(['Covered', `${Math.round((patch(state.cells, state.size).size / state.cells.length) * 100)}%`]);
  if (best != null) rows.push(['Best', `${best} moves`]);
  fillStats($('result-stats'), rows);
  $('retry-btn').hidden = won;
  $('result').showModal();
}

function startGame(level = state?.level ?? load(LEVEL_KEY, 'easy')) {
  state = newGame(level);
  store(LEVEL_KEY, state.level);
  save();
  buildBoard();
  render();
}

// A board already played stays counted when it's tried again.
function retry() {
  restart(state);
  save();
  render();
}

// ---------- input ----------

$('palette').addEventListener('click', (e) => {
  const el = e.target.closest('[data-colour]');
  if (el) pick(Number(el.dataset.colour));
});
// 1-6 pick a colour.
document.addEventListener('keydown', (e) => {
  if (!e.ctrlKey && !e.metaKey && /^[1-6]$/.test(e.key)) pick(Number(e.key) - 1);
});

const inProgress = () => state.status === 'playing' && state.used > 0;

$('restart-btn').addEventListener('click', retry);
$('new-btn').addEventListener('click', () => {
  if (okToReplace(inProgress())) startGame();
});

function renderBests() {
  const bests = load(BEST_KEY, {});
  fillStats($('bests'), Object.entries(LEVELS)
    .filter(([k]) => bests[k] != null)
    .map(([k, l]) => [`Fewest moves, ${l.label}`, bests[k]]));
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
$('retry-btn').addEventListener('click', () => {
  $('result').close();
  retry();
});
$('level-btn').addEventListener('click', () => {
  $('result').close();
  startGame();
  renderBests();
  $('menu').showModal();
});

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
