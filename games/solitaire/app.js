import {
  deal, draw, move, bestTarget, canAutoFinish, autoFinishStep, autoStep, findHint,
} from './logic.js';
import { SUITS, createTable, deckButton, nearestColumn } from '../../shared/cards.js';
import { load, store, formatTime, toast, fillStats } from '../../shared/util.js';
import {
  $, startPage, okToReplace, playClock, saveOnHide, undoKey,
} from '../../shared/shell.js';
import { firstFinish, firstMove, undoTo } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('solitaire');

const SAVE_KEY = 'solitaire.save.v1';
const RECORD_KEY = 'solitaire.record.v1';
const DRAW_KEY = 'solitaire.draw.v1';
const MAX_UNDO = 300;

const tableEl = $('table');
const board = $('board');

let state = null;
let initial = null; // the deal, for "restart"
let history = [];
let finishing = false;
let autoTimer = 0;

// ---------- persistence ----------

const clone = (s) => JSON.parse(JSON.stringify(s));

function save() {
  store(SAVE_KEY, { state, initial, history: history.slice(-50) });
}

function record() {
  return { played: 0, won: 0, best: {}, ...load(RECORD_KEY, {}) };
}

// ---------- layout ----------

let L = null; // layout metrics
const slots = {};

function measure() {
  const W = Math.min(tableEl.clientWidth, 560);
  const gap = Math.max(4, Math.round(W * 0.018));
  const cw = Math.floor((W - gap * 8) / 7);
  const ch = Math.round(cw * 1.4);
  const left = Math.round((W - (cw * 7 + gap * 6)) / 2);
  L = {
    W, H: tableEl.clientHeight, gap, cw, ch,
    colX: (i) => left + i * (cw + gap),
    topY: gap,
    tabY: ch + gap * 2.5,
  };
  board.style.width = `${W}px`;
  board.style.setProperty('--cw', `${cw}px`);
  board.style.setProperty('--ch', `${ch}px`);
}

function buildSlots() {
  const make = (cls, text = '') => {
    const el = document.createElement('div');
    el.className = `slot ${cls}`;
    el.textContent = text;
    board.append(el);
    return el;
  };
  slots.stock = deckButton(board, 'Deck: turn over a card', drawCard);
  slots.foundations = SUITS.map((s) => make('foundation', s));
  slots.tableau = Array.from({ length: 7 }, () => make('column'));
}

// ---------- cards ----------

const table = createTable(board, {
  getDrag: (id) => {
    if (finishing || state.status !== 'playing') return null;
    const from = locFrom(pos.get(id).loc);
    if (!from) return null;
    return from.pile === 'tableau' ? state.tableau[from.index].slice(from.card).map((c) => c.id) : [id];
  },
  onTap: (id) => tapCard(id),
  onDrop: (ids, cx, cy) => {
    const to = dropTarget(ids[0], cx, cy);
    return !!to && commit(() => move(state, locFrom(pos.get(ids[0]).loc), to));
  },
});

const place = (el, x, y) => {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
};

// Tableau spacing shrinks when a column would run off the bottom.
function columnOffsets(col) {
  const room = L.H - L.tabY - L.ch - L.gap;
  let down = L.ch * 0.12;
  let up = L.ch * 0.28;
  const downs = col.filter((c) => !c.up).length;
  const ups = Math.max(0, col.length - downs - 1);
  const need = downs * down + ups * up;
  if (need > room && need > 0) {
    const k = room / need;
    down *= k;
    up *= k;
  }
  return { down, up };
}

// Computes each card's spot. Returns id -> { x, y, z, loc }.
function positions() {
  const pos = new Map();
  state.stock.forEach((c, i) => pos.set(c.id, { x: L.colX(0), y: L.topY, z: i, loc: { pile: 'stock' } }));
  const fanFrom = Math.max(0, state.waste.length - (state.drawCount === 3 ? 3 : 1));
  state.waste.forEach((c, i) => {
    const k = Math.max(0, i - fanFrom);
    pos.set(c.id, { x: L.colX(1) + k * L.cw * 0.4, y: L.topY, z: i, loc: { pile: 'waste', at: i } });
  });
  state.foundations.forEach((f, index) => {
    f.forEach((c, i) => pos.set(c.id, { x: L.colX(3 + index), y: L.topY, z: i, loc: { pile: 'foundation', index, at: i } }));
  });
  state.tableau.forEach((col, index) => {
    const off = columnOffsets(col);
    let y = L.tabY;
    col.forEach((c, i) => {
      pos.set(c.id, { x: L.colX(index), y, z: 100 + i, loc: { pile: 'tableau', index, card: i } });
      y += c.up ? off.up : off.down;
    });
  });
  return pos;
}

let pos = new Map();
function render() {
  measure();
  place(slots.stock, L.colX(0), L.topY);
  slots.stock.textContent = state.stock.length ? '' : state.waste.length ? '↻' : '';
  slots.foundations.forEach((el, i) => place(el, L.colX(3 + i), L.topY));
  slots.tableau.forEach((el, i) => place(el, L.colX(i), L.tabY));
  for (const el of Object.values(slots).flat()) {
    el.style.width = `${L.cw}px`;
    el.style.height = `${L.ch}px`;
  }

  const all = [...state.stock, ...state.waste, ...state.foundations.flat(), ...state.tableau.flat()];
  pos = positions();
  for (const c of all) {
    const { x, y, z, loc } = pos.get(c.id);
    table.place(c.id, x, y, z, c.up, loc.pile === 'tableau' ? `column ${loc.index + 1}` : loc.pile);
  }

  $('moves').textContent = `${state.moves} move${state.moves === 1 ? '' : 's'}`;
  $('undo-btn').disabled = history.length === 0;
  $('finish-btn').hidden = !canAutoFinish(state);
  renderTimer();
}

function renderTimer() {
  $('timer').textContent = formatTime(state.elapsedMs);
}

window.addEventListener('resize', () => state && render());

// ---------- actions ----------

function commit(mutate) {
  const before = clone(state);
  if (!mutate()) return false;
  if (firstMove(state, before.moves)) {
    const r = record();
    r.played++;
    store(RECORD_KEY, r);
  }
  history.push(before);
  if (history.length > MAX_UNDO) history.shift();
  feedback('tap');
  save();
  render();
  scheduleAuto();
  if (state.status === 'won') onWin();
  return true;
}

// Send safe cards up one at a time so you can see them go. They're part of the
// move that freed them, so one Undo takes back the lot.
function scheduleAuto() {
  clearTimeout(autoTimer);
  autoTimer = setTimeout(() => {
    if (finishing || state.status !== 'playing') return;
    if (table.isDragging()) {
      scheduleAuto();
      return;
    }
    const step = autoStep(state);
    if (!step) return;
    move(state, step.from, step.to);
    save();
    render();
    if (state.status === 'won') onWin();
    else scheduleAuto();
  }, 160);
}

const drawCard = () => {
  if (!finishing && state.status === 'playing') commit(() => draw(state));
};

function tapCard(id) {
  if (finishing || state.status !== 'playing') return;
  const { loc } = pos.get(id);
  if (loc.pile === 'stock') {
    drawCard();
    return;
  }
  const from = locFrom(loc);
  if (!from) return;
  const to = bestTarget(state, from);
  if (!to || !commit(() => move(state, from, to))) table.nope(id);
}

// Turns a card position into a move source (only top cards outside the tableau).
function locFrom(loc) {
  if (loc.pile === 'waste') return loc.at === state.waste.length - 1 ? { pile: 'waste' } : null;
  if (loc.pile === 'foundation') {
    return loc.at === state.foundations[loc.index].length - 1 ? { pile: 'foundation', index: loc.index } : null;
  }
  if (loc.pile === 'tableau') return state.tableau[loc.index][loc.card].up ? { ...loc } : null;
  return null;
}

function undo() {
  if (!history.length || finishing) return;
  clearTimeout(autoTimer);
  state = undoTo(history.pop(), state);
  save();
  render();
}

function autoFinish() {
  if (finishing) return;
  clearTimeout(autoTimer);
  finishing = true;
  const step = () => {
    const s = autoFinishStep(state);
    if (!s || state.status === 'won') {
      finishing = false;
      render();
      return;
    }
    history.push(clone(state));
    move(state, s.from, s.to);
    save();
    render();
    if (state.status === 'won') {
      finishing = false;
      onWin();
      return;
    }
    setTimeout(step, 70);
  };
  step();
}

function onWin() {
  feedback('win');
  const r = record();
  if (firstFinish(state)) r.won++;
  const key = `draw${state.drawCount}`;
  const prev = r.best[key];
  const isBest = !prev || state.elapsedMs < prev.time;
  if (isBest) r.best[key] = { time: state.elapsedMs, moves: state.moves };
  store(RECORD_KEY, r);
  save();
  fillStats($('win-stats'), [
    ['Mode', `Draw ${state.drawCount}`],
    ['Time', `${formatTime(state.elapsedMs)}${isBest ? ' ★ best!' : ''}`],
    ['Moves', state.moves],
    ['Games won', `${r.won} of ${r.played}`],
  ]);
  // Bounce the foundation kings for a little celebration.
  state.foundations.forEach((f) => table.flash(table.els.get(f[12].id)));
  setTimeout(() => $('win').showModal(), 900);
}

function startGame(drawCount = load(DRAW_KEY, 1)) {
  clearTimeout(autoTimer);
  store(DRAW_KEY, drawCount);
  state = deal(Math.random, drawCount);
  initial = clone(state);
  history = [];
  save();
  render();
}

function showHint() {
  const hint = findHint(state);
  if (!hint) {
    toast('No moves left. Try Undo or a new game.');
    return;
  }
  if (hint.draw) {
    table.flash(state.stock.length ? table.els.get(state.stock.at(-1).id) : slots.stock);
    toast('Turn over a card from the deck');
    return;
  }
  const fromCards = hint.from.pile === 'tableau'
    ? state.tableau[hint.from.index].slice(hint.from.card ?? -1)
    : [hint.from.pile === 'waste' ? state.waste.at(-1) : state.foundations[hint.from.index].at(-1)];
  fromCards.forEach((c) => table.flash(table.els.get(c.id)));
  const dest = hint.to.pile === 'foundation' ? state.foundations[hint.to.index] : state.tableau[hint.to.index];
  table.flash(dest.length ? table.els.get(dest.at(-1).id) : hint.to.pile === 'foundation' ? slots.foundations[hint.to.index] : slots.tableau[hint.to.index]);
}

// Where a dropped card would land, from its centre point.
function dropTarget(id, cx, cy) {
  const col = nearestColumn(cx, 7, L.colX, L.cw);
  // Any drop on the foundation row goes to that card's suit pile (ids are suit * 13 + rank - 1).
  if (cy < L.tabY && col >= 3) return { pile: 'foundation', index: Math.floor(id / 13) };
  if (cy >= L.tabY - L.gap) return { pile: 'tableau', index: col };
  return null;
}

// ---------- buttons & dialogs ----------

const inProgress = () => state.moves > 0 && state.status === 'playing';

$('undo-btn').addEventListener('click', undo);
$('hint-btn').addEventListener('click', showHint);
$('finish-btn').addEventListener('click', autoFinish);
$('new-btn').addEventListener('click', () => {
  if (okToReplace(inProgress())) startGame();
});
$('again-btn').addEventListener('click', () => {
  $('win').close();
  startGame();
});

$('menu-btn').addEventListener('click', () => {
  const r = record();
  const rows = [['Games won', `${r.won} of ${r.played}`]];
  for (const n of [1, 3]) {
    const b = r.best[`draw${n}`];
    if (b) rows.push([`Best Draw ${n}`, `${formatTime(b.time)} · ${b.moves} moves`]);
  }
  fillStats($('record'), r.played ? rows : []);
  $('menu').showModal();
});
for (const btn of document.querySelectorAll('[data-draw]')) {
  btn.addEventListener('click', () => {
    if (!okToReplace(inProgress())) return;
    $('menu').close();
    startGame(Number(btn.dataset.draw));
  });
}
$('restart-btn').addEventListener('click', () => {
  $('menu').close();
  if (!initial) return;
  clearTimeout(autoTimer);
  history.push(clone(state));
  state = undoTo(clone(initial), state);
  save();
  render();
});

undoKey(undo);

// ---------- timer ----------

playClock(
  () => (state?.status === 'playing' && state.moves > 0 ? state : null),
  () => { $('timer').textContent = formatTime(state.elapsedMs); },
);
saveOnHide(() => state && save());

// ---------- start ----------

buildSlots();
for (let suit = 0; suit < 4; suit++) {
  for (let rank = 1; rank <= 13; rank++) table.addCard(suit * 13 + rank - 1, suit, rank);
}
const saved = load(SAVE_KEY, null);
if (saved?.state?.tableau && saved.state.status === 'playing') {
  state = saved.state;
  initial = saved.initial;
  history = saved.history ?? [];
  render();
} else {
  startGame();
}
