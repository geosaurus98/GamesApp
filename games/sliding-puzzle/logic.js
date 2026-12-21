// Pure sliding puzzle rules. `tiles` is size × size, row by row; 0 is the gap.

export const LEVELS = {
  3: { label: '3 × 3', size: 3 },
  4: { label: '4 × 4', size: 4 },
  5: { label: '5 × 5', size: 5 },
};

export const goal = (size) => Array.from({ length: size * size }, (_, i) => (i + 1) % (size * size));
export const isSolved = (tiles) => tiles.every((v, i) => v === (i + 1) % tiles.length);

// Half of all arrangements can't be reached by sliding. Count the pairs that
// are out of order: on odd widths that must be even; on even widths it also
// depends on which row the gap is in.
export function solvable(tiles, size) {
  const order = tiles.filter(Boolean);
  let pairs = 0;
  for (let i = 0; i < order.length; i++) {
    for (let j = i + 1; j < order.length; j++) if (order[i] > order[j]) pairs++;
  }
  if (size % 2) return pairs % 2 === 0;
  const gapRowFromBottom = size - Math.floor(tiles.indexOf(0) / size);
  return (pairs + gapRowFromBottom) % 2 === 1;
}

export function shuffled(size, rng = Math.random) {
  for (;;) {
    const tiles = goal(size);
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }
    if (solvable(tiles, size) && !isSolved(tiles)) return tiles;
  }
}

export function newGame(levelKey = '4', rng = Math.random) {
  const level = String(levelKey) in LEVELS ? String(levelKey) : '4';
  const { size } = LEVELS[level];
  return { level, size, tiles: shuffled(size, rng), moves: 0, elapsedMs: 0, status: 'playing' };
}

// Slides the tile at `i`, and any between it and the gap, one place towards the
// gap. Each tile moved counts as a move. Returns false if it isn't in line.
export function slide(state, i) {
  if (state.status !== 'playing') return false;
  const { size, tiles } = state;
  let gap = tiles.indexOf(0);
  if (i === gap || i < 0 || i >= tiles.length) return false;
  let step;
  if (Math.floor(i / size) === Math.floor(gap / size)) step = Math.sign(i - gap);
  else if (i % size === gap % size) step = Math.sign(i - gap) * size;
  else return false;
  while (gap !== i) {
    tiles[gap] = tiles[gap + step];
    tiles[gap + step] = 0;
    gap += step;
    state.moves++;
  }
  if (isSolved(tiles)) state.status = 'won';
  return true;
}

// A swipe or arrow moves the tile next to the gap in that direction.
export function push(state, direction) {
  const { size, tiles } = state;
  const gap = tiles.indexOf(0);
  const r = Math.floor(gap / size);
  const c = gap % size;
  const [y, x] = { up: [r + 1, c], down: [r - 1, c], left: [r, c + 1], right: [r, c - 1] }[direction];
  return y >= 0 && y < size && x >= 0 && x < size && slide(state, y * size + x);
}
