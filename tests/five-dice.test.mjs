import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORIES, scoreFor, bonus, total, newGame, roll, toggleHold, score,
} from '../games/five-dice/logic.js';

test('each line scores its own pattern', () => {
  assert.equal(scoreFor('threes', [3, 3, 1, 3, 2]), 9);
  assert.equal(scoreFor('three', [3, 3, 1, 3, 2]), 12);
  assert.equal(scoreFor('four', [3, 3, 1, 3, 2]), 0);
  assert.equal(scoreFor('four', [5, 5, 5, 5, 2]), 22);
  assert.equal(scoreFor('house', [2, 2, 6, 6, 6]), 25);
  assert.equal(scoreFor('house', [2, 2, 2, 2, 6]), 0);
  assert.equal(scoreFor('small', [1, 2, 3, 4, 4]), 30);
  assert.equal(scoreFor('small', [1, 2, 3, 5, 6]), 0);
  assert.equal(scoreFor('large', [6, 2, 3, 5, 4]), 40);
  assert.equal(scoreFor('large', [1, 2, 3, 4, 6]), 0);
  assert.equal(scoreFor('five', [4, 4, 4, 4, 4]), 50);
  assert.equal(scoreFor('chance', [1, 2, 3, 4, 6]), 16);
});

test('the top half earns a bonus at 63', () => {
  const scores = { ones: 3, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18 };
  assert.equal(bonus(scores), 35);
  assert.equal(total(scores), 98);
  assert.equal(bonus({ ...scores, ones: 2 }), 0);
});

test('three rolls a turn, held dice stay, and you must roll before scoring', () => {
  const s = newGame();
  assert.equal(score(s, 'chance'), false);
  assert.equal(toggleHold(s, 0), false);
  roll(s, () => 0.99);
  assert.deepEqual(s.dice, [6, 6, 6, 6, 6]);
  toggleHold(s, 0);
  roll(s, () => 0);
  assert.deepEqual(s.dice, [6, 1, 1, 1, 1]);
  assert.equal(roll(s, () => 0), true);
  assert.equal(roll(s, () => 0), false);
  assert.equal(score(s, 'ones'), true);
  assert.deepEqual([s.scores.ones, s.rolls, s.held.some(Boolean)], [4, 0, false]);
  roll(s);
  assert.equal(score(s, 'ones'), false);
});

test('the game ends when all thirteen lines are filled', () => {
  const s = newGame();
  for (const c of CATEGORIES) {
    roll(s);
    assert.ok(score(s, c));
  }
  assert.equal(s.status, 'done');
  assert.equal(roll(s), false);
});
