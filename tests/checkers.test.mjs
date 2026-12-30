import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DRAW_AFTER, newGame, legalMoves, play, undo, bestMove,
} from '../games/checkers/logic.js';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// A game with only these pieces: { square: piece }.
function set(pieces, turn = 1) {
  const s = newGame();
  s.board = new Array(64).fill(0);
  for (const [i, v] of Object.entries(pieces)) s.board[i] = v;
  s.turn = turn;
  return s;
}

test('each side starts with twelve pieces and black has seven moves', () => {
  const s = newGame();
  assert.equal(s.board.filter((v) => v === 1).length, 12);
  assert.equal(s.board.filter((v) => v === 2).length, 12);
  assert.equal(legalMoves(s.board, 1).length, 7);
});

test('a jump must be taken, and a double jump is one move', () => {
  const s = set({ 56: 1, 62: 1, 49: 2, 35: 2, 1: 2 });
  const moves = legalMoves(s.board, 1);
  assert.deepEqual(moves, [{ from: 56, path: [42, 28], captures: [49, 35] }]);
  assert.equal(play(s, { from: 62, path: [53] }), false);
  assert.equal(play(s, moves[0]), true);
  assert.deepEqual([s.board[28], s.board[49], s.board[35], s.turn], [1, 0, 0, 2]);
  assert.equal(undo(s), true);
  assert.equal(s.board[49], 2);
});

test('a man is crowned on the far row and stops there', () => {
  const s = set({ 17: 1, 10: 2, 12: 2 });
  const [move] = legalMoves(s.board, 1);
  assert.deepEqual(move.path, [3]);
  play(s, move);
  assert.equal(s.board[3], 3);
});

test('kings move both ways; men only forwards', () => {
  assert.equal(legalMoves(set({ 35: 3 }).board, 1).length, 4);
  assert.equal(legalMoves(set({ 35: 1 }).board, 1).length, 2);
});

test('a side with no move loses, and kings alone eventually draw', () => {
  const s = set({ 42: 1, 33: 2 });
  play(s, legalMoves(s.board, 1)[0]);
  assert.deepEqual([s.status, s.winner], ['over', 1]);
  const d = set({ 56: 3, 7: 4 });
  d.quiet = DRAW_AFTER - 1;
  play(d, legalMoves(d.board, 1)[0]);
  assert.deepEqual([d.status, d.winner], ['over', 0]);
});

test('Medium beats random play', () => {
  const rng = seeded(11);
  let wins = 0;
  for (let n = 0; n < 4; n++) {
    const s = newGame();
    const smart = (n % 2) + 1;
    while (s.status === 'playing') {
      const moves = legalMoves(s.board, s.turn);
      const move = s.turn === smart ? bestMove(s, 'medium', rng) : moves[Math.floor(rng() * moves.length)];
      assert.ok(play(s, move));
    }
    if (s.winner === smart) wins++;
  }
  assert.ok(wins >= 3, `${wins} of 4`);
});
