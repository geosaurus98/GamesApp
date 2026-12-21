// Pure nonogram rules. A grid is size × size, row by row. In `marks`,
// 1 is filled, -1 is crossed out and 0 is untouched.
import { PICTURES } from './pictures.js';

export const LEVELS = {
  small: { label: 'Small pictures', size: 5 },
  big: { label: 'Big pictures', size: 10 },
  random: { label: 'Random', size: 10 },
};

// Lengths of the runs of filled squares in a line.
export function runs(line) {
  const out = [];
  let n = 0;
  for (const v of line) {
    if (v === 1) n++;
    else if (n) {
      out.push(n);
      n = 0;
    }
  }
  if (n) out.push(n);
  return out;
}

export const rowOf = (grid, size, r) => grid.slice(r * size, (r + 1) * size);
export const colOf = (grid, size, c) => Array.from({ length: size }, (_, r) => grid[r * size + c]);
const lines = (size) => [
  ...Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => r * size + c)),
  ...Array.from({ length: size }, (_, c) => Array.from({ length: size }, (_, r) => r * size + c)),
];

export function cluesFor(grid, size) {
  return {
    rows: Array.from({ length: size }, (_, r) => runs(rowOf(grid, size, r))),
    cols: Array.from({ length: size }, (_, c) => runs(colOf(grid, size, c))),
  };
}

// Every way of filling a line of this length, grouped by clue. Lines are
// short, so listing them all is quick.
const cache = new Map();
function fillings(size, clue) {
  if (!cache.has(size)) {
    const byClue = new Map();
    for (let mask = 0; mask < 2 ** size; mask++) {
      const line = Array.from({ length: size }, (_, i) => ((mask >> i) & 1 ? 1 : -1));
      const key = runs(line).join(',');
      if (!byClue.has(key)) byClue.set(key, []);
      byClue.get(key).push(line);
    }
    cache.set(size, byClue);
  }
  return cache.get(size).get(clue.join(',')) ?? [];
}

// Solves a puzzle the way a player would, one line at a time, without
// guessing. Squares it can't decide stay 0. A puzzle it finishes has exactly
// one answer.
export function lineSolve(clues, size) {
  const grid = new Array(size * size).fill(0);
  const all = lines(size);
  const allClues = [...clues.rows, ...clues.cols];
  let changed = true;
  while (changed) {
    changed = false;
    all.forEach((cells, k) => {
      const fits = fillings(size, allClues[k]).filter((f) => cells.every((i, j) => !grid[i] || grid[i] === f[j]));
      cells.forEach((i, j) => {
        if (!grid[i] && fits.length && fits.every((f) => f[j] === fits[0][j])) {
          grid[i] = fits[0][j];
          changed = true;
        }
      });
    });
  }
  return grid;
}

export const solvable = (solution, size) => !lineSolve(cluesFor(solution, size), size).includes(0);

export const parsePicture = (rows) => rows.join('').split('').map((ch) => (ch === '#' ? 1 : -1));

export function randomSolution(size, rng = Math.random) {
  for (;;) {
    const grid = Array.from({ length: size * size }, () => (rng() < 0.58 ? 1 : -1));
    if (solvable(grid, size)) return grid;
  }
}

// Picks a picture not yet solved, or any picture once they all are.
export function newGame(levelKey = 'small', solved = [], rng = Math.random) {
  const level = levelKey in LEVELS ? levelKey : 'small';
  const { size } = LEVELS[level];
  let name = null;
  let solution;
  if (level === 'random') {
    solution = randomSolution(size, rng);
  } else {
    const all = PICTURES.filter((p) => p.rows.length === size);
    const fresh = all.filter((p) => !solved.includes(p.name));
    const pool = fresh.length ? fresh : all;
    const picture = pool[Math.floor(rng() * pool.length)];
    name = picture.name;
    solution = parsePicture(picture.rows);
  }
  return {
    level,
    size,
    name,
    clues: cluesFor(solution, size),
    marks: new Array(size * size).fill(0),
    history: [], // one list of [square, old mark] for each stroke
    elapsedMs: 0,
    status: 'playing', // playing | won
  };
}

// A stroke is one tap or drag; undo takes back a whole one.
export function beginStroke(state) {
  state.history.push([]);
  if (state.history.length > 100) state.history.shift();
}

export function paint(state, i, mark) {
  if (state.status !== 'playing' || state.marks[i] === mark) return false;
  state.history.at(-1)?.push([i, state.marks[i]]);
  state.marks[i] = mark;
  const now = cluesFor(state.marks, state.size);
  if (JSON.stringify(now) === JSON.stringify(state.clues)) state.status = 'won';
  return true;
}

export function undo(state) {
  if (state.status !== 'playing') return false;
  let stroke = state.history.pop();
  while (stroke && !stroke.length) stroke = state.history.pop();
  if (!stroke) return false;
  for (const [i, mark] of stroke.reverse()) state.marks[i] = mark;
  return true;
}
