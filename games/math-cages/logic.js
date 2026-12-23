// Pure Math Cages rules. Fill a size × size grid with 1 to size, once each per
// row and column, so that every outlined cage makes its total.

export const LEVELS = {
  easy: { label: 'Easy', size: 4 },
  medium: { label: 'Medium', size: 5 },
  hard: { label: 'Hard', size: 6 },
};

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function neighbours(i, size) {
  const r = Math.floor(i / size);
  const c = i % size;
  return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]
    .filter(([y, x]) => y >= 0 && y < size && x >= 0 && x < size)
    .map(([y, x]) => y * size + x);
}

// Does this full set of values make the cage's total?
export function cageMet({ op, target }, values) {
  if (op === '=') return values[0] === target;
  if (op === '+') return values.reduce((a, b) => a + b, 0) === target;
  if (op === '×') return values.reduce((a, b) => a * b, 1) === target;
  const [hi, lo] = [...values].sort((a, b) => b - a);
  return op === '−' ? hi - lo === target : hi / lo === target;
}

function latinSquare(size, rng) {
  const order = () => shuffle([...Array(size).keys()], rng);
  const rows = order();
  const cols = order();
  const digits = order();
  return rows.flatMap((r) => cols.map((c) => digits[(r + c) % size] + 1));
}

function makeCages(solution, size, rng) {
  const cageOf = new Array(size * size).fill(-1);
  const cages = [];
  for (const start of shuffle([...Array(size * size).keys()], rng)) {
    if (cageOf[start] >= 0) continue;
    const cells = [start];
    cageOf[start] = cages.length;
    const roll = rng();
    const wanted = roll < 0.08 ? 1 : roll < 0.65 ? 2 : roll < 0.93 ? 3 : 4;
    while (cells.length < wanted) {
      const free = cells.flatMap((i) => neighbours(i, size)).filter((i) => cageOf[i] < 0);
      if (!free.length) break;
      const next = pick(free, rng);
      cageOf[next] = cages.length;
      cells.push(next);
    }
    cells.sort((a, b) => a - b);
    const values = cells.map((i) => solution[i]);
    const [hi, lo] = [...values].sort((a, b) => b - a);
    let op = '=';
    if (cells.length === 2) op = hi % lo === 0 && rng() < 0.8 ? '÷' : pick(['−', '−', '+', '×'], rng);
    else if (cells.length > 2) op = pick(['+', '×'], rng);
    const target = op === '−' ? hi - lo : op === '÷' ? hi / lo : op === '×' ? values.reduce((a, b) => a * b, 1) : values.reduce((a, b) => a + b, 0);
    cages.push({ cells, op, target });
  }
  return cages;
}

// How many ways the puzzle can be filled, stopping at `limit`.
export function countSolutions(cages, size, limit = 2) {
  const cageOf = [];
  cages.forEach((cage) => cage.cells.forEach((i) => { cageOf[i] = cage; }));
  const grid = new Array(size * size).fill(0);
  const rows = new Array(size).fill(0);
  const cols = new Array(size).fill(0);
  let found = 0;

  // Could the cage still make its total with `v` in square i?
  function fits(i, v) {
    const { cells, op, target } = cageOf[i];
    const values = cells.map((j) => (j === i ? v : grid[j]));
    const filled = values.filter(Boolean);
    const left = values.length - filled.length;
    if (!left) return cageMet(cageOf[i], values);
    if (op === '+') {
      const sum = filled.reduce((a, b) => a + b, 0);
      return sum + left <= target && sum + left * size >= target;
    }
    if (op === '×') {
      const product = filled.reduce((a, b) => a * b, 1);
      return target % product === 0 && target / product <= size ** left;
    }
    if (op === '−') return v + target <= size || v - target >= 1;
    return v * target <= size || v % target === 0;
  }

  function options(i) {
    const used = rows[Math.floor(i / size)] | cols[i % size];
    const out = [];
    for (let v = 1; v <= size; v++) if (!(used & (1 << v)) && fits(i, v)) out.push(v);
    return out;
  }

  function search() {
    // Fill the most restricted square first.
    let best = -1;
    let choices = null;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i]) continue;
      const list = options(i);
      if (!choices || list.length < choices.length) {
        best = i;
        choices = list;
        if (list.length < 2) break;
      }
    }
    if (best < 0) {
      found++;
      return;
    }
    const r = Math.floor(best / size);
    const c = best % size;
    for (const v of choices) {
      grid[best] = v;
      rows[r] |= 1 << v;
      cols[c] |= 1 << v;
      search();
      grid[best] = 0;
      rows[r] &= ~(1 << v);
      cols[c] &= ~(1 << v);
      if (found >= limit) return;
    }
  }

  search();
  return found;
}

// A puzzle with exactly one answer.
export function generate(size, rng = Math.random) {
  for (;;) {
    const solution = latinSquare(size, rng);
    const cages = makeCages(solution, size, rng);
    if (cages.filter((c) => c.op === '=').length <= size - 2 && countSolutions(cages, size) === 1) return { solution, cages };
  }
}

export function newGame(levelKey = 'easy', rng = Math.random) {
  const level = levelKey in LEVELS ? levelKey : 'easy';
  const { size } = LEVELS[level];
  const { cages } = generate(size, rng);
  return {
    level,
    size,
    cages,
    values: new Array(size * size).fill(0),
    notes: new Array(size * size).fill(0), // bit v set = v pencilled in
    history: [],
    elapsedMs: 0,
    status: 'playing', // playing | won
  };
}

// Squares that break a rule you can see: a repeat in a row or column, or a
// full cage with the wrong total.
export function mistakes(state) {
  const { size, values, cages } = state;
  const bad = new Set();
  values.forEach((v, i) => {
    if (!v) return;
    values.forEach((w, j) => {
      if (i !== j && v === w && (Math.floor(i / size) === Math.floor(j / size) || i % size === j % size)) bad.add(i);
    });
  });
  for (const cage of cages) {
    const filled = cage.cells.map((i) => values[i]);
    if (filled.every(Boolean) && !cageMet(cage, filled)) cage.cells.forEach((i) => bad.add(i));
  }
  return bad;
}

function remember(state) {
  state.history.push({ values: [...state.values], notes: [...state.notes] });
  if (state.history.length > 100) state.history.shift();
}

// Writes a number, or rubs it out with 0 (which also clears the notes).
export function setValue(state, i, v) {
  if (state.status !== 'playing' || (state.values[i] === v && (v || !state.notes[i]))) return false;
  remember(state);
  state.values[i] = v;
  state.notes[i] = 0;
  if (v) {
    const { size } = state;
    for (let j = 0; j < size * size; j++) {
      if (Math.floor(i / size) === Math.floor(j / size) || i % size === j % size) state.notes[j] &= ~(1 << v);
    }
  }
  if (state.values.every(Boolean) && !mistakes(state).size) state.status = 'won';
  return true;
}

export function toggleNote(state, i, v) {
  if (state.status !== 'playing' || state.values[i]) return false;
  remember(state);
  state.notes[i] ^= 1 << v;
  return true;
}

export function undo(state) {
  const last = state.status === 'playing' && state.history.pop();
  if (!last) return false;
  Object.assign(state, last);
  return true;
}
