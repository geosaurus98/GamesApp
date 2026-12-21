import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, makeSecret, newGame, score, setPeg, nextEmpty, submit,
} from '../games/mastermind/logic.js';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

const fill = (s, pegs) => pegs.forEach((c, i) => setPeg(s, i, c));

test('secrets fit their level', () => {
  const rng = seeded(7);
  let repeated = false;
  for (const level of Object.values(LEVELS)) {
    for (let n = 0; n < 200; n++) {
      const secret = makeSecret(level, rng);
      assert.equal(secret.length, level.length);
      assert.ok(secret.every((c) => Number.isInteger(c) && c >= 0 && c < level.colours));
      if (!level.repeats) assert.equal(new Set(secret).size, level.length);
      else repeated ||= new Set(secret).size < level.length;
    }
  }
  assert.ok(repeated);
});

test('scoring counts each peg of the answer once', () => {
  assert.deepEqual(score([0, 1, 2, 3], [0, 1, 2, 3]), { exact: 4, near: 0 });
  assert.deepEqual(score([0, 1, 2, 3], [3, 2, 1, 0]), { exact: 0, near: 4 });
  assert.deepEqual(score([0, 1, 2, 3], [4, 4, 5, 5]), { exact: 0, near: 0 });
  assert.deepEqual(score([0, 0, 1, 2], [0, 3, 0, 0]), { exact: 1, near: 1 });
  assert.deepEqual(score([0, 1, 1, 1], [1, 0, 0, 0]), { exact: 0, near: 2 });
  assert.deepEqual(score([2, 2, 3, 3], [2, 2, 2, 2]), { exact: 2, near: 0 });
});

test('a guess needs every space filled, and winning ends the game', () => {
  const s = newGame('classic', seeded(2));
  setPeg(s, 1, 0);
  assert.equal(submit(s).ok, false);
  assert.equal(nextEmpty(s.current, 1), 2);
  assert.equal(setPeg(s, 0, 6), false); // Classic has six colours
  fill(s, s.secret);
  assert.equal(nextEmpty(s.current), -1);
  assert.equal(submit(s).exact, 4);
  assert.equal(s.status, 'won');
  assert.equal(setPeg(s, 0, 1), false);
  assert.equal(submit(s).ok, false);
});

test('the game is lost when the guesses run out', () => {
  for (const [key, level] of Object.entries(LEVELS)) {
    const s = newGame(key, seeded(5));
    const wrong = s.secret.map(() => [0, 1, 2, 3, 4, 5].find((c) => !s.secret.includes(c)));
    for (let n = 0; n < level.guesses; n++) {
      assert.equal(s.status, 'playing');
      fill(s, wrong);
      assert.equal(submit(s).ok, true);
    }
    assert.equal(s.status, 'lost');
    assert.equal(s.guesses.length, level.guesses);
  }
});
