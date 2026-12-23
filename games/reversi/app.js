import {
  LEVELS, count, newGame, movesFor, play, undo, bestMove,
} from './logic.js';
import { load, store, toast } from '../../shared/util.js';
import {
  $, startPage, announce, arrowKeyGrid, dialogOpen, okToReplace,
} from '../../shared/shell.js';
import { recordGame } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('reversi');

const SAVE_KEY = 'reversi.save.v1';
const COMPUTER = 2; // in computer games you are always black (1)

// mode: 'easy' | 'medium' | 'hard' | 'two'
const saved = load(SAVE_KEY, null);
let mode = saved?.mode ?? 'medium';
let state = saved?.state ?? newGame();
let turned = []; // to animate
let thinkTimer = 0;

const vsComputer = () => mode !== 'two';
const computersTurn = () => vsComputer() && state.status === 'playing' && state.turn === COMPUTER;
const save = () => store(SAVE_KEY, { mode, state });
const colourOf = (player) => (player === 1 ? 'Black' : 'White');

const squares = Array.from({ length: 64 }, (_, i) => {
  const el = document.createElement('button');
  el.className = 'sq';
  el.dataset.i = i;
  $('board').append(el);
  return el;
});
arrowKeyGrid($('board'), () => squares, () => 8)();

function render() {
  const can = state.status === 'playing' && !computersTurn() ? movesFor(state.board, state.turn) : [];
  const last = state.history.length
    ? state.board.findIndex((v, i) => v && !state.history.at(-1).board[i]) : -1;
  squares.forEach((el, i) => {
    const v = state.board[i];
    el.classList.toggle('can', can.includes(i));
    el.classList.toggle('last', i === last);
    let disc = el.firstChild;
    if (!v) disc?.remove();
    else {
      disc ??= el.appendChild(document.createElement('div'));
      disc.className = `disc p${v}${turned.includes(i) ? ' turned' : ''}`;
    }
    el.setAttribute('aria-label', `Row ${Math.floor(i / 8) + 1}, column ${(i % 8) + 1}, ${v ? colourOf(v).toLowerCase() : can.includes(i) ? 'you can play here' : 'empty'}`);
  });

  const names = vsComputer() ? ['You', `Computer (${LEVELS[mode].label})`] : ['Black', 'White'];
  $('name1').textContent = names[0];
  $('name2').textContent = names[1];
  $('score1').textContent = count(state.board, 1);
  $('score2').textContent = count(state.board, 2);
  document.querySelector('.one').classList.toggle('turn', state.status === 'playing' && state.turn === 1);
  document.querySelector('.two').classList.toggle('turn', state.status === 'playing' && state.turn === 2);

  let text;
  if (state.status === 'over') {
    if (!state.winner) text = "It's a draw.";
    else if (!vsComputer()) text = `🎉 ${colourOf(state.winner)} wins! 🎉`;
    else text = state.winner === COMPUTER ? 'The computer wins this one.' : '🎉 You win! 🎉';
  } else if (computersTurn()) text = 'Computer is thinking…';
  else if (vsComputer()) text = state.passed ? 'The computer can’t move: your turn again' : 'Your turn (black)';
  else text = state.passed ? `${colourOf(state.passed)} can’t move: ${colourOf(state.turn).toLowerCase()} again` : `${colourOf(state.turn)}'s turn`;
  $('status').textContent = text;
  // Undo goes back to your own last move.
  $('undo-btn').disabled = vsComputer() ? !state.history.some((h) => h.turn === 1) : !state.history.length;
  $('new-btn').textContent = state.status === 'playing' ? 'New game' : 'Play again';
}

function move(i) {
  const player = state.turn;
  const result = play(state, i);
  if (!result) return false;
  turned = result;
  feedback(player === 1 ? 'place' : 'tap');
  if (state.status === 'over') {
    if (vsComputer()) recordGame('reversi', { won: state.winner === 1 });
    feedback(!state.winner || (vsComputer() && state.winner === COMPUTER) ? 'lose' : 'win');
  } else if (state.passed) {
    toast(`${vsComputer() ? (state.passed === 1 ? 'You have' : 'The computer has') : `${colourOf(state.passed)} has`} no move and misses a turn`);
  }
  save();
  render();
  turned = [];
  announce(`${colourOf(player)} at row ${Math.floor(i / 8) + 1}, column ${(i % 8) + 1}, turning ${result.length}. ${$('status').textContent}`);
  return true;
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

function startGame() {
  clearTimeout(thinkTimer);
  state = newGame();
  save();
  render();
}

function doUndo() {
  if ($('undo-btn').disabled) return;
  clearTimeout(thinkTimer);
  // Undoing a finished game takes its result back off the stats.
  if (state.status === 'over' && vsComputer()) recordGame('reversi', { played: -1, won: state.winner === 1 ? -1 : 0 });
  undo(state);
  while (vsComputer() && state.turn === COMPUTER && undo(state));
  save();
  render();
}

$('board').addEventListener('click', (e) => {
  const el = e.target.closest('.sq');
  if (!el || dialogOpen() || computersTurn()) return;
  if (move(Number(el.dataset.i))) computerTurn();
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
