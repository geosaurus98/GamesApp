// Pure Colour Flood rules. The board is size × size colour numbers, row by row.
// Your patch starts in the top-left corner; picking a colour turns the patch
// that colour, so it takes in the neighbouring squares that match.

export const COLOUR_COUNT = 6;
// `spare` is how many moves you get beyond what a simple strategy needs.
export const LEVELS = {
  easy: { label: 'Easy', size: 10, spare: 3 },
  medium: { label: 'Medium', size: 14, spare: 2 },
  hard: { label: 'Hard', size: 18, spare: 1 },
};

// The squares in the patch.
export function patch(cells, size) {
  const colour = cells[0];
  const found = new Set([0]);
  const queue = [0];
  while (queue.length) {
    const i = queue.pop();
    const r = Math.floor(i / size);
    const c = i % size;
    for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      const j = y * size + x;
      if (y >= 0 && y < size && x >= 0 && x < size && !found.has(j) && cells[j] === colour) {
        found.add(j);
        queue.push(j);
      }
    }
  }
  return found;
}

export function flood(cells, size, colour) {
  const next = [...cells];
  for (const i of patch(cells, size)) next[i] = colour;
  return next;
}

// Always take the colour that grows the patch most. Its moves are a way to
// finish, so a limit of at least this many can always be met.
export function greedy(cells, size) {
  const moves = [];
  let board = cells;
  while (patch(board, size).size < board.length) {
    let best = null;
    for (let colour = 0; colour < COLOUR_COUNT; colour++) {
      if (colour === board[0]) continue;
      const next = flood(board, size, colour);
      const grown = patch(next, size).size;
      if (!best || grown > best.grown) best = { colour, next, grown };
    }
    moves.push(best.colour);
    board = best.next;
  }
  return moves;
}

export function newGame(levelKey = 'easy', rng = Math.random) {
  const level = levelKey in LEVELS ? levelKey : 'easy';
  const { size, spare } = LEVELS[level];
  const cells = Array.from({ length: size * size }, () => Math.floor(rng() * COLOUR_COUNT));
  return {
    level,
    size,
    start: cells,
    cells,
    limit: greedy(cells, size).length + spare,
    used: 0,
    status: 'playing', // playing | won | lost
  };
}

export function choose(state, colour) {
  if (state.status !== 'playing' || colour === state.cells[0] || !(colour >= 0 && colour < COLOUR_COUNT)) return false;
  state.cells = flood(state.cells, state.size, colour);
  state.used++;
  if (state.cells.every((c) => c === colour)) state.status = 'won';
  else if (state.used >= state.limit) state.status = 'lost';
  return true;
}

// The same board again, from the start.
export function restart(state) {
  state.cells = state.start;
  state.used = 0;
  state.status = 'playing';
}
