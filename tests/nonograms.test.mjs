import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, runs, cluesFor, lineSolve, parsePicture, randomSolution, newGame, beginStroke, paint, undo,
} from '../games/nonograms/logic.js';
import { PICTURES } from '../games/nonograms/pictures.js';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

test('clues are the lengths of the filled runs', () => {
  assert.deepEqual(runs([1, 1, -1, 1, 0, 1, 1, 1]), [2, 1, 3]);
  assert.deepEqual(runs([0, -1]), []);
});

test('every picture can be solved without guessing, so it has one answer', () => {
  assert.equal(new Set(PICTURES.map((p) => p.name)).size, PICTURES.length);
  for (const p of PICTURES) {
    const size = p.rows.length;
    assert.ok(p.rows.every((r) => r.length === size), p.name);
    const solution = parsePicture(p.rows);
    assert.deepEqual(lineSolve(cluesFor(solution, size), size), solution, p.name);
  }
});

test('random puzzles can be solved without guessing too', () => {
  const rng = seeded(3);
  for (let n = 0; n < 40; n++) {
    const solution = randomSolution(10, rng);
    assert.deepEqual(lineSolve(cluesFor(solution, 10), 10), solution);
  }
});

test('the solver leaves a puzzle with two answers unfinished', () => {
  const diagonal = parsePicture(['#.', '.#']);
  assert.ok(lineSolve(cluesFor(diagonal, 2), 2).includes(0));
});

test('new games pick a picture not yet solved, of the right size', () => {
  const small = PICTURES.filter((p) => p.rows.length === LEVELS.small.size);
  const s = newGame('small', small.slice(1).map((p) => p.name), seeded(1));
  assert.equal(s.name, small[0].name);
  assert.equal(newGame('small', small.map((p) => p.name), seeded(1)).size, 5);
  assert.equal(newGame('random', [], seeded(1)).name, null);
});

test('filling the answer wins, crosses or not, and undo takes back a stroke', () => {
  const s = newGame('small', [], seeded(5));
  const answer = lineSolve(s.clues, s.size);
  beginStroke(s);
  paint(s, 0, -1);
  paint(s, 1, -1);
  assert.equal(undo(s), true);
  assert.deepEqual([s.marks[0], s.marks[1]], [0, 0]);
  assert.equal(undo(s), false);
  beginStroke(s);
  answer.forEach((v, i) => v === 1 && paint(s, i, 1));
  assert.equal(s.status, 'won');
  assert.equal(paint(s, 0, -1), false);
  assert.equal(undo(s), false);
});
