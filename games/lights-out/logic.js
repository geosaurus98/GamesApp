// Pure Lights Out rules. The board is size × size booleans (true = lit), row by
// row. Pressing a square flips it and the squares above, below and beside it.

export const SIZE = 5;
// How many presses the shortest solution takes ("par") on each level.
export const LEVELS = {
  easy: { label: 'Easy', min: 3, max: 4 },
  medium: { label: 'Medium', min: 6, max: 8 },
  hard: { label: 'Hard', min: 10, max: 13 },
};

export function toggle(lights, size, i) {
  const r = Math.floor(i / size);
  const c = i % size;
  for (const [y, x] of [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
    if (y >= 0 && y < size && x >= 0 && x < size) lights[y * size + x] = !lights[y * size + x];
  }
}

// The fewest squares to press to turn everything off, or null if it can't be
// done. Once the top row's presses are chosen, every later press is forced
// (it's the only way left to clear the light above), so try each top row.
export function solve(lights, size = SIZE) {
  let best = null;
  for (let top = 0; top < 2 ** size; top++) {
    const board = [...lights];
    const presses = [];
    const press = (i) => {
      toggle(board, size, i);
      presses.push(i);
    };
    for (let c = 0; c < size; c++) if (top & (1 << c)) press(c);
    for (let i = size; i < size * size; i++) if (board[i - size]) press(i);
    if (!board.includes(true) && (!best || presses.length < best.length)) best = presses;
  }
  return best;
}

// Puzzles are made by pressing squares on a dark board, so pressing them again
// always solves them. Retried until the shortest way suits the level.
export function newGame(levelKey = 'easy', rng = Math.random) {
  const level = levelKey in LEVELS ? levelKey : 'easy';
  const { min, max } = LEVELS[level];
  for (;;) {
    const lights = new Array(SIZE * SIZE).fill(false);
    const squares = [...lights.keys()];
    const n = min + Math.floor(rng() * (max - min + 1));
    for (let k = 0; k < n; k++) toggle(lights, SIZE, squares.splice(Math.floor(rng() * squares.length), 1)[0]);
    const par = solve(lights).length;
    if (par >= min && par <= max) {
      return {
        level,
        size: SIZE,
        start: [...lights],
        lights,
        par,
        history: [], // squares pressed, for undo
        elapsedMs: 0,
        status: 'playing', // playing | won
      };
    }
  }
}

export function press(state, i) {
  if (state.status !== 'playing' || i < 0 || i >= state.lights.length) return false;
  toggle(state.lights, state.size, i);
  state.history.push(i);
  if (!state.lights.includes(true)) state.status = 'won';
  return true;
}

export function undo(state) {
  if (state.status !== 'playing' || !state.history.length) return false;
  toggle(state.lights, state.size, state.history.pop());
  return true;
}

// Back to the starting pattern. The clock keeps running.
export function restart(state) {
  if (state.status !== 'playing') return false;
  state.lights = [...state.start];
  state.history = [];
  return true;
}

export const moves = (state) => state.history.length;

// A best is { over, ms }: moves over par, then time.
export const isBetter = (a, b) => !b || a.over < b.over || (a.over === b.over && a.ms < b.ms);
export const parText = (over) => (over > 0 ? `+${over}` : 'Par');
