// Pure Five Dice rules: thirteen turns of up to three rolls each, filling one
// line of the scorecard per turn.

export const UPPER = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
export const LOWER = ['three', 'four', 'house', 'small', 'large', 'five', 'chance'];
export const CATEGORIES = [...UPPER, ...LOWER];
export const NAMES = {
  ones: 'Ones', twos: 'Twos', threes: 'Threes', fours: 'Fours', fives: 'Fives', sixes: 'Sixes',
  three: '3 of a kind', four: '4 of a kind', house: 'Full house',
  small: 'Small straight', large: 'Large straight', five: 'Five dice!', chance: 'Chance',
};
export const BONUS_AT = 63;
export const BONUS = 35;

export function scoreFor(category, dice) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) counts[d]++;
  const sum = dice.reduce((a, b) => a + b, 0);
  const most = Math.max(...counts);
  const run = (length) => [1, 2, 3].some((from) => from + length - 1 <= 6
    && Array.from({ length }, (_, k) => counts[from + k]).every(Boolean));
  const face = UPPER.indexOf(category) + 1;
  if (face) return counts[face] * face;
  if (category === 'three') return most >= 3 ? sum : 0;
  if (category === 'four') return most >= 4 ? sum : 0;
  if (category === 'house') return counts.includes(3) && counts.includes(2) ? 25 : 0;
  if (category === 'small') return run(4) ? 30 : 0;
  if (category === 'large') return run(5) ? 40 : 0;
  if (category === 'five') return most === 5 ? 50 : 0;
  return sum;
}

export const upperTotal = (scores) => UPPER.reduce((a, c) => a + (scores[c] ?? 0), 0);
export const bonus = (scores) => (upperTotal(scores) >= BONUS_AT ? BONUS : 0);
export const total = (scores) => Object.values(scores).reduce((a, b) => a + b, 0) + bonus(scores);

export function newGame() {
  return {
    dice: [1, 2, 3, 4, 5],
    held: [false, false, false, false, false],
    rolls: 0, // this turn
    scores: {},
    status: 'playing', // playing | done
  };
}

export function roll(state, rng = Math.random) {
  if (state.status !== 'playing' || state.rolls >= 3 || state.held.every(Boolean)) return false;
  state.dice = state.dice.map((d, i) => (state.held[i] ? d : 1 + Math.floor(rng() * 6)));
  state.rolls++;
  return true;
}

export function toggleHold(state, i) {
  if (state.status !== 'playing' || !state.rolls || state.rolls >= 3) return false;
  state.held[i] = !state.held[i];
  return true;
}

export function score(state, category) {
  if (state.status !== 'playing' || !state.rolls || !CATEGORIES.includes(category) || category in state.scores) return false;
  state.scores[category] = scoreFor(category, state.dice);
  state.rolls = 0;
  state.held = state.held.map(() => false);
  if (CATEGORIES.every((c) => c in state.scores)) state.status = 'done';
  return true;
}
