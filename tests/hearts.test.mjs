import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  QUEEN, TWO_OF_CLUBS, newGame, nextHand, passCards, choosePass, legal, playCard, collect, chooseCard, winnerOf,
} from '../games/hearts/logic.js';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

const card = (suit, rank) => ({ id: suit * 13 + rank - 1, suit, rank });
const table = (hands, extra = {}) => ({ phase: 'playing', turn: 0, trick: [], played: 1, broken: false, hands, taken: [0, 0, 0, 0], scores: [0, 0, 0, 0], ...extra });

test('passing moves three cards round the table', () => {
  const s = newGame(seeded(2));
  assert.equal(s.phase, 'passing');
  const mine = choosePass(s.hands[0]);
  const fromRight = choosePass(s.hands[3]); // passing left, you get from the right
  assert.equal(passCards(s, mine.slice(0, 2)), false);
  assert.ok(passCards(s, mine));
  assert.deepEqual([...s.received].sort(), [...fromRight].sort());
  assert.ok(s.hands.every((h) => h.length === 13));
  assert.ok(mine.every((id) => s.hands[1].some((c) => c.id === id)));
  assert.ok(s.hands[s.turn].some((c) => c.id === TWO_OF_CLUBS));
});

test('follow suit, and hearts can’t lead until broken', () => {
  const s = table([[card(1, 5), card(2, 9)], [], [], []]);
  assert.deepEqual(legal(s, 0).map((c) => c.suit), [2]);
  s.broken = true;
  assert.equal(legal(s, 0).length, 2);
  s.trick = [{ player: 3, card: card(1, 2) }];
  assert.deepEqual(legal(s, 0).map((c) => c.suit), [1]);
});

test('no points on the first trick', () => {
  const s = table([[card(1, 5), card(0, 12), card(2, 9)], [], [], []], { played: 0, trick: [{ player: 3, card: card(3, 2) }] });
  assert.deepEqual(legal(s, 0).map((c) => c.suit), [2]);
});

test('the highest card of the suit led takes the trick, aces high', () => {
  assert.equal(winnerOf([
    { player: 2, card: card(2, 13) }, { player: 3, card: card(2, 1) }, { player: 0, card: card(0, 1) }, { player: 1, card: card(2, 4) },
  ]), 3);
});

test('taking every point gives the others 26', () => {
  const s = table([[], [], [], []], { played: 12, taken: [0, 12, 0, 0], trick: [
    { player: 1, card: card(0, 1) }, { player: 2, card: card(0, 12) }, { player: 3, card: card(1, 2) }, { player: 0, card: card(0, 2) },
  ] });
  collect(s);
  assert.deepEqual([s.moon, s.scores, s.phase], [1, [26, 0, 26, 26], 'handOver']);
});

test('whole games play out legally to 100, with 26 or 78 points a hand', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const rng = seeded(seed);
    const s = newGame(rng);
    let hands = 0;
    while (s.phase !== 'gameOver') {
      if (s.phase === 'passing') assert.ok(passCards(s, choosePass(s.hands[0])));
      while (s.phase === 'playing') {
        if (s.trick.length === 4) collect(s);
        else assert.ok(playCard(s, s.turn, chooseCard(s, s.turn)));
      }
      assert.ok([26, 78].includes(s.taken.reduce((a, b) => a + b)));
      assert.ok(++hands < 40);
      if (s.phase === 'handOver') nextHand(s, rng);
    }
    assert.ok(s.scores.some((n) => n >= 100));
    assert.ok(!s.hands.flat().some((c) => c.id === QUEEN));
  }
});
