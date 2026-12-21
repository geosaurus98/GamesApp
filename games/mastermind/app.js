import {
  LEVELS, newGame, setPeg, nextEmpty, submit,
} from './logic.js';
import { load, store, toast, fillStats } from '../../shared/util.js';
import {
  $, startPage, announce, dialogOpen, okToReplace, saveOnHide,
} from '../../shared/shell.js';
import { recordGame } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('mastermind');

const SAVE_KEY = 'mastermind.save.v1';
const BEST_KEY = 'mastermind.best.v1'; // { level: fewest guesses }
const LEVEL_KEY = 'mastermind.level.v1';

// Each colour has its own shape too (hidden if symbols are off in Settings).
const COLOURS = [
  ['Red', '●'], ['Blue', '▲'], ['Green', '■'], ['Yellow', '★'],
  ['Purple', '◆'], ['Orange', '✚'], ['Cyan', '♥'], ['Brown', '☾'],
];

let state = null;
let selected = 0; // space in the current row that the next colour goes in

const save = () => store(SAVE_KEY, { state });
const symbols = () => document.documentElement.dataset.symbols === 'on';

// ---------- rendering ----------

function peg(colour, tag = 'span') {
  const el = document.createElement(tag);
  el.className = 'peg';
  if (colour !== null) {
    el.classList.add('filled', `c${colour}`);
    el.textContent = symbols() ? COLOURS[colour][1] : '';
  }
  return el;
}

const names = (pegs) => pegs.map((c) => (c === null ? 'empty' : COLOURS[c][0])).join(', ');
const feedbackText = ({ exact, near }) => `${exact} right place, ${near} wrong place`;

function marks(guess, length) {
  const box = document.createElement('span');
  box.className = 'marks';
  box.style.setProperty('--cols', Math.ceil(length / 2));
  if (guess) {
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', feedbackText(guess));
  }
  for (let i = 0; i < length; i++) {
    const dot = document.createElement('i');
    if (!guess || i >= guess.exact + guess.near) dot.className = 'none';
    else dot.className = i < guess.exact ? 'exact' : 'near';
    box.append(dot);
  }
  return box;
}

function row(i) {
  const { length } = LEVELS[state.level];
  const guess = state.guesses[i];
  const active = state.status === 'playing' && i === state.guesses.length;
  const li = document.createElement('li');
  li.className = `row${active ? ' active' : ''}`;
  const num = document.createElement('span');
  num.className = 'num';
  num.textContent = i + 1;
  li.append(num);
  const pegs = guess?.pegs ?? (active ? state.current : new Array(length).fill(null));
  pegs.forEach((colour, slot) => {
    const el = peg(colour, active ? 'button' : 'span');
    if (active) {
      el.dataset.slot = slot;
      el.classList.toggle('selected', slot === selected);
      el.setAttribute('aria-label', `Space ${slot + 1}, ${names([colour])}`);
      el.setAttribute('aria-pressed', String(slot === selected));
    } else if (guess) {
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', names([colour]));
    }
    li.append(el);
  });
  li.append(marks(guess, length));
  return li;
}

function render() {
  const level = LEVELS[state.level];
  const rows = $('rows');
  rows.style.setProperty('--count', level.guesses);
  const focused = document.activeElement?.dataset.slot;
  rows.replaceChildren(...Array.from({ length: level.guesses }, (_, i) => row(i)));
  if (focused !== undefined) rows.querySelector(`[data-slot="${selected}"]`)?.focus();
  const left = level.guesses - state.guesses.length;
  $('status').textContent = `${level.label} · ${left} guess${left === 1 ? '' : 'es'} left`;
  const playing = state.status === 'playing';
  $('check-btn').disabled = !playing || nextEmpty(state.current) >= 0;
  $('delete-btn').disabled = !playing || state.current.every((c) => c === null);
}

function renderPalette() {
  const { colours } = LEVELS[state.level];
  $('palette').style.setProperty('--colours', colours);
  $('palette').replaceChildren(...COLOURS.slice(0, colours).map(([name], colour) => {
    const el = peg(colour, 'button');
    el.dataset.colour = colour;
    el.setAttribute('aria-label', name);
    return el;
  }));
}

function showRow() {
  $('rows').querySelector('.active')?.scrollIntoView({ block: 'nearest' });
}

// ---------- actions ----------

function choose(colour) {
  if (dialogOpen() || !setPeg(state, selected, colour)) return;
  const next = nextEmpty(state.current, selected);
  if (next >= 0) selected = next;
  feedback('tap');
  save();
  render();
}

// Clears the selected space, or else the last filled one.
function erase() {
  if (state.status !== 'playing') return;
  let slot = selected;
  if (state.current[slot] === null) slot = state.current.findLastIndex((c) => c !== null);
  if (slot < 0) return;
  setPeg(state, slot, null);
  selected = slot;
  save();
  render();
}

let isBest = false;
function check() {
  const res = submit(state);
  if (!res.ok) {
    toast(res.message);
    return;
  }
  selected = 0;
  if (state.guesses.length === 1) recordGame('mastermind');
  isBest = false;
  if (state.status === 'won') {
    recordGame('mastermind', { played: false, won: true });
    const bests = load(BEST_KEY, {});
    isBest = bests[state.level] == null || state.guesses.length < bests[state.level];
    if (isBest) {
      bests[state.level] = state.guesses.length;
      store(BEST_KEY, bests);
    }
  }
  save();
  render();
  showRow();
  announce(`Guess ${state.guesses.length}: ${feedbackText(res)}`);
  if (state.status === 'playing') {
    feedback('place');
    return;
  }
  feedback(state.status === 'won' ? 'win' : 'lose');
  setTimeout(showResult, 600);
}

function showResult() {
  const won = state.status === 'won';
  $('result-banner').textContent = won ? '🔓 Cracked it!' : 'Out of guesses';
  const secret = $('secret');
  secret.replaceChildren(...state.secret.map((c) => peg(c)));
  secret.setAttribute('aria-label', `The answer was ${names(state.secret)}`);
  const best = load(BEST_KEY, {})[state.level];
  const rows = [['Level', LEVELS[state.level].label]];
  if (won) rows.push(['Guesses', `${state.guesses.length}${isBest ? ' ★ best!' : ''}`]);
  if (best != null) rows.push(['Best', best]);
  fillStats($('result-stats'), rows);
  $('result').showModal();
}

function startGame(level = state?.level ?? load(LEVEL_KEY, 'classic')) {
  state = newGame(level);
  selected = 0;
  store(LEVEL_KEY, state.level);
  save();
  renderPalette();
  render();
  showRow();
}

// ---------- input ----------

$('palette').addEventListener('click', (e) => {
  const el = e.target.closest('[data-colour]');
  if (el) choose(Number(el.dataset.colour));
});
$('rows').addEventListener('click', (e) => {
  const el = e.target.closest('[data-slot]');
  if (!el) return;
  selected = Number(el.dataset.slot);
  render();
});
$('delete-btn').addEventListener('click', erase);
$('check-btn').addEventListener('click', check);

// 1-8 pick a colour; Backspace and Enter work as the buttons do.
document.addEventListener('keydown', (e) => {
  if (dialogOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[1-8]$/.test(e.key)) choose(Number(e.key) - 1);
  else if (e.key === 'Backspace') erase();
  else if (e.key === 'Enter' && !e.target.closest?.('button, a')) check();
});

function renderBests() {
  const bests = load(BEST_KEY, {});
  fillStats($('bests'), Object.entries(LEVELS)
    .filter(([k]) => bests[k] != null)
    .map(([k, l]) => [`Fewest guesses, ${l.label}`, bests[k]]));
}

$('menu-btn').addEventListener('click', () => {
  renderBests();
  $('menu').showModal();
});

const inProgress = () => state.status === 'playing' && state.guesses.length > 0;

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

saveOnHide(() => state && save());

// ---------- start ----------

const saved = load(SAVE_KEY, null)?.state;
if (saved && saved.level in LEVELS && saved.status === 'playing') {
  state = saved;
  selected = Math.max(0, nextEmpty(state.current));
  renderPalette();
  render();
  showRow();
} else {
  startGame();
}
