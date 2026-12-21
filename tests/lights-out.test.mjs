import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, SIZE, toggle, solve, newGame, press, undo, restart, moves, isBetter,
} from '../games/lights-out/logic.js';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

const dark = () => new Array(SIZE * SIZE).fill(false);
const lit = (lights) => lights.flatMap((on, i) => (on ? [i] : []));

test('a press flips the square and its neighbours, without wrapping', () => {
  const board = dark();
  toggle(board, SIZE, 12);
  assert.deepEqual(lit(board), [7, 11, 12, 13, 17]);
  toggle(board, SIZE, 12);
  toggle(board, SIZE, 4);
  assert.deepEqual(lit(board), [3, 4, 9]);
});

test('every puzzle can be solved, in exactly par presses', () => {
  const rng = seeded(9);
  for (const [key, { min, max }] of Object.entries(LEVELS)) {
    for (let n = 0; n < 200; n++) {
      const s = newGame(key, rng);
      const answer = solve(s.lights);
      assert.ok(answer, `${key} ${n} has a solution`);
      assert.equal(answer.length, s.par);
      assert.ok(s.par >= min && s.par <= max);
      for (const i of answer) assert.ok(press(s, i));
      assert.equal(s.status, 'won');
      assert.deepEqual(lit(s.lights), []);
    }
  }
});

test('the solver finds the shortest way and knows when there is none', () => {
  assert.deepEqual(solve(dark()), []);
  const one = dark();
  toggle(one, SIZE, 7);
  assert.deepEqual(solve(one), [7]);
  const corner = dark();
  corner[0] = true; // one of the patterns no presses can make
  assert.equal(solve(corner), null);
});

test('undo and restart put the lights back', () => {
  const s = newGame('medium', seeded(4));
  const start = [...s.lights];
  press(s, 0);
  press(s, 6);
  assert.equal(moves(s), 2);
  undo(s);
  undo(s);
  assert.equal(undo(s), false);
  assert.deepEqual(s.lights, start);
  press(s, 3);
  press(s, 9);
  s.elapsedMs = 500;
  restart(s);
  assert.deepEqual([s.lights, moves(s), s.elapsedMs], [start, 0, 500]);
});

test('a finished puzzle stays finished', () => {
  const s = newGame('easy', seeded(2));
  for (const i of solve(s.lights)) press(s, i);
  assert.equal(press(s, 0), false);
  assert.equal(undo(s), false);
  assert.equal(restart(s), false);
});

test('best is closest to par, then fastest', () => {
  assert.ok(isBetter({ over: 5, ms: 9 }, undefined));
  assert.ok(isBetter({ over: 0, ms: 900 }, { over: 2, ms: 1 }));
  assert.ok(isBetter({ over: 2, ms: 1 }, { over: 2, ms: 2 }));
  assert.ok(!isBetter({ over: 3, ms: 1 }, { over: 2, ms: 9 }));
});
