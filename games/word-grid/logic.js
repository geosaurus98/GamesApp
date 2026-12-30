// Pure Word Grid rules. `cells` is size × size letters ('QU' counts as one
// square); a word is spelt through touching squares, each used once.

export const LEVELS = {
  4: { label: '4 × 4', size: 4, atLeast: 60 },
  5: { label: '5 × 5', size: 5, atLeast: 120 },
};
export const TIME_MS = 3 * 60 * 1000;

// How often each letter turns up: roughly how common it is in English words.
const BAG = 'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

export const pointsFor = (word) => (word.length >= 8 ? 11 : [0, 0, 0, 1, 1, 2, 3, 5][word.length] ?? 0);

export function touching(a, b, size) {
  const dr = Math.abs(Math.floor(a / size) - Math.floor(b / size));
  const dc = Math.abs((a % size) - (b % size));
  return a !== b && dr <= 1 && dc <= 1;
}

export const isPath = (path, size) => new Set(path).size === path.length
  && path.every((i, k) => k === 0 || touching(path[k - 1], i, size));

export const wordOf = (cells, path) => path.map((i) => cells[i]).join('').toLowerCase();

// Every word from the list that can be spelt in this grid.
export function solve(cells, size, words) {
  const have = {};
  for (const ch of cells.join('').toLowerCase()) have[ch] = (have[ch] ?? 0) + 1;
  // Only words made of letters on the board are worth looking for.
  const possible = new Set();
  const prefixes = new Set();
  next: for (const word of words) {
    if (word.length < 3 || word.length > size * size + 1) continue;
    const used = {};
    for (const ch of word) {
      used[ch] = (used[ch] ?? 0) + 1;
      if (used[ch] > (have[ch] ?? 0)) continue next;
    }
    possible.add(word);
    for (let n = 1; n <= word.length; n++) prefixes.add(word.slice(0, n));
  }
  const found = new Set();
  const seen = new Array(cells.length).fill(false);
  const near = cells.map((_, a) => cells.map((__, b) => b).filter((b) => touching(a, b, size)));
  function walk(i, text) {
    const now = text + cells[i].toLowerCase();
    if (!prefixes.has(now)) return;
    if (possible.has(now)) found.add(now);
    seen[i] = true;
    for (const j of near[i]) if (!seen[j]) walk(j, now);
    seen[i] = false;
  }
  cells.forEach((_, i) => walk(i, ''));
  return [...found];
}

const randomCells = (size, rng) => Array.from({ length: size * size }, () => {
  const ch = BAG[Math.floor(rng() * BAG.length)];
  return ch === 'Q' ? 'QU' : ch;
});

// Deals grids until one has plenty of words in it.
export function newGame(levelKey, words, rng = Math.random) {
  const level = String(levelKey) in LEVELS ? String(levelKey) : '4';
  const { size, atLeast } = LEVELS[level];
  let cells;
  for (let n = 0; n < 40; n++) {
    cells = randomCells(size, rng);
    if (!words.length || solve(cells, size, words).length >= atLeast) break;
  }
  return { level, size, cells, found: [], elapsedMs: 0, status: 'ready' }; // ready | playing | over
}

// Returns '' if the word was added, otherwise why not.
export function addWord(state, path, dictionary) {
  if (state.status !== 'playing' || !isPath(path, state.size)) return 'Not a path';
  const word = wordOf(state.cells, path);
  if (word.length < 3) return 'Too short';
  if (state.found.includes(word)) return 'Already found';
  if (!dictionary.has(word)) return 'Not a word';
  state.found.push(word);
  return '';
}

export const score = (state) => state.found.reduce((n, w) => n + pointsFor(w), 0);
