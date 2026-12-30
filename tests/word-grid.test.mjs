import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  LEVELS, pointsFor, isPath, solve, newGame, addWord, score,
} from '../games/word-grid/logic.js';

const words = readFileSync(new URL('../games/bananagrams/words.txt', import.meta.url), 'utf8').split('\n').filter(Boolean);

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

test('longer words score more', () => {
  assert.deepEqual(['at', 'cat', 'cart', 'carts', 'carted', 'cartons', 'cartoons'].map(pointsFor), [0, 1, 1, 2, 3, 5, 11]);
});

test('paths go to touching squares, each once', () => {
  assert.equal(isPath([0, 5, 7], 4), false);
  assert.ok(isPath([0, 5, 10, 11], 4));
  assert.equal(isPath([0, 1, 0], 4), false);
  assert.equal(isPath([3, 4], 4), false); // no wrapping round the edge
});

test('the solver finds words through neighbours, counting Qu as two letters', () => {
  const cells = ['C', 'A', 'T', 'QU', 'I', 'X', 'X', 'Z', 'X'];
  const found = solve(cells, 3, ['cat', 'act', 'tac', 'quit', 'cab', 'xx', 'catz']);
  assert.deepEqual(found.sort(), ['cat', 'quit', 'tac']); // C doesn't touch T
});

test('grids have plenty of words', () => {
  const rng = seeded(3);
  for (const [key, { atLeast }] of Object.entries(LEVELS)) {
    for (let n = 0; n < 3; n++) {
      const s = newGame(key, words, rng);
      assert.ok(solve(s.cells, s.size, words).length >= atLeast);
    }
  }
});

test('words are added once, only if real and long enough', () => {
  const s = { size: 3, cells: ['C', 'A', 'T', 'X', 'X', 'X', 'X', 'X', 'X'], found: [], status: 'playing' };
  const dictionary = new Set(['cat']);
  assert.equal(addWord(s, [0, 1], dictionary), 'Too short');
  assert.equal(addWord(s, [2, 1, 0], dictionary), 'Not a word');
  assert.equal(addWord(s, [0, 1, 2], dictionary), '');
  assert.equal(addWord(s, [0, 1, 2], dictionary), 'Already found');
  assert.equal(score(s), 1);
});
