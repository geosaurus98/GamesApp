import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addResult, extendStreak, firstFinish, firstMove, liveStreak, startingStats, undoTo,
} from '../shared/stats.js';
import {
  GAMES, allStats, continueList, yourGames,
} from '../shared/games.js';
import {
  BACKUP_KEY, UNDO_KEY, isOurs, makeBackup, readBackup, restore, undoRestore,
} from '../shared/backup.js';
import { DONE_RANK, RANKS, maxScore, rankFor, recordDay } from '../games/spelling-hive/logic.js';

const from = (saves) => (key) => saves[key] ?? null;

// Saves as the previous version of the app wrote them.
const OLD = {
  'wotd.stats.v1': { played: 5, wins: 4, streak: 3, maxStreak: 4, lastDay: 99, dist: [0, 0, 1, 3, 0, 0] },
  'ladder.stats.v1': { played: 2, solved: 2, underPar: 1, streak: 2, maxStreak: 2, lastDay: 97 },
  'solitaire.record.v1': { played: 9, won: 3, best: { draw1: { time: 238000, moves: 120 } } },
  'freecell.record.v1': { played: 4, won: 2, best: 300000 },
  'spider.record.v1': { s1: { played: 6, won: 3, best: 491000 }, s4: { played: 1, won: 0, best: null } },
  'golf.record.v1': { played: 19, won: 1, best: -3, total: 140 },
  'bananagrams.best.v1': { quick: 440000 },
  '2048.best.v1': 9412,
  'snake.best.v1': { walls: 21 },
  'connect4.save.v1': { mode: 'hard', scores: { 1: 4, 2: 6, draws: 1 }, nextFirst: 1, state: { status: 'playing', moves: [3], board: [] } },
  'crazy8.save.v1': { players: 3, points: [10, 5, 0], wins: [2, 1, 0], first: 0, state: { status: 'over', discard: [1], hands: [[]] } },
  'blackjack.save.v1': { bank: 1250, phase: 'betting', stats: { hands: 40, wins: 18, peak: 1500 } },
};

test('records from the previous version all appear on the stats page', () => {
  const saves = { ...OLD, 'app.stats.v1': startingStats(from(OLD), 1000) };
  const { rows, bestStreak } = allStats(from(saves), 100);
  const row = (id) => rows.find((r) => r.game.id === id);
  const counts = (id) => [row(id).played, row(id).won];
  assert.deepEqual(counts('word-of-the-day'), [5, 4]);
  assert.equal(row('word-of-the-day').streak, 3);
  assert.equal(row('word-of-the-day').note, 'Usually 4 guesses');
  assert.deepEqual(counts('solitaire'), [9, 3]);
  assert.equal(row('solitaire').note, 'Draw 1 3:58');
  assert.deepEqual(counts('spider'), [7, 3]);
  assert.deepEqual(counts('connect-four'), [11, 4]);
  assert.deepEqual(counts('crazy-eights'), [3, 2]);
  assert.deepEqual(counts('blackjack'), [40, 18]);
  assert.equal(row('2048').note, 'Best 9,412');
  assert.equal(row('snake').note, 'Best: Walls 21');
  assert.equal(row('minesweeper'), undefined);
  assert.equal(bestStreak, 4);
});

test('two-player Connect Four scores are not counted as yours', () => {
  const c4 = { ...OLD['connect4.save.v1'], mode: 'two' };
  assert.deepEqual(startingStats(from({ 'connect4.save.v1': c4 }), 0).games, {});
});

test('results add up and can be taken back', () => {
  let s = addResult(null, 'x', { played: 1, won: 1 });
  s = addResult(s, 'x', { played: 1 });
  assert.deepEqual(s.games.x, { played: 2, won: 1 });
  s = addResult(s, 'x', { played: -1, won: -1 });
  assert.deepEqual(s.games.x, { played: 1, won: 0 });
  assert.equal(addResult(s, 'x', { played: -5 }).games.x.played, 0);
});

test('a missed day ends a streak on screen', () => {
  const s = { streak: 12, lastDay: 50 };
  assert.equal(liveStreak(s, 50), 12);
  assert.equal(liveStreak(s, 51), 12); // still time today
  assert.equal(liveStreak(s, 52), 0);
  assert.equal(liveStreak(null, 52), 0);
});

test('streaks extend once a day and restart after a gap', () => {
  let s = extendStreak(null, 10);
  s = extendStreak(s, 10);
  assert.equal(s.streak, 1);
  s = extendStreak(s, 11);
  assert.equal(s.streak, 2);
  s = extendStreak(s, 13);
  assert.deepEqual([s.streak, s.maxStreak], [1, 2]);
});

test('Spelling Hive: a day is played with one word and done at Great', () => {
  assert.equal(RANKS[DONE_RANK][0], 'Great');
  const puzzle = { letters: 'abcdefg', center: 'a', words: ['abcd', 'abce', 'abcde', 'abcdefg'] };
  const max = maxScore(puzzle);
  let score = 1;
  let s = recordDay(null, { day: 7, score, puzzle }, extendStreak);
  assert.deepEqual([s.played, s.done], [1, 0]);
  while (rankFor(score, max).index < DONE_RANK) score++;
  s = recordDay(s, { day: 7, score, puzzle }, extendStreak);
  s = recordDay(s, { day: 7, score: max, puzzle }, extendStreak);
  assert.deepEqual([s.played, s.done, s.streak, s.lastDay], [1, 1, 1, 7]);
  s = recordDay(s, { day: 8, score: 1, puzzle }, extendStreak);
  assert.deepEqual([s.played, s.done, s.streak], [2, 1, 1]);
});

test('undo keeps the clock and never counts a deal twice', () => {
  const deal = { moves: 0, elapsedMs: 0 };
  const now = { moves: 1, elapsedMs: 9000 };
  assert.equal(firstMove(now, 0), true);
  assert.equal(firstFinish(now), true);
  const back = undoTo(deal, now);
  assert.deepEqual([back.moves, back.elapsedMs], [0, 9000]);
  assert.equal(firstMove(back, back.moves), false);
  assert.equal(firstFinish(back), false);
});

test('a deal saved mid-game by the previous version is not counted again', () => {
  assert.equal(firstMove({ moves: 12 }, 12), false);
});

test('Continue lists unfinished games, latest first', () => {
  const saves = {
    'golf.save.v1': { state: { status: 'playing', moves: 2, columns: [[1, 2], [3]] } },
    'freecell.save.v1': { state: { status: 'playing', moves: 0, number: 5 } }, // not started
    'solitaire.save.v1': { state: { status: 'won', moves: 90, drawCount: 1 } },
    'snake.save.v1': { state: { status: 'playing', score: 8 } },
  };
  const list = continueList(from(saves), { golf: 1, snake: 2 });
  assert.deepEqual(list.map((x) => [x.game.id, x.note]), [['snake', 'Paused · score 8'], ['golf', '3 cards left']]);
});

test('Yours is favourites, then recently played', () => {
  assert.deepEqual(yourGames(['golf', 'gone'], { snake: 1, golf: 9, sudoku: 5 }).map((g) => g.id), ['golf', 'sudoku', 'snake']);
});

test('every game copes with having no saves at all', () => {
  for (const g of GAMES) {
    assert.ok(!g.progress?.(() => null), g.id);
    if (g.today) assert.equal(g.today(() => null, 1).status, 'new');
  }
  assert.deepEqual(allStats(() => null, 1).rows, []);
});

// ---------- backup ----------

function fakeStorage(data = {}, limit = Infinity) {
  const map = new Map(Object.entries(data));
  return {
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    removeItem: (k) => map.delete(k),
    setItem(k, v) {
      const used = [...map].reduce((n, [a, b]) => n + (a === k ? 0 : b.length), 0);
      if (used + v.length > limit) throw new Error('QuotaExceededError');
      map.set(k, v);
    },
    all: () => Object.fromEntries(map),
  };
}

test('mastermind: progress and fewest guesses on the home and stats pages', () => {
  const get = from({
    'mastermind.save.v1': { state: { level: 'hard', status: 'playing', guesses: [{}, {}] } },
    'mastermind.best.v1': { easy: 3, hard: 7 },
    'app.stats.v1': { games: { mastermind: { played: 4, won: 2 } } },
  });
  assert.equal(continueList(get)[0].note, 'Hard · 2 guesses');
  const row = allStats(get, 0).rows.find((r) => r.game.id === 'mastermind');
  assert.deepEqual([row.played, row.won, row.note], [4, 2, 'Fewest guesses: Easy 3 · Hard 7']);
});

test('lights out: progress and best results on the home and stats pages', () => {
  const get = from({
    'lightsout.save.v1': { state: { level: 'medium', status: 'playing', history: [3] } },
    'lightsout.best.v1': { easy: { over: 0, ms: 12000 }, hard: { over: 4, ms: 90000 } },
    'app.stats.v1': { games: { 'lights-out': { played: 3, won: 2 } } },
  });
  assert.equal(continueList(get)[0].note, 'Medium · 1 move');
  const row = allStats(get, 0).rows.find((r) => r.game.id === 'lights-out');
  assert.deepEqual([row.played, row.won, row.note], [3, 2, 'Best: Easy Par 0:12 · Hard +4 1:30']);
});

test('nonograms: progress and best times on the home and stats pages', () => {
  const get = from({
    'nonograms.save.v1': { state: { level: 'big', status: 'playing', marks: [1, -1, 1, 0] } },
    'nonograms.best.v1': { small: 30000, random: 90000 },
    'app.stats.v1': { games: { nonograms: { played: 3, won: 2 } } },
  });
  assert.equal(continueList(get)[0].note, 'Big pictures · 2 squares filled');
  const row = allStats(get, 0).rows.find((r) => r.game.id === 'nonograms');
  assert.equal(row.note, 'Best: Small 0:30 · Random 1:30');
});

test('sliding puzzle: progress and bests on the home and stats pages', () => {
  const get = from({
    'slide.save.v1': { state: { size: 4, status: 'playing', moves: 12 } },
    'slide.best.v1': { 3: { moves: 40, ms: 61000 } },
    'app.stats.v1': { games: { 'sliding-puzzle': { played: 2, won: 1 } } },
  });
  assert.equal(continueList(get)[0].note, '4 × 4 · 12 moves');
  const row = allStats(get, 0).rows.find((r) => r.game.id === 'sliding-puzzle');
  assert.equal(row.note, 'Best: 3×3 40 moves 1:01');
});

test('colour flood: progress and fewest moves on the home and stats pages', () => {
  const get = from({
    'flood.save.v1': { state: { level: 'hard', status: 'playing', used: 4, limit: 31 } },
    'flood.best.v1': { easy: 14 },
    'app.stats.v1': { games: { 'colour-flood': { played: 5, won: 3 } } },
  });
  assert.equal(continueList(get)[0].note, 'Hard · 4 of 31 moves');
  const row = allStats(get, 0).rows.find((r) => r.game.id === 'colour-flood');
  assert.deepEqual([row.played, row.won, row.note], [5, 3, 'Fewest moves: Easy 14']);
});

test('five dice: progress and best score on the home and stats pages', () => {
  const get = from({
    'dice.save.v1': { state: { status: 'playing', rolls: 1, scores: { ones: 3, chance: 20 } } },
    'dice.best.v1': 241,
    'app.stats.v1': { games: { 'five-dice': { played: 4, won: 0 } } },
  });
  assert.equal(continueList(get)[0].note, 'Turn 3 of 13');
  const row = allStats(get, 0).rows.find((r) => r.game.id === 'five-dice');
  assert.deepEqual([row.played, row.note], [4, 'Best 241']);
});

test('reversi: progress on the home page', () => {
  const get = from({ 'reversi.save.v1': { mode: 'hard', state: { status: 'playing', history: [{}, {}] } } });
  assert.equal(continueList(get)[0].note, 'Against the computer · 2 moves');
});

test('word search: progress and best times on the home and stats pages', () => {
  const get = from({
    'wordsearch.save.v1': { state: { status: 'playing', theme: 'Food', found: [{}], words: ['A', 'B', 'C'] } },
    'wordsearch.best.v1': { easy: 45000 },
    'app.stats.v1': { games: { 'word-search': { played: 2, won: 1 } } },
  });
  assert.equal(continueList(get)[0].note, 'Food · 1 of 3 words');
  assert.equal(allStats(get, 0).rows.find((r) => r.game.id === 'word-search').note, 'Best: Easy 0:45');
});

test('math cages: progress and best times on the home and stats pages', () => {
  const get = from({
    'cages.save.v1': { state: { size: 4, status: 'playing', values: [1, 2, 0, 0] } },
    'cages.best.v1': { hard: 600000 },
    'app.stats.v1': { games: { 'math-cages': { played: 2, won: 1 } } },
  });
  assert.equal(continueList(get)[0].note, '4 × 4 · 2 of 4 filled');
  assert.equal(allStats(get, 0).rows.find((r) => r.game.id === 'math-cages').note, 'Best: Hard 10:00');
});

test('checkers: progress on the home page', () => {
  const get = from({ 'checkers.save.v1': { mode: 'two', state: { status: 'playing', history: [{}] } } });
  assert.equal(continueList(get)[0].note, '2 players · 1 move');
});

test('dot pipes: progress and best times on the home and stats pages', () => {
  const get = from({
    'pipes.save.v1': { state: { size: 5, status: 'playing', paths: [[0, 1], [5], []] } },
    'pipes.best.v1': { medium: 75000 },
    'app.stats.v1': { games: { 'dot-pipes': { played: 2, won: 1 } } },
  });
  assert.equal(continueList(get)[0].note, '5 × 5 · 1 pipe drawn');
  assert.equal(allStats(get, 0).rows.find((r) => r.game.id === 'dot-pipes').note, 'Best: Medium 1:15');
});

test('word grid: progress and best scores on the home and stats pages', () => {
  const get = from({
    'wordgrid.save.v1': { state: { status: 'playing', found: ['cat', 'dog'] } },
    'wordgrid.best.v1': { 4: 37 },
    'app.stats.v1': { games: { 'word-grid': { played: 3, won: 0 } } },
  });
  assert.equal(continueList(get)[0].note, 'Paused · 2 words');
  assert.equal(allStats(get, 0).rows.find((r) => r.game.id === 'word-grid').note, 'Best: 4×4 37');
});

test('hearts: progress on the home page', () => {
  const get = from({ 'hearts.save.v1': { state: { phase: 'playing', handNo: 2, played: 3, scores: [21, 0, 0, 0] } } });
  assert.equal(continueList(get)[0].note, 'Hand 3 · you have 21 points');
});

test('game pages are not sized with dvh, which can run under Android\u2019s buttons', () => {
  const css = readFileSync(new URL('../shared/game.css', import.meta.url), 'utf8');
  assert.match(css, /\nbody \{[^}]*height: 100%;/);
  assert.doesNotMatch(css, /height: 100dvh/);
});

test('every key the games save is included in a backup', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  for (const id of readdirSync('games')) {
    const keys = [...readFileSync(`games/${id}/app.js`, 'utf8').matchAll(/_KEY = '([^']+)'/g)].map((m) => m[1]);
    assert.ok(keys.length, id);
    for (const key of keys) assert.ok(isOurs(key), key);
  }
  for (const key of ['app.settings.v1', 'app.stats.v1', 'app.recent.v1', 'app.favourites.v1']) assert.ok(isOurs(key));
  for (const key of [UNDO_KEY, BACKUP_KEY, 'other-site', 'token.v1']) assert.ok(!isOurs(key), key);
});

test('backup, restore and undo round-trip without touching other sites', () => {
  const old = fakeStorage({ '2048.best.v1': '500', 'golf.record.v1': '{"played":1}', theirs: 'x' });
  const text = JSON.stringify(makeBackup(old, 0));
  assert.ok(!text.includes('theirs'));

  const phone = fakeStorage({ '2048.best.v1': '9', 'snake.best.v1': '{"walls":3}', theirs: 'y' });
  const read = readBackup(text);
  assert.deepEqual(read.games, ['Golf', '2048']);
  assert.equal(restore(phone, read.backup, 1), true);
  assert.equal(phone.getItem('2048.best.v1'), '500');
  assert.equal(phone.getItem('snake.best.v1'), null);
  assert.equal(phone.getItem('theirs'), 'y');

  assert.equal(undoRestore(phone, 2), true);
  assert.equal(phone.getItem('2048.best.v1'), '9');
  assert.equal(phone.getItem('snake.best.v1'), '{"walls":3}');
  assert.equal(phone.getItem('golf.record.v1'), null);
});

test('running out of room puts everything back', () => {
  const before = { '2048.best.v1': '9', 'snake.best.v1': '{"walls":3}' };
  const phone = fakeStorage(before, 40);
  const { backup } = readBackup(JSON.stringify(makeBackup(fakeStorage({ 'golf.record.v1': `"${'x'.repeat(100)}"` }), 0)));
  assert.equal(restore(phone, backup, 1), false);
  assert.deepEqual(phone.all(), before);
});

test('files that are not good backups are refused', () => {
  const good = makeBackup(fakeStorage({ '2048.best.v1': '9' }), 0);
  for (const bad of ['', 'hello', '[]', 'null', '{}', '{"app":"gamesapp","data":[]}',
    JSON.stringify({ ...good, version: 2 }), JSON.stringify({ ...good, data: { '2048.best.v1': '{oops' } }),
    JSON.stringify({ ...good, data: { 'someone.else': '1' } })]) {
    assert.equal(readBackup(bad).ok, false, bad);
  }
  assert.equal(readBackup(JSON.stringify(good)).ok, true);
});
