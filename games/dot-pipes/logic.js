// Pure Dot Pipes rules. Join each pair of matching dots with a pipe, with no
// pipes crossing, until every square is full.

export const LEVELS = {
  small: { label: 'Small', size: 5 },
  medium: { label: 'Medium', size: 7 },
  large: { label: 'Large', size: 8 },
};

export function adjacent(a, b, size) {
  const dr = Math.abs(Math.floor(a / size) - Math.floor(b / size));
  const dc = Math.abs((a % size) - (b % size));
  return dr + dc === 1;
}

const neighbours = (i, size) => [i - size, i + size, i - 1, i + 1].filter((j) => j >= 0 && j < size * size && adjacent(i, j, size));

// Makes a filled board of pipes, one per colour. It starts with straight rows
// and then keeps handing the end square of one pipe to the end of another,
// which bends them into shapes. A pipe never runs alongside itself, and is
// never shorter than three squares.
export function solution(size, rng = Math.random) {
  const paths = Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => r * size + c));
  const owner = new Array(size * size).fill(0).map((_, i) => Math.floor(i / size));
  for (let n = 0; n < size * size * 60; n++) {
    const a = Math.floor(rng() * size);
    const atHead = rng() < 0.5;
    const end = atHead ? paths[a][0] : paths[a].at(-1);
    const near = neighbours(end, size);
    const taken = near[Math.floor(rng() * near.length)];
    const b = owner[taken];
    const from = paths[b];
    if (b === a || from.length <= 3 || (from[0] !== taken && from.at(-1) !== taken)) continue;
    if (neighbours(taken, size).some((j) => j !== end && owner[j] === a)) continue;
    if (from[0] === taken) from.shift();
    else from.pop();
    if (atHead) paths[a].unshift(taken);
    else paths[a].push(taken);
    owner[taken] = a;
  }
  // Mix up which colour goes where.
  for (let i = paths.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [paths[i], paths[j]] = [paths[j], paths[i]];
  }
  return paths;
}

export function newGame(levelKey = 'small', rng = Math.random) {
  const level = levelKey in LEVELS ? levelKey : 'small';
  const { size } = LEVELS[level];
  const pairs = solution(size, rng).map((p) => [p[0], p.at(-1)]);
  return {
    level,
    size,
    pairs,
    paths: pairs.map(() => []), // what you have drawn, one per colour
    elapsedMs: 0,
    status: 'playing', // playing | won
  };
}

export const dotAt = (state, i) => state.pairs.findIndex((p) => p.includes(i));
export const pipeAt = (state, i) => state.paths.findIndex((p) => p.includes(i));

export function joined(state, k) {
  const path = state.paths[k];
  return path.length > 1 && state.pairs[k].includes(path[0]) && state.pairs[k].includes(path.at(-1));
}

export const filled = (state) => state.paths.reduce((n, p) => n + p.length, 0);

// Puts a finger down: on a dot it starts that pipe again, on a pipe it cuts it
// back to there. Returns the colour being drawn, or -1.
export function begin(state, i) {
  if (state.status !== 'playing') return -1;
  const dot = dotAt(state, i);
  const k = pipeAt(state, i);
  // The far end of a finished pipe starts it again from that dot.
  if (dot >= 0 && (k !== dot || state.paths[k].at(-1) !== i || state.paths[k].length === 1)) {
    state.paths[dot] = [i];
    return dot;
  }
  if (k < 0) return -1;
  state.paths[k].length = state.paths[k].indexOf(i) + 1;
  return k;
}

// Draws pipe `k` into the next square. Going back over it shortens it, and
// drawing over another pipe cuts that one.
export function extend(state, k, i) {
  if (state.status !== 'playing' || k < 0) return false;
  const path = state.paths[k];
  if (!path.length || !adjacent(path.at(-1), i, state.size)) return false;
  if (path.includes(i)) {
    path.length = path.indexOf(i) + 1;
    return true;
  }
  if (joined(state, k)) return false;
  const dot = dotAt(state, i);
  if (dot >= 0 && dot !== k) return false;
  const other = pipeAt(state, i);
  if (other >= 0) state.paths[other].length = state.paths[other].indexOf(i);
  path.push(i);
  if (filled(state) === state.size ** 2 && state.paths.every((_, c) => joined(state, c))) state.status = 'won';
  return true;
}

export function clear(state) {
  if (state.status !== 'playing') return;
  state.paths = state.pairs.map(() => []);
}
