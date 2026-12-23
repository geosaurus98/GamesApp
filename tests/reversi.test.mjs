import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  flips, movesFor, count, newGame, play, undo, bestMove,
} from '../games/reversi/logic.js';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

test('black starts with four moves, each turning one disc', () => {
  const s = newGame();
  const moves = movesFor(s.board, 1);
  assert.deepEqual(moves, [19, 26, 37, 44]);
  for (const i of moves) assert.equal(flips(s.board, i, 1).length, 1);
});

test('playing turns the trapped discs, and undo puts them back', () => {
  const s = newGame();
  const before = [...s.board];
  assert.deepEqual(play(s, 19), [27]);
  assert.deepEqual([count(s.board, 1), count(s.board, 2), s.turn], [4, 1, 2]);
  assert.equal(play(s, 0), null);
  assert.equal(undo(s), true);
  assert.deepEqual([s.board, s.turn], [before, 1]);
});

test('lines do not wrap round the edge of the board', () => {
  const board = new Array(64).fill(0);
  board[6] = 1;
  board[7] = 2;
  assert.deepEqual(flips(board, 8, 1), []);
});

test('a player with no move misses a turn, and the game ends when neither has one', () => {
  const s = newGame();
  s.board = new Array(64).fill(0);
  s.board[1] = s.board[62] = 2;
  s.board[2] = s.board[63] = 1;
  play(s, 0); // turns 1; white can't reply, black still can
  assert.deepEqual([s.turn, s.passed, s.status], [1, 2, 'playing']);
  play(s, 61);
  assert.deepEqual([s.status, s.winner], ['over', 1]);
});

test('the computer always moves legally, and Medium beats random play', () => {
  const rng = seeded(4);
  let wins = 0;
  for (let n = 0; n < 6; n++) {
    const s = newGame();
    const smart = (n % 2) + 1;
    while (s.status === 'playing') {
      const i = bestMove(s, s.turn === smart ? 'medium' : 'easy', rng);
      assert.ok(play(s, i));
    }
    if (s.winner === smart) wins++;
  }
  assert.ok(wins >= 5, `${wins} of 6`);
});

test('Hard takes a corner', () => {
  const s = newGame();
  s.board = new Array(64).fill(0);
  s.board[1] = 2;
  s.board[2] = 1;
  s.board[27] = s.board[36] = 2;
  s.board[28] = s.board[35] = 1;
  assert.equal(bestMove(s, 'hard', seeded(2)), 0);
});
