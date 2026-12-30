import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, adjacent, solution, newGame, begin, extend, joined, clear,
} from '../games/dot-pipes/logic.js';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

test('every puzzle has an answer that fills the board', () => {
  const rng = seeded(3);
  for (const { size } of Object.values(LEVELS)) {
    for (let n = 0; n < 30; n++) {
      const paths = solution(size, rng);
      assert.equal(paths.length, size);
      assert.deepEqual(paths.flat().sort((a, b) => a - b), Array.from({ length: size * size }, (_, i) => i));
      for (const path of paths) {
        assert.ok(path.length >= 3);
        path.forEach((a, i) => path.forEach((b, j) => {
          if (j > i) assert.equal(adjacent(a, b, size), j === i + 1, `${path}`);
        }));
      }
    }
  }
});

test('the pipes are not just straight rows', () => {
  const rng = seeded(4);
  const bent = solution(7, rng).filter((p) => new Set(p.map((i) => Math.floor(i / 7))).size > 1);
  assert.ok(bent.length >= 3, `${bent.length}`);
});

test('drawing the answer wins', () => {
  const answer = solution(5, seeded(8));
  const s = newGame('small', seeded(8));
  answer.forEach((path) => {
    const k = begin(s, path[0]);
    for (const i of path.slice(1)) assert.ok(extend(s, k, i));
    if (s.status === 'playing') assert.ok(joined(s, k));
  });
  assert.equal(s.status, 'won');
});

test('pipes are cut by others, can be drawn back, and stop at other dots', () => {
  const s = { size: 3, pairs: [[0, 2], [3, 5], [6, 8]], paths: [[], [], []], status: 'playing' };
  let k = begin(s, 3);
  extend(s, k, 4);
  k = begin(s, 0);
  assert.equal(extend(s, k, 3), false); // another dot
  extend(s, k, 1);
  extend(s, k, 4);
  assert.deepEqual(s.paths, [[0, 1, 4], [3], []]);
  extend(s, k, 1);
  assert.deepEqual(s.paths[0], [0, 1]);
  extend(s, k, 2);
  assert.ok(joined(s, 0));
  assert.equal(extend(s, k, 5), false); // finished, and 5 is another dot
  assert.equal(begin(s, 1), 0);
  assert.deepEqual(s.paths[0], [0, 1]);
  clear(s);
  assert.deepEqual(s.paths, [[], [], []]);
});
