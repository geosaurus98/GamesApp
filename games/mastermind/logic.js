// Pure Mastermind rules: guess a hidden row of colours. Colours are numbers
// from 0; an empty space in the row being built is null.

export const LEVELS = {
  easy: { label: 'Easy', length: 4, colours: 6, repeats: false, guesses: 10 },
  classic: { label: 'Classic', length: 4, colours: 6, repeats: true, guesses: 10 },
  hard: { label: 'Hard', length: 5, colours: 8, repeats: true, guesses: 12 },
};

export function makeSecret({ length, colours, repeats }, rng = Math.random) {
  const pool = [...Array(colours).keys()];
  return Array.from({ length }, () => {
    const i = Math.floor(rng() * pool.length);
    return repeats ? pool[i] : pool.splice(i, 1)[0];
  });
}

export function newGame(levelKey = 'classic', rng = Math.random) {
  const level = levelKey in LEVELS ? levelKey : 'classic';
  return {
    level,
    secret: makeSecret(LEVELS[level], rng),
    guesses: [], // [{ pegs, exact, near }]
    current: new Array(LEVELS[level].length).fill(null),
    status: 'playing', // playing | won | lost
  };
}

// exact: right colour in the right place. near: right colour, wrong place.
// Each peg of the secret is only counted once.
export function score(secret, pegs) {
  let exact = 0;
  const left = {};
  const spare = [];
  secret.forEach((c, i) => {
    if (pegs[i] === c) exact++;
    else {
      left[c] = (left[c] ?? 0) + 1;
      spare.push(pegs[i]);
    }
  });
  let near = 0;
  for (const c of spare) {
    if (left[c]) {
      left[c]--;
      near++;
    }
  }
  return { exact, near };
}

export function setPeg(state, slot, colour) {
  const { colours } = LEVELS[state.level];
  if (state.status !== 'playing' || slot < 0 || slot >= state.current.length) return false;
  if (colour !== null && !(colour >= 0 && colour < colours)) return false;
  state.current[slot] = colour;
  return true;
}

// The next empty space at or after `from`, going round; -1 when the row is full.
export function nextEmpty(current, from = 0) {
  for (let k = 0; k < current.length; k++) {
    const i = (from + k) % current.length;
    if (current[i] === null) return i;
  }
  return -1;
}

export function submit(state) {
  if (state.status !== 'playing') return { ok: false, message: 'This game is over' };
  if (nextEmpty(state.current) >= 0) return { ok: false, message: 'Fill every space first' };
  const result = score(state.secret, state.current);
  state.guesses.push({ pegs: state.current, ...result });
  state.current = new Array(state.secret.length).fill(null);
  if (result.exact === state.secret.length) state.status = 'won';
  else if (state.guesses.length >= LEVELS[state.level].guesses) state.status = 'lost';
  return { ok: true, ...result };
}
