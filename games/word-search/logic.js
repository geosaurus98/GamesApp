// Pure word search rules. The grid is one string of size × size letters.
import { THEMES, wordsIn } from './themes.js';

export const LEVELS = {
  easy: { label: 'Easy', size: 8, count: 6, dirs: [[0, 1], [1, 0]] },
  medium: { label: 'Medium', size: 10, count: 8, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1]] },
  hard: { label: 'Hard', size: 12, count: 12, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]] },
};

const reverse = (word) => [...word].reverse().join('');

function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// No word may hide inside another, forwards or backwards.
function pickWords(pool, count, rng) {
  const picked = [];
  for (const word of shuffle(pool, rng)) {
    const clash = picked.some((other) => [word, reverse(word)].some((w) => other.includes(w) || w.includes(other) || w.includes(reverse(other))));
    if (!clash) picked.push(word);
    if (picked.length === count) break;
  }
  return picked;
}

// Squares in a straight line from a to b inclusive, or null if they don't
// line up across, down or diagonally.
export function lineCells(size, a, b) {
  const dr = Math.floor(b / size) - Math.floor(a / size);
  const dc = (b % size) - (a % size);
  if (dr && dc && Math.abs(dr) !== Math.abs(dc)) return null;
  const length = Math.max(Math.abs(dr), Math.abs(dc));
  const step = Math.sign(dr) * size + Math.sign(dc);
  return Array.from({ length: length + 1 }, (_, k) => a + k * step);
}

function build(words, level, rng) {
  const { size, dirs } = level;
  const grid = new Array(size * size).fill('');
  for (const word of [...words].sort((a, b) => b.length - a.length)) {
    const spots = [];
    for (const [dr, dc] of dirs) {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const endR = r + dr * (word.length - 1);
          const endC = c + dc * (word.length - 1);
          if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;
          if ([...word].every((ch, k) => ['', ch].includes(grid[(r + dr * k) * size + c + dc * k]))) spots.push([r, c, dr, dc]);
        }
      }
    }
    if (!spots.length) return null;
    const [r, c, dr, dc] = spots[Math.floor(rng() * spots.length)];
    [...word].forEach((ch, k) => { grid[(r + dr * k) * size + c + dc * k] = ch; });
  }
  // Fill the gaps with letters from the words, so they don't stand out.
  const letters = words.join('');
  return grid.map((ch) => ch || letters[Math.floor(rng() * letters.length)]).join('');
}

export function newGame(levelKey = 'easy', lastTheme = null, rng = Math.random) {
  const level = levelKey in LEVELS ? levelKey : 'easy';
  const { size, count } = LEVELS[level];
  const themes = Object.keys(THEMES).filter((t) => t !== lastTheme);
  const theme = themes[Math.floor(rng() * themes.length)];
  for (;;) {
    const words = pickWords(wordsIn(theme).filter((w) => w.length <= size), count, rng);
    const letters = build(words, LEVELS[level], rng);
    if (letters) {
      return { level, theme, size, letters, words: words.sort(), found: [], elapsedMs: 0, status: 'playing' };
    }
  }
}

// Marks the line from a to b as found if it spells a word still on the list,
// read either way. Returns the word, or null.
export function select(state, a, b) {
  if (state.status !== 'playing') return null;
  const cells = lineCells(state.size, a, b);
  if (!cells) return null;
  const text = cells.map((i) => state.letters[i]).join('');
  const word = [text, reverse(text)].find((w) => state.words.includes(w) && !state.found.some((f) => f.word === w));
  if (!word) return null;
  state.found.push({ word, from: a, to: b });
  if (state.found.length === state.words.length) state.status = 'won';
  return word;
}
