import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, newGame, lineCells, select } from '../games/word-search/logic.js';
import { THEMES, wordsIn } from '../games/word-search/themes.js';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// Where a word sits, looking in the directions the level allows.
function find(s, word) {
  for (let a = 0; a < s.size ** 2; a++) {
    for (const [dr, dc] of LEVELS[s.level].dirs) {
      const r = Math.floor(a / s.size) + dr * (word.length - 1);
      const c = (a % s.size) + dc * (word.length - 1);
      if (r < 0 || r >= s.size || c < 0 || c >= s.size) continue;
      const b = r * s.size + c;
      if (lineCells(s.size, a, b).map((i) => s.letters[i]).join('') === word) return [a, b];
    }
  }
  return null;
}

test('themes are plain capitals with no repeats and enough short words', () => {
  for (const theme of Object.keys(THEMES)) {
    const words = wordsIn(theme);
    assert.ok(words.every((w) => /^[A-Z]{3,8}$/.test(w)), theme);
    assert.equal(new Set(words).size, words.length, theme);
    assert.ok(words.filter((w) => w.length <= 8).length >= 20, theme);
  }
});

test('every word listed is in the grid', () => {
  const rng = seeded(5);
  for (const [level, { size, count }] of Object.entries(LEVELS)) {
    let last = null;
    for (let n = 0; n < 60; n++) {
      const s = newGame(level, last, rng);
      assert.notEqual(s.theme, last);
      last = s.theme;
      assert.equal(s.letters.length, size * size);
      assert.equal(s.words.length, count);
      for (const word of s.words) assert.ok(find(s, word), `${level} ${word}`);
    }
  }
});

test('only straight lines count', () => {
  assert.deepEqual(lineCells(8, 0, 3), [0, 1, 2, 3]);
  assert.deepEqual(lineCells(8, 0, 18), [0, 9, 18]);
  assert.deepEqual(lineCells(8, 16, 2), [16, 9, 2]);
  assert.equal(lineCells(8, 0, 10), null);
});

test('words are found from either end, once, and the last one wins', () => {
  const s = newGame('easy', null, seeded(2));
  const [first, ...rest] = s.words;
  const [a, b] = find(s, first);
  assert.equal(select(s, b, a), first);
  assert.equal(select(s, a, b), null);
  for (const word of rest) assert.equal(select(s, ...find(s, word)), word);
  assert.equal(s.status, 'won');
});
