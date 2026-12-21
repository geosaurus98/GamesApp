import {
  LEVELS, newGame, slide, push,
} from './logic.js';
import { load, store, formatTime, toast, fillStats } from '../../shared/util.js';
import {
  $, startPage, announce, dialogOpen, okToReplace, playClock, saveOnHide,
} from '../../shared/shell.js';
import { recordGame, firstMove } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('sliding-puzzle');

const SAVE_KEY = 'slide.save.v1';
const BEST_KEY = 'slide.best.v1'; // { level: { moves, ms } }, each its own best
const LEVEL_KEY = 'slide.level.v1';
const PHOTO_KEY = 'slide.photo.v1'; // a small JPEG as a data: address
const PHOTO_SIZE = 600;
const SWIPE_MIN = 24;

const board = $('board');

let state = null;
let photo = load(PHOTO_KEY, null);
let tiles = []; // tile buttons, by number

const save = () => store(SAVE_KEY, { state });

// ---------- board ----------

function buildBoard() {
  const n = state.size;
  board.style.setProperty('--n', n);
  board.classList.toggle('photo', !!photo);
  board.style.setProperty('--photo', photo ? `url("${photo}")` : 'none');
  tiles = [];
  for (let v = 1; v < n * n; v++) {
    const el = document.createElement('button');
    el.className = 'tile';
    el.dataset.v = v;
    el.append(Object.assign(document.createElement('span'), { textContent: v }));
    // Which piece of the photo belongs to this number.
    el.style.setProperty('--px', `${(((v - 1) % n) / (n - 1)) * 100}%`);
    el.style.setProperty('--py', `${(Math.floor((v - 1) / n) / (n - 1)) * 100}%`);
    tiles[v] = el;
  }
  board.replaceChildren(...tiles.filter(Boolean));
  $('photo-btn').textContent = photo ? 'Change photo' : 'Use a photo';
  $('numbers-btn').hidden = !photo;
}

function renderTimer() {
  $('timer').textContent = formatTime(state.elapsedMs);
}

function render() {
  const n = state.size;
  state.tiles.forEach((v, i) => {
    if (!v) return;
    const r = Math.floor(i / n);
    const c = i % n;
    tiles[v].style.setProperty('--r', r);
    tiles[v].style.setProperty('--c', c);
    tiles[v].setAttribute('aria-label', `${v}, row ${r + 1}, column ${c + 1}`);
  });
  $('level').textContent = LEVELS[state.level].label;
  $('moves').textContent = `Moves ${state.moves}`;
  renderTimer();
}

// ---------- moves ----------

function after(moved) {
  if (!moved) return;
  if (firstMove(state, 0)) recordGame('sliding-puzzle');
  const won = state.status === 'won';
  if (won) {
    recordGame('sliding-puzzle', { played: false, won: true });
    recordBest();
  }
  save();
  render();
  const gap = state.tiles.indexOf(0);
  announce(won ? 'Solved' : `Gap now at row ${Math.floor(gap / state.size) + 1}, column ${(gap % state.size) + 1}`);
  if (won) {
    feedback('win');
    setTimeout(showResult, 500);
  } else {
    feedback('tap');
  }
}

let isBest = { moves: false, ms: false };
function recordBest() {
  const bests = load(BEST_KEY, {});
  const old = bests[state.level];
  isBest = { moves: !old || state.moves < old.moves, ms: !old || state.elapsedMs < old.ms };
  bests[state.level] = {
    moves: isBest.moves ? state.moves : old.moves,
    ms: isBest.ms ? state.elapsedMs : old.ms,
  };
  store(BEST_KEY, bests);
}

function showResult() {
  const best = load(BEST_KEY, {})[state.level];
  $('result-banner').textContent = '🧩 Solved!';
  fillStats($('result-stats'), [
    ['Size', LEVELS[state.level].label],
    ['Moves', `${state.moves}${isBest.moves ? ' ★ best!' : ''}`],
    ['Time', `${formatTime(state.elapsedMs)}${isBest.ms ? ' ★ best!' : ''}`],
    ['Best', `${best.moves} moves · ${formatTime(best.ms)}`],
  ]);
  $('result').showModal();
}

function startGame(level = state?.level ?? load(LEVEL_KEY, '4')) {
  state = newGame(level);
  store(LEVEL_KEY, state.level);
  save();
  buildBoard();
  render();
}

// ---------- photo ----------

// The middle square of the picture, shrunk so it fits comfortably in storage.
async function usePhoto(file) {
  let image;
  try {
    image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    toast("That picture couldn't be opened");
    return;
  }
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(PHOTO_SIZE, side);
  canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  photo = canvas.toDataURL('image/jpeg', 0.8);
  store(PHOTO_KEY, photo);
  if (load(PHOTO_KEY, null) !== photo) toast("Using the photo, but there isn't room to keep it", 4000);
  buildBoard();
  render();
}

$('photo-btn').addEventListener('click', () => $('photo-file').click());
$('photo-file').addEventListener('change', (e) => {
  const [file] = e.target.files;
  if (file) usePhoto(file);
  e.target.value = '';
});
$('numbers-btn').addEventListener('click', () => {
  photo = null;
  localStorage.removeItem(PHOTO_KEY);
  $('menu').close();
  buildBoard();
  render();
});

// ---------- input ----------

let swipe = null;
let swipedAt = -1000;
$('play').addEventListener('pointerdown', (e) => {
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
window.addEventListener('pointerup', (e) => {
  if (!swipe || e.pointerId !== swipe.id) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  swipe = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN || dialogOpen()) return;
  swipedAt = performance.now();
  after(push(state, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')));
});
window.addEventListener('pointercancel', () => { swipe = null; });

board.addEventListener('click', (e) => {
  const el = e.target.closest('.tile');
  if (el && performance.now() - swipedAt > 100) after(slide(state, state.tiles.indexOf(Number(el.dataset.v))));
});

const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
document.addEventListener('keydown', (e) => {
  if (!KEYS[e.key] || dialogOpen()) return;
  e.preventDefault();
  after(push(state, KEYS[e.key]));
});

// ---------- buttons & dialogs ----------

const inProgress = () => state.status === 'playing' && state.moves > 0;

$('new-btn').addEventListener('click', () => {
  if (okToReplace(inProgress())) startGame();
});

function renderBests() {
  const bests = load(BEST_KEY, {});
  fillStats($('bests'), Object.entries(LEVELS)
    .filter(([k]) => bests[k])
    .map(([k, l]) => [`Best ${l.label}`, `${bests[k].moves} moves · ${formatTime(bests[k].ms)}`]));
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
