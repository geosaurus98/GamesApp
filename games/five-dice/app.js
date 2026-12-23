import {
  UPPER, LOWER, NAMES, BONUS, BONUS_AT, scoreFor, upperTotal, bonus, total, newGame, roll, toggleHold, score,
} from './logic.js';
import { load, store, fillStats } from '../../shared/util.js';
import {
  $, startPage, announce, dialogOpen, okToReplace,
} from '../../shared/shell.js';
import { recordGame, firstMove } from '../../shared/stats.js';
import { feedback } from '../../shared/feedback.js';

startPage('five-dice');

const SAVE_KEY = 'dice.save.v1';
const BEST_KEY = 'dice.best.v1'; // the highest total
// Which of the nine squares have a pip.
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

let state = load(SAVE_KEY, null)?.state;
if (!state || state.status !== 'playing') state = newGame();
let chosen = null; // a line tapped once, waiting to be confirmed
let isBest = false;

const save = () => store(SAVE_KEY, { state });

const dice = state.dice.map((_, i) => {
  const slot = document.createElement('div');
  slot.className = 'die-slot';
  const el = document.createElement('button');
  el.className = 'die';
  el.dataset.i = i;
  el.append(...Array.from({ length: 9 }, () => document.createElement('i')));
  slot.append(el, document.createElement('small'));
  $('dice').append(slot);
  return el;
});

const lines = {};
for (const [col, categories] of [['upper', UPPER], ['lower', LOWER]]) {
  for (const category of categories) {
    const el = document.createElement('button');
    el.className = 'line';
    el.dataset.category = category;
    el.append(Object.assign(document.createElement('span'), { textContent: NAMES[category] }), document.createElement('b'));
    lines[category] = el;
    $(col).append(el);
  }
}
const extra = Object.assign(document.createElement('div'), { className: 'line extra' });
extra.append(document.createElement('span'), document.createElement('b'));
$('upper').append(extra);

function render() {
  dice.forEach((el, i) => {
    const value = state.dice[i];
    [...el.children].forEach((pip, k) => pip.classList.toggle('on', state.rolls > 0 && PIPS[value].includes(k)));
    el.classList.toggle('blank', !state.rolls);
    el.setAttribute('aria-pressed', String(state.held[i]));
    el.setAttribute('aria-label', state.rolls ? `Die ${i + 1}: ${value}` : `Die ${i + 1}: not rolled`);
    el.nextSibling.textContent = state.held[i] ? 'Held' : '';
  });
  for (const [category, el] of Object.entries(lines)) {
    const used = category in state.scores;
    const could = !used && state.rolls ? scoreFor(category, state.dice) : null;
    el.classList.toggle('used', used);
    el.classList.toggle('open', !used);
    el.classList.toggle('chosen', chosen === category);
    el.disabled = used || !state.rolls;
    el.lastChild.textContent = used ? state.scores[category] : could ?? '';
    el.setAttribute('aria-label', `${NAMES[category]}: ${used ? `scored ${state.scores[category]}` : could == null ? 'open' : `would score ${could}${chosen === category ? ', tap again to score' : ''}`}`);
  }
  extra.firstChild.textContent = bonus(state.scores) ? 'Bonus' : `Bonus at ${BONUS_AT}`;
  extra.lastChild.textContent = bonus(state.scores) ? BONUS : `${upperTotal(state.scores)}/${BONUS_AT}`;
  $('turn').textContent = `Turn ${Math.min(13, Object.keys(state.scores).length + 1)} of 13`;
  $('total').textContent = `Total ${total(state.scores)}`;
  const left = 3 - state.rolls;
  $('roll-btn').textContent = chosen ? `Score ${scoreFor(chosen, state.dice)} in ${NAMES[chosen]}`
    : !left ? 'Choose a line' : state.rolls ? `Roll again (${left} left)` : 'Roll';
  $('roll-btn').disabled = !chosen && (!left || state.held.every(Boolean));
}

function doRoll() {
  if (dialogOpen() || !roll(state)) return;
  if (firstMove(state, 0)) recordGame('five-dice');
  feedback('tap');
  save();
  render();
  announce(`Rolled ${state.dice.join(', ')}`);
}

function doScore(category) {
  if (!score(state, category)) return;
  chosen = null;
  feedback(state.scores[category] ? 'place' : 'bad');
  announce(`${NAMES[category]}: ${state.scores[category]}. Total ${total(state.scores)}.`);
  if (state.status === 'done') finish();
  save();
  render();
}

function finish() {
  const best = load(BEST_KEY, null);
  isBest = best == null || total(state.scores) > best;
  if (isBest) store(BEST_KEY, total(state.scores));
  feedback('win');
  setTimeout(() => {
    $('result-banner').textContent = `🎲 ${total(state.scores)} points`;
    fillStats($('result-stats'), [
      ['Top half', `${upperTotal(state.scores)}${bonus(state.scores) ? ` + ${BONUS} bonus` : ''}`],
      ['Best', `${load(BEST_KEY, 0)}${isBest ? ' ★ new!' : ''}`],
    ]);
    $('result').showModal();
  }, 600);
}

function startGame() {
  state = newGame();
  chosen = null;
  save();
  render();
}

$('dice').addEventListener('click', (e) => {
  const el = e.target.closest('.die');
  if (!el || !toggleHold(state, Number(el.dataset.i))) return;
  feedback('tap');
  save();
  render();
});
$('card').addEventListener('click', (e) => {
  const el = e.target.closest('button.line');
  if (!el) return;
  // Two taps, so that a slip of the thumb can't use up a line.
  if (chosen === el.dataset.category) {
    doScore(chosen);
    return;
  }
  chosen = el.dataset.category;
  render();
});
$('roll-btn').addEventListener('click', () => {
  if (chosen) doScore(chosen);
  else doRoll();
});

const inProgress = () => state.status === 'playing' && (state.rolls > 0 || Object.keys(state.scores).length > 0);
$('new-btn').addEventListener('click', () => {
  if (!okToReplace(inProgress())) return;
  $('menu').close();
  startGame();
});
$('menu-btn').addEventListener('click', () => {
  const best = load(BEST_KEY, null);
  fillStats($('bests'), best == null ? [] : [['Best score', best]]);
  $('menu').showModal();
});
$('again-btn').addEventListener('click', () => {
  $('result').close();
  startGame();
});

render();
