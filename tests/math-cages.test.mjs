import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, cageMet, countSolutions, generate, newGame, mistakes, setValue, toggleNote, undo,
} from '../games/math-cages/logic.js';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

test('cage totals', () => {
  assert.ok(cageMet({ op: '+', target: 7 }, [3, 1, 3]));
  assert.ok(cageMet({ op: '×', target: 12 }, [2, 6]));
  assert.ok(cageMet({ op: '−', target: 3 }, [2, 5]));
  assert.ok(cageMet({ op: '÷', target: 3 }, [2, 6]));
  assert.ok(!cageMet({ op: '÷', target: 2 }, [2, 6]));
});

test('every puzzle has exactly one answer, and its cages cover the grid once', () => {
  const rng = seeded(7);
  for (const { size } of Object.values(LEVELS)) {
    for (let n = 0; n < 8; n++) {
      const { solution, cages } = generate(size, rng);
      assert.equal(countSolutions(cages, size), 1);
      assert.deepEqual(cages.flatMap((c) => c.cells).sort((a, b) => a - b), [...solution.keys()]);
      for (const cage of cages) assert.ok(cageMet(cage, cage.cells.map((i) => solution[i])));
      for (let k = 0; k < size; k++) {
        assert.equal(new Set(solution.slice(k * size, (k + 1) * size)).size, size);
        assert.equal(new Set(solution.filter((_, i) => i % size === k)).size, size);
      }
    }
  }
});

test('the counter notices a puzzle with two answers', () => {
  const cages = [{ cells: [0, 1], op: '+', target: 3 }, { cells: [2, 3], op: '+', target: 3 }];
  assert.equal(countSolutions(cages, 2), 2);
});

test('mistakes, notes, undo and winning', () => {
  const rng = seeded(9);
  const s = newGame('easy', seeded(9));
  const { solution } = generate(4, rng);
  assert.ok(toggleNote(s, 1, solution[0]));
  setValue(s, 0, solution[0]);
  assert.equal(s.notes[1], 0); // the same row's note goes
  setValue(s, 1, solution[0]);
  assert.ok(mistakes(s).has(0) && mistakes(s).has(1));
  undo(s);
  assert.equal(s.values[1], 0);
  solution.forEach((v, i) => setValue(s, i, v));
  assert.equal(s.status, 'won');
  assert.equal(undo(s), false);
});
