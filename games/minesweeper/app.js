import {
  LEVELS, newGame, reveal, chord, toggleFlag, flagsLeft, adjacentMines,
} from './logic.js';
import { load, store, formatTime, toast, fillStats } from '../../shared/util.js';
import {
  $, startPage, arrowKeyGrid, okToReplace, playClock, saveOnHide,
} from '../../shared/shell.js';
import { recordGame } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('minesweeper');

const SAVE_KEY = 'minesweeper.save.v1';
const BEST_KEY = 'minesweeper.best.v1';
const LEVEL_KEY = 'minesweeper.level.v1';
const ZOOM_KEY = 'minesweeper.zoom.v1';
const LONG_PRESS_MS = 350;
const MOVE_CANCEL = 10;

const board = $('board');
const wrap = $('wrap');

let state = null;
let flagMode = false;
let cells = [];

const save = () => store(SAVE_KEY, state);

// ---------- layout ----------

// Size squares so the whole field fits on screen, or make them comfortably big
// and let the field scroll.
const BIG_CELL = 40;
let big = load(ZOOM_KEY, false);
function fitBoard() {
  if (!state) return;
  const pad = 12 + 2; // board padding + gap allowance
  const w = (wrap.clientWidth - 16 - pad) / state.cols - 2;
  $('zoom-btn').hidden = w >= 32 && state.level === 'easy';
  const h = (wrap.clientHeight - 8 - pad) / state.rows - 2;
  const fit = Math.max(18, Math.min(44, Math.floor(Math.min(w, h))));
  const zoomed = big && !$('zoom-btn').hidden && fit < BIG_CELL;
  wrap.classList.toggle('zoomed', zoomed);
  $('zoom-btn').textContent = zoomed ? '🔍 Fit to screen' : '🔍 Bigger squares';
  board.style.setProperty('--cell', `${zoomed ? BIG_CELL : fit}px`);
}
$('zoom-btn').addEventListener('click', () => {
  big = !big;
  store(ZOOM_KEY, big);
  fitBoard();
});
window.addEventListener('resize', fitBoard);

const resetFocus = arrowKeyGrid(board, () => cells, () => state.cols);

function buildBoard() {
  board.style.setProperty('--cols', state.cols);
  cells = [];
  const frag = document.createDocumentFragment();
  for (let i = 0; i < state.rows * state.cols; i++) {
    const el = document.createElement('button');
    el.className = 'sq';
    el.dataset.i = i;
    cells.push(el);
    frag.append(el);
  }
  board.replaceChildren(frag);
  resetFocus();
  fitBoard();
}

// ---------- rendering ----------

function render() {
  const over = state.status === 'won' || state.status === 'lost';
  const mines = new Set(state.mines);
  for (let i = 0; i < cells.length; i++) {
    const el = cells[i];
    let cls = 'sq';
    let text = '';
    if (state.revealed[i]) {
      cls += ' open';
      if (mines.has(i)) {
        text = '💣';
        if (i === state.exploded) cls += ' boom';
      } else {
        const n = adjacentMines(state, i);
        if (n) {
          text = String(n);
          cls += ` n${n}`;
        }
      }
    } else if (state.flagged[i]) {
      text = over && state.status === 'lost' && !mines.has(i) ? '❌' : '🚩';
    } else if (state.status === 'lost' && mines.has(i)) {
      cls += ' open';
      text = '💣';
    }
    if (el.className.replace(' flag-pop', '') !== cls) el.className = cls;
    if (el.textContent !== text) el.textContent = text;
    const what = { '💣': 'mine', '🚩': 'flagged', '❌': 'wrong flag', '': state.revealed[i] ? 'clear' : 'covered' }[text] ?? text;
    el.setAttribute('aria-label', `Row ${Math.floor(i / state.cols) + 1}, column ${(i % state.cols) + 1}, ${what}`);
  }
  $('mines-left').textContent = `💣 ${flagsLeft(state)}`;
  $('face').textContent = { ready: '🙂', playing: '🙂', won: '😎', lost: '😵' }[state.status];
  renderTimer();
}

function renderTimer() {
  $('timer').textContent = `⏱ ${formatTime(state.elapsedMs)}`;
}

function setFlagMode(on) {
  flagMode = on;
  $('mode-dig').classList.toggle('on', !on);
  $('mode-flag').classList.toggle('on', on);
  $('mode-dig').setAttribute('aria-checked', String(!on));
  $('mode-flag').setAttribute('aria-checked', String(on));
}

// ---------- actions ----------

function after(result) {
  if (!result?.changed) return;
  if (!result.lost && !result.won) feedback('tap');
  save();
  render();
  if (result.lost) {
    feedback('lose');
    recordGame('minesweeper');
    setTimeout(() => showResult(false), 700);
  } else if (result.won) {
    feedback('win');
    recordGame('minesweeper', { won: true });
    recordBest();
    setTimeout(() => showResult(true), 400);
  }
}

function dig(i) {
  after(state.revealed[i] ? chord(state, i) : reveal(state, i));
}

function flag(i) {
  if (state.revealed[i]) {
    after(chord(state, i));
    return;
  }
  if (state.status === 'ready') {
    toast('Dig a square first');
    return;
  }
  if (!toggleFlag(state, i)) return;
  feedback('place');
  save();
  render();
  cells[i].classList.add('flag-pop');
  cells[i].addEventListener('animationend', () => cells[i].classList.remove('flag-pop'), { once: true });
}

let isBest = false;
function recordBest() {
  const bests = load(BEST_KEY, {});
  isBest = bests[state.level] == null || state.elapsedMs < bests[state.level];
  if (!isBest) return;
  bests[state.level] = state.elapsedMs;
  store(BEST_KEY, bests);
}

function showResult(won) {
  const level = LEVELS[state.level];
  const rows = [['Level', level.label], ['Time', formatTime(state.elapsedMs)]];
  if (won) {
    rows[1][1] += isBest ? ' ★ best!' : '';
    rows.push(['Best', formatTime(load(BEST_KEY, {})[state.level])]);
  } else {
    const safe = state.rows * state.cols - state.mineCount;
    const cleared = state.revealed.filter(Boolean).length - 1;
    rows.push(['Cleared', `${Math.round((cleared / safe) * 100)}%`]);
  }
  $('result-banner').textContent = won ? '😎 Cleared!' : '💥 Boom!';
  fillStats($('result-stats'), rows);
  $('result').showModal();
}

function startGame(level = state?.level ?? load(LEVEL_KEY, 'easy')) {
  state = newGame(level);
  store(LEVEL_KEY, state.level);
  save();
  buildBoard();
  render();
}

// ---------- input: tap, long-press, right-click ----------

let press = null;
let pressedAt = -1000;

board.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.sq');
  if (!el || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const i = Number(el.dataset.i);
  el.classList.add('pressing');
  press = {
    i,
    el,
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    long: false,
    timer: setTimeout(() => {
      if (!press) return;
      press.long = true;
      el.classList.remove('pressing');
      // Long-press does the opposite of the current tap mode.
      if (flagMode) dig(i);
      else flag(i);
    }, LONG_PRESS_MS),
  };
});

function endPress() {
  if (!press) return;
  clearTimeout(press.timer);
  pressedAt = performance.now();
  press.el.classList.remove('pressing');
  press = null;
}

window.addEventListener('pointermove', (e) => {
  if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_CANCEL) endPress();
});

window.addEventListener('pointerup', (e) => {
  if (!press || e.pointerId !== press.id) return;
  const { i, long } = press;
  endPress();
  if (long) return;
  if (flagMode) flag(i);
  else dig(i);
});

window.addEventListener('pointercancel', endPress);

// Clicks that didn't start with a press come from a keyboard or screen reader.
board.addEventListener('click', (e) => {
  const el = e.target.closest('.sq');
  if (!el || performance.now() - pressedAt < 600) return;
  if (flagMode) flag(Number(el.dataset.i));
  else dig(Number(el.dataset.i));
});
board.addEventListener('keydown', (e) => {
  const el = e.target.closest('.sq');
  if (el && e.key === 'f') flag(Number(el.dataset.i));
});

board.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const el = e.target.closest('.sq');
  // Mouse right-click flags; touch long-press is handled by the timer above.
  if (el && !press) flag(Number(el.dataset.i));
});

// ---------- buttons ----------

$('mode-dig').addEventListener('click', () => setFlagMode(false));
$('mode-flag').addEventListener('click', () => setFlagMode(true));
$('face').addEventListener('click', () => {
  if (okToReplace(state.status === 'playing')) startGame();
});

function renderBests() {
  const bests = load(BEST_KEY, {});
  fillStats($('bests'), Object.entries(LEVELS)
    .filter(([k]) => bests[k] != null)
    .map(([k, l]) => [`Best ${l.label}`, formatTime(bests[k])]));
}

$('menu-btn').addEventListener('click', () => {
  renderBests();
  $('menu').showModal();
});

for (const btn of document.querySelectorAll('[data-level]')) {
  btn.addEventListener('click', () => {
    if (!okToReplace(state.status === 'playing')) return;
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

playClock(() => (state?.status === 'playing' ? state : null), renderTimer);
saveOnHide(() => state && save());

// ---------- start ----------

const saved = load(SAVE_KEY, null);
if (saved && saved.level in LEVELS && Array.isArray(saved.revealed)
    && (saved.status === 'playing' || saved.status === 'ready')) {
  state = saved;
  buildBoard();
  render();
} else {
  startGame();
}
