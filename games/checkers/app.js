import {
  LEVELS, owner, isKing, newGame, legalMoves, play, undo, bestMove,
} from './logic.js';
import { load, store, toast } from '../../shared/util.js';
import {
  $, startPage, announce, arrowKeyGrid, dialogOpen, okToReplace,
} from '../../shared/shell.js';
import { recordGame } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('checkers');

const SAVE_KEY = 'checkers.save.v1';
const COMPUTER = 2; // in computer games you are always black (1)

// mode: 'easy' | 'medium' | 'hard' | 'two'
const saved = load(SAVE_KEY, null);
let mode = saved?.mode ?? 'medium';
let state = saved?.state ?? newGame();
let chosen = null; // { from, path } of the move being built
let thinkTimer = 0;

const vsComputer = () => mode !== 'two';
const computersTurn = () => vsComputer() && state.status === 'playing' && state.turn === COMPUTER;
const save = () => store(SAVE_KEY, { mode, state });
const colourOf = (player) => (player === 1 ? 'Black' : 'White');
const spot = (i) => `row ${Math.floor(i / 8) + 1}, column ${(i % 8) + 1}`;

const squares = Array.from({ length: 64 }, (_, i) => {
  const el = document.createElement('button');
  el.className = `sq${(Math.floor(i / 8) + i) % 2 ? ' dark' : ''}`;
  el.dataset.i = i;
  $('board').append(el);
  return el;
});
arrowKeyGrid($('board'), () => squares, () => 8)();

const yourMoves = () => (state.status === 'playing' && !computersTurn() ? legalMoves(state.board, state.turn) : []);
// The moves that start the way the one being built does.
const matching = (moves) => moves.filter((m) => chosen && m.from === chosen.from && chosen.path.every((s, k) => m.path[k] === s));

function render() {
  const moves = yourMoves();
  const open = matching(moves);
  const next = open.flatMap((m) => [m.path[chosen.path.length], m.path.at(-1)]);
  // While a double jump is half made, show the piece where it has got to.
  const board = [...state.board];
  if (chosen?.path.length) {
    board[chosen.path.at(-1)] = board[chosen.from];
    board[chosen.from] = 0;
  }
  const holder = chosen ? chosen.path.at(-1) ?? chosen.from : -1;
  squares.forEach((el, i) => {
    const v = board[i];
    el.classList.toggle('selected', i === holder);
    el.classList.toggle('can', next.includes(i));
    el.classList.toggle('last', !!state.last?.includes(i));
    el.classList.toggle('movable', !chosen && moves.some((m) => m.from === i));
    let piece = el.firstChild;
    if (!v) piece?.remove();
    else {
      piece ??= el.appendChild(document.createElement('div'));
      piece.className = `piece p${owner(v)}`;
      piece.textContent = isKing(v) ? '♛' : '';
    }
    const what = v ? `${colourOf(owner(v)).toLowerCase()} ${isKing(v) ? 'king' : 'piece'}` : 'empty';
    el.setAttribute('aria-label', `${spot(i)}, ${what}${next.includes(i) ? ', you can move here' : ''}`);
    el.setAttribute('aria-pressed', String(i === holder));
  });

  const names = vsComputer() ? ['You', `Computer (${LEVELS[mode].label})`] : ['Black', 'White'];
  $('name1').textContent = names[0];
  $('name2').textContent = names[1];
  for (const p of [1, 2]) $(`score${p}`).textContent = state.board.filter((v) => owner(v) === p).length;
  document.querySelector('.one').classList.toggle('turn', state.status === 'playing' && state.turn === 1);
  document.querySelector('.two').classList.toggle('turn', state.status === 'playing' && state.turn === 2);

  let text;
  if (state.status === 'over') {
    if (!state.winner) text = "It's a draw: too long with no captures.";
    else if (!vsComputer()) text = `🎉 ${colourOf(state.winner)} wins! 🎉`;
    else text = state.winner === COMPUTER ? 'The computer wins this one.' : '🎉 You win! 🎉';
  } else if (computersTurn()) text = 'Computer is thinking…';
  else {
    const who = vsComputer() ? 'Your turn' : `${colourOf(state.turn)}'s turn`;
    text = moves[0]?.captures.length ? `${who}: you must jump` : who;
  }
  $('status').textContent = text;
  $('undo-btn').disabled = vsComputer() ? !state.history.some((h) => h.turn === 1) : !state.history.length;
  $('new-btn').textContent = state.status === 'playing' ? 'New game' : 'Play again';
}

function move(m) {
  const player = state.turn;
  if (!play(state, m)) return;
  chosen = null;
  feedback(m.captures.length ? 'place' : 'tap');
  if (state.status === 'over') {
    if (vsComputer()) recordGame('checkers', { won: state.winner === 1 });
    feedback(!state.winner || (vsComputer() && state.winner === COMPUTER) ? 'lose' : 'win');
  }
  save();
  render();
  const took = m.captures.length ? `, taking ${m.captures.length}` : '';
  announce(`${colourOf(player)} from ${spot(m.from)} to ${spot(m.path.at(-1))}${took}. ${$('status').textContent}`);
}

function computerTurn() {
  clearTimeout(thinkTimer);
  if (!computersTurn()) return;
  // Let the last move be seen before the search runs.
  thinkTimer = setTimeout(() => {
    move(bestMove(state, mode));
    computerTurn();
  }, 650);
}

// Tap a piece, then where it goes. A double jump can be tapped one hop at a
// time, or just its last square if there's only one way there.
function tap(i) {
  const moves = yourMoves();
  if (!moves.length) return;
  const open = matching(moves);
  const ending = open.filter((m) => m.path.at(-1) === i);
  if (ending.length === 1 || (ending.length && ending.every((m) => m.path.length === chosen.path.length + 1))) {
    move(ending[0]);
    computerTurn();
    return;
  }
  if (open.some((m) => m.path[chosen.path.length] === i)) chosen.path.push(i);
  else if (moves.some((m) => m.from === i)) chosen = chosen?.from === i ? null : { from: i, path: [] };
  else {
    if (owner(state.board[i]) === state.turn) toast(moves[0].captures.length ? 'You must take the jump' : "That piece can't move", 1500);
    chosen = null;
  }
  render();
}

function startGame() {
  clearTimeout(thinkTimer);
  chosen = null;
  state = newGame();
  save();
  render();
}

function doUndo() {
  if ($('undo-btn').disabled) return;
  clearTimeout(thinkTimer);
  chosen = null;
  // Undoing a finished game takes its result back off the stats.
  if (state.status === 'over' && vsComputer()) recordGame('checkers', { played: -1, won: state.winner === 1 ? -1 : 0 });
  undo(state);
  while (vsComputer() && state.turn === COMPUTER && undo(state));
  save();
  render();
}

$('board').addEventListener('click', (e) => {
  const el = e.target.closest('.sq');
  if (el && !dialogOpen()) tap(Number(el.dataset.i));
});

const inProgress = () => state.status === 'playing' && state.history.length > 1;

$('undo-btn').addEventListener('click', doUndo);
$('new-btn').addEventListener('click', () => {
  if (okToReplace(inProgress())) startGame();
});
$('menu-btn').addEventListener('click', () => $('menu').showModal());
for (const btn of document.querySelectorAll('[data-mode]')) {
  btn.addEventListener('click', () => {
    if (!okToReplace(inProgress())) return;
    $('menu').close();
    mode = btn.dataset.mode;
    startGame();
  });
}

render();
computerTurn();
