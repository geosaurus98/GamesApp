import {
  PASS, newGame, nextHand, passCards, legal, playCard, collect, winnerOf, chooseCard, youWon, sortHand,
} from './logic.js';
import { flatCard, cardName } from '../../shared/cards.js';
import { load, store, toast } from '../../shared/util.js';
import {
  $, startPage, announce, dialogOpen, okToReplace,
} from '../../shared/shell.js';
import { recordGame } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('hearts');

const SAVE_KEY = 'hearts.save.v1';
const NAMES = ['You', 'Left', 'Across', 'Right'];
const CPU_DELAY = 550;
const TRICK_DELAY = 1100;

let state = load(SAVE_KEY, null)?.state;
let chosen = []; // cards picked to pass
let timer = 0;

const save = () => store(SAVE_KEY, { state });
const who = (p, verb, verbs) => `${NAMES[p]} ${p === 0 ? verb : verbs}`;
const inPlay = () => state.phase === 'playing' || state.phase === 'passing';

function render() {
  const passing = state.phase === 'passing';
  const direction = PASS[state.handNo % 4];
  $('opponents').replaceChildren(...[1, 2, 3].map((p) => {
    const box = document.createElement('div');
    box.className = `opp${state.phase === 'playing' && state.turn === p ? ' turn' : ''}`;
    box.append(
      Object.assign(document.createElement('b'), { textContent: NAMES[p] }),
      `${state.scores[p]} pts · ${state.taken[p]} now`,
    );
    return box;
  }));

  for (let p = 0; p < 4; p++) {
    const seat = $(`seat-${p}`);
    seat.classList.toggle('turn', state.phase === 'playing' && state.turn === p);
    const played = state.trick.find((t) => t.player === p);
    seat.replaceChildren(...(played ? [flatCard(played.card)] : []));
  }

  const options = legal(state, 0).map((c) => c.id);
  $('hand').replaceChildren(...sortHand(state.hands[0]).map((c) => {
    const el = flatCard(c, { tappable: true });
    const got = state.received.includes(c.id) && state.played === 0;
    el.classList.toggle('chosen', chosen.includes(c.id));
    el.classList.toggle('got', got);
    el.classList.toggle('dim', options.length > 0 && !options.includes(c.id));
    el.setAttribute('aria-label', `${cardName(c.suit, c.rank)}${chosen.includes(c.id) ? ', chosen' : ''}${options.includes(c.id) ? ', can be played' : ''}${got ? ', passed to you' : ''}`);
    if (passing) el.setAttribute('aria-pressed', String(chosen.includes(c.id)));
    return el;
  }));

  let text;
  if (passing) text = `Pick 3 cards to pass ${direction === 'across' ? 'across' : `to the ${direction}`}`;
  else if (state.phase === 'gameOver') text = youWon(state) ? '🎉 You win the game! 🎉' : `${who(state.scores.indexOf(Math.min(...state.scores)), 'win', 'wins')} the game`;
  else if (state.phase === 'handOver') text = state.moon != null ? `${who(state.moon, 'shot', 'shot')} the moon!` : `Hand over: you took ${state.taken[0]}`;
  else if (state.trick.length === 4) text = `${who(winnerOf(state.trick), 'take', 'takes')} it`;
  else if (state.turn === 0) text = state.trick.length ? 'Your turn' : 'Your lead';
  else text = `${NAMES[state.turn]} is thinking…`;
  $('status').textContent = text;

  $('score-line').textContent = `You: ${state.scores[0]} pts · ${state.taken[0]} this hand`;
  const button = $('action-btn');
  button.hidden = state.phase === 'playing';
  button.disabled = passing && chosen.length !== 3;
  button.textContent = passing ? `Pass ${chosen.length}/3` : state.phase === 'handOver' ? 'Next hand' : 'New game';
}

// Plays the computers' turns and clears finished tricks, one step at a time.
function run() {
  clearTimeout(timer);
  if (state.phase !== 'playing' || state.turn === 0) return;
  const full = state.trick.length === 4;
  timer = setTimeout(() => {
    if (dialogOpen()) {
      run();
      return;
    }
    if (full) {
      announce(`${who(winnerOf(state.trick), 'take', 'takes')} the trick`);
      collect(state);
      if (state.phase !== 'playing') finish();
    } else {
      const p = state.turn;
      const id = chooseCard(state, p);
      const card = state.hands[p].find((c) => c.id === id);
      playCard(state, p, id);
      announce(`${NAMES[p]} played ${cardName(card.suit, card.rank)}`);
    }
    save();
    render();
    run();
  }, full ? TRICK_DELAY : CPU_DELAY);
}

function finish() {
  if (state.phase === 'gameOver') {
    recordGame('hearts', { won: youWon(state) });
    feedback(youWon(state) ? 'win' : 'lose');
  } else {
    feedback(state.taken[0] ? 'bad' : 'win');
  }
}

function after() {
  save();
  render();
  run();
}

function startGame() {
  clearTimeout(timer);
  state = newGame();
  chosen = [];
  after();
}

$('hand').addEventListener('click', (e) => {
  const el = e.target.closest('.flat-card');
  if (!el) return;
  const id = Number(el.dataset.id);
  if (state.phase === 'passing') {
    if (chosen.includes(id)) chosen = chosen.filter((c) => c !== id);
    else if (chosen.length < 3) chosen.push(id);
    render();
    $('hand').querySelector(`[data-id="${id}"]`)?.focus();
    return;
  }
  if (state.phase !== 'playing' || state.turn !== 0) return;
  if (!playCard(state, 0, id)) {
    toast(state.played === 0 && !state.trick.length ? 'The two of clubs leads' : state.trick.length ? 'Follow suit if you can, and no points on the first trick' : 'Hearts haven’t been played yet', 1800);
    return;
  }
  feedback('place');
  after();
});

$('action-btn').addEventListener('click', () => {
  if (state.phase === 'passing') {
    if (!passCards(state, chosen)) return;
    chosen = [];
    toast('The cards passed to you are outlined in blue', 2000);
  } else if (state.phase === 'handOver') {
    nextHand(state);
  } else if (state.phase === 'gameOver') {
    startGame();
    return;
  }
  after();
});

$('menu-btn').addEventListener('click', () => $('menu').showModal());
$('new-btn').addEventListener('click', () => {
  const underWay = state.phase !== 'gameOver' && (state.handNo > 0 || (inPlay() && state.played > 0));
  if (!okToReplace(underWay)) return;
  $('menu').close();
  startGame();
});

if (state?.hands) after();
else startGame();
