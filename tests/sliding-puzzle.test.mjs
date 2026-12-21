import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  goal, isSolved, solvable, shuffled, newGame, slide, push,
} from '../games/sliding-puzzle/logic.js';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

test('every arrangement reached by sliding counts as solvable, a swapped pair does not', () => {
  const rng = seeded(8);
  for (const size of [3, 4, 5]) {
    const s = { size, tiles: goal(size), moves: 0, status: 'playing' };
    for (let n = 0; n < 2000; n++) {
      s.status = 'playing';
      push(s, ['up', 'down', 'left', 'right'][Math.floor(rng() * 4)]);
      assert.ok(solvable(s.tiles, size), `${size}: ${s.tiles}`);
    }
    const swapped = goal(size);
    [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
    assert.equal(solvable(swapped, size), false);
  }
});

test('shuffles are solvable, mixed up and use every tile', () => {
  const rng = seeded(2);
  for (const size of [3, 4, 5]) {
    for (let n = 0; n < 300; n++) {
      const tiles = shuffled(size, rng);
      assert.ok(solvable(tiles, size));
      assert.equal(isSolved(tiles), false);
      assert.deepEqual([...tiles].sort((a, b) => a - b), [...goal(size)].sort((a, b) => a - b));
    }
  }
});

test('tapping in line with the gap slides the whole run', () => {
  const s = { ...newGame('3', seeded(1)), tiles: [1, 2, 3, 4, 5, 6, 0, 7, 8] };
  assert.equal(slide(s, 4), false); // not in line
  assert.equal(slide(s, 6), false); // the gap itself
  assert.equal(slide(s, 0), true); // the column moves down two
  assert.deepEqual(s.tiles, [0, 2, 3, 1, 5, 6, 4, 7, 8]);
  assert.equal(s.moves, 2);
});

test('the last slide wins and nothing moves after', () => {
  const s = { ...newGame('3', seeded(1)), tiles: [1, 2, 3, 4, 5, 6, 0, 7, 8] };
  assert.equal(slide(s, 8), true);
  assert.equal(s.status, 'won');
  assert.equal(s.moves, 2);
  assert.equal(push(s, 'right'), false);
});

test('a push moves the neighbour into the gap, if there is one', () => {
  const s = { ...newGame('3', seeded(1)), tiles: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
  assert.equal(push(s, 'right'), false);
  assert.equal(push(s, 'left'), true);
  assert.deepEqual(s.tiles.slice(0, 2), [1, 0]);
});
