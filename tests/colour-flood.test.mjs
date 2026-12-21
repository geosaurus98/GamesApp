import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, COLOUR_COUNT, patch, flood, greedy, newGame, choose, restart,
} from '../games/colour-flood/logic.js';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

test('the patch is the joined squares of the corner colour', () => {
  const cells = [0, 0, 1,
    1, 0, 1,
    0, 1, 0];
  assert.deepEqual([...patch(cells, 3)].sort(), [0, 1, 4]);
  assert.deepEqual([...patch(flood(cells, 3, 1), 3)].sort(), [0, 1, 2, 3, 4, 5, 7]);
  assert.equal(cells[0], 0); // flood returns a new board
});

test('every board can be finished within its limit', () => {
  const rng = seeded(6);
  for (const [key, { spare }] of Object.entries(LEVELS)) {
    for (let n = 0; n < 40; n++) {
      const s = newGame(key, rng);
      assert.ok(s.cells.every((c) => c >= 0 && c < COLOUR_COUNT));
      const way = greedy(s.cells, s.size);
      assert.equal(s.limit, way.length + spare);
      for (const colour of way) assert.ok(choose(s, colour));
      assert.equal(s.status, 'won');
    }
  }
});

test('moves run out, a repeat colour costs nothing, and restart starts over', () => {
  const s = newGame('easy', seeded(3));
  const start = [...s.cells];
  assert.equal(choose(s, s.cells[0]), false);
  assert.equal(choose(s, COLOUR_COUNT), false);
  // Flip between two colours so the board is never filled.
  s.limit = 2;
  const other = [0, 1, 2, 3, 4, 5].filter((c) => c !== s.cells[0]);
  choose(s, other[0]);
  choose(s, other[1]);
  assert.equal(s.status, 'lost');
  assert.equal(choose(s, other[2]), false);
  restart(s);
  assert.deepEqual([s.cells, s.used, s.status], [start, 0, 'playing']);
});
