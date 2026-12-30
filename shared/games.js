// Every game in the app, in one place. The home screen, stats page, backup and
// the offline-list test all read this, so a new game needs one entry here.
//
// get(key) returns a saved value or null. `progress` describes an unfinished
// game for the Continue row (or null); `stats` feeds the stats page; daily
// games also describe today's puzzle.
import { liveStreak, STATS_KEY } from './stats.js';
import { formatTime } from './util.js';
import { LEVELS as CODE_LEVELS } from '../games/mastermind/logic.js';
import { LEVELS as LIGHT_LEVELS, parText } from '../games/lights-out/logic.js';
import { LEVELS as PICTURE_LEVELS } from '../games/nonograms/logic.js';
import { LEVELS as FLOOD_LEVELS } from '../games/colour-flood/logic.js';
import { RANKS, maxScore, rankFor, DONE_RANK } from '../games/spelling-hive/logic.js';

export const CATEGORIES = ['Words', 'Cards', 'Puzzles', 'Board', 'Arcade'];

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
const counted = (get, id) => ({ played: 0, won: 0, ...get(STATS_KEY)?.games?.[id] });
// "Easy 1:20 · Hard 9:41" from { easy: ms, hard: ms }.
const bestTimes = (best, labels) => labels
  .filter(([k]) => best?.[k] != null)
  .map(([k, label]) => `${label} ${formatTime(best[k])}`).join(' · ');
const cardGame = (get, key) => {
  const s = get(key)?.state;
  return s?.status === 'playing' && s.moves > 0 ? s : null;
};

export const GAMES = [
  {
    id: 'word-of-the-day', name: 'Word of the Day', emoji: '🟩', category: 'Words', prefix: 'wotd.',
    desc: 'Guess the hidden five-letter word in six tries.',
    today(get, day) {
      const g = get('wotd.daily.v1');
      const streak = liveStreak(get('wotd.stats.v1'), day);
      if (g?.day !== day || !g.guesses.length) return { status: 'new', streak };
      if (g.status === 'playing') return { status: 'started', streak, note: g.guesses.length === 1 ? '1 guess' : `${g.guesses.length} guesses` };
      return { status: 'done', streak, note: g.status === 'won' ? `Solved in ${g.guesses.length}` : 'Missed today' };
    },
    stats(get, day) {
      const s = get('wotd.stats.v1');
      if (!s?.played) return null;
      const usual = s.dist.indexOf(Math.max(...s.dist)) + 1;
      return { played: s.played, won: s.wins, streak: liveStreak(s, day), maxStreak: s.maxStreak, note: s.wins ? `Usually ${usual} ${usual === 1 ? 'guess' : 'guesses'}` : '' };
    },
  },
  {
    id: 'spelling-hive', name: 'Spelling Hive', emoji: '🐝', category: 'Words', prefix: 'hive.',
    desc: 'Make words from seven letters. Always use the middle one.',
    today(get, day) {
      const g = get('hive.daily.v1');
      const streak = liveStreak(get('hive.stats.v1'), day);
      if (g?.day !== day || !g.score) return { status: 'new', streak };
      const rank = rankFor(g.score, maxScore(g.puzzle));
      return { status: rank.index >= DONE_RANK ? 'done' : 'started', streak, note: `${rank.name} · ${plural(g.score, 'point')}` };
    },
    stats(get, day) {
      const s = get('hive.stats.v1');
      if (!s?.played) return null;
      return { played: s.played, won: s.done, streak: liveStreak(s, day), maxStreak: s.maxStreak, note: `Best rank ${RANKS[s.bestRank][0]}` };
    },
  },
  {
    id: 'word-ladder', name: 'Word Ladder', emoji: '🪜', category: 'Words', prefix: 'ladder.',
    desc: 'Change one letter at a time to reach the goal word.',
    today(get, day) {
      const g = get('ladder.daily.v1');
      const streak = liveStreak(get('ladder.stats.v1'), day);
      if (g?.day !== day || g.chain.length < 2) return { status: 'new', streak };
      const note = plural(g.chain.length - 1, 'step');
      return { status: g.status === 'won' ? 'done' : 'started', streak, note: g.status === 'won' ? `${note}, par ${g.puzzle.par}` : note };
    },
    stats(get, day) {
      const s = get('ladder.stats.v1');
      if (!s?.solved) return null;
      return { played: s.played, won: s.solved, streak: liveStreak(s, day), maxStreak: s.maxStreak, note: `${s.underPar} at or under par` };
    },
  },
  {
    id: 'bananagrams', name: 'Bananagrams', emoji: '🍌', category: 'Words', prefix: 'bananagrams.',
    desc: 'Race to build a crossword with every tile.',
    progress(get) {
      const s = get('bananagrams.save.v1');
      const n = s?.status === 'playing' ? Object.keys(s.board).length : 0;
      return n ? `${plural(n, 'tile')} down · ${formatTime(s.elapsedMs)}` : null;
    },
    stats(get) {
      return { ...counted(get, this.id), solveOnly: true, note: bestTimes(get('bananagrams.best.v1'), [['quick', 'Quick'], ['classic', 'Classic']]) };
    },
  },
  {
    id: 'solitaire', name: 'Solitaire', emoji: '🃏', category: 'Cards', prefix: 'solitaire.',
    desc: 'Classic Klondike. Draw 1 or Draw 3.',
    progress(get) {
      const s = cardGame(get, 'solitaire.save.v1');
      return s && `Draw ${s.drawCount} · ${plural(s.moves, 'move')}`;
    },
    stats(get) {
      const r = get('solitaire.record.v1');
      const best = { d1: r?.best?.draw1?.time, d3: r?.best?.draw3?.time };
      return r && { played: r.played, won: r.won, note: bestTimes(best, [['d1', 'Draw 1'], ['d3', 'Draw 3']]) };
    },
  },
  {
    id: 'freecell', name: 'FreeCell', emoji: '♠️', category: 'Cards', prefix: 'freecell.',
    desc: 'Solitaire with every card face up. Almost always winnable.',
    progress(get) {
      const s = cardGame(get, 'freecell.save.v1');
      return s && `Deal ${s.number} · ${plural(s.moves, 'move')}`;
    },
    stats(get) {
      const r = get('freecell.record.v1');
      return r && { played: r.played, won: r.won, note: r.best != null ? `Best ${formatTime(r.best)}` : '' };
    },
  },
  {
    id: 'spider', name: 'Spider', emoji: '🕷️', category: 'Cards', prefix: 'spider.',
    desc: 'Two decks, ten columns. Build King to Ace in one suit.',
    progress(get) {
      const s = cardGame(get, 'spider.save.v1');
      return s && `${plural(s.suitCount, 'suit')} · ${plural(s.moves, 'move')}`;
    },
    stats(get) {
      const r = get('spider.record.v1');
      if (!r) return null;
      const sets = [1, 2, 4].map((n) => [n, r[`s${n}`]]).filter(([, x]) => x);
      return {
        played: sets.reduce((n, [, x]) => n + x.played, 0),
        won: sets.reduce((n, [, x]) => n + x.won, 0),
        note: bestTimes(Object.fromEntries(sets.map(([n, x]) => [n, x.best])), [[1, '1 suit'], [2, '2 suits'], [4, '4 suits']]),
      };
    },
  },
  {
    id: 'pyramid', name: 'Pyramid', emoji: '🔺', category: 'Cards', prefix: 'pyramid.',
    desc: 'Pair up cards that add to 13 and clear the pyramid.',
    progress(get) {
      const s = cardGame(get, 'pyramid.save.v1');
      return s && `${plural(s.pyramid.filter(Boolean).length, 'card')} left`;
    },
    stats(get) {
      const r = get('pyramid.record.v1');
      return r && { played: r.played, won: r.won, note: r.best != null ? `Best ${formatTime(r.best)}` : '' };
    },
  },
  {
    id: 'golf', name: 'Golf', emoji: '⛳', category: 'Cards', prefix: 'golf.',
    desc: 'Play cards one higher or lower. Lowest score wins.',
    progress(get) {
      const s = cardGame(get, 'golf.save.v1');
      return s && `${plural(s.columns.flat().length, 'card')} left`;
    },
    stats(get) {
      const r = get('golf.record.v1');
      return r && { played: r.played, won: r.won, note: r.best != null ? `Best score ${r.best}` : '' };
    },
  },
  {
    id: 'blackjack', name: 'Blackjack', emoji: '🎰', category: 'Cards', prefix: 'blackjack.',
    desc: 'Beat the dealer to 21. Pretend chips, with a strategy coach.',
    progress(get) {
      const s = get('blackjack.save.v1');
      return s?.phase === 'player' ? `Hand in play · ${s.bank.toLocaleString()} chips` : null;
    },
    stats(get) {
      const s = get('blackjack.save.v1');
      return s?.stats?.hands ? { played: s.stats.hands, won: s.stats.wins, note: `${s.bank.toLocaleString()} chips · most ${s.stats.peak.toLocaleString()}` } : null;
    },
  },
  {
    id: 'crazy-eights', name: 'Crazy Eights', emoji: '🎴', category: 'Cards', prefix: 'crazy8.',
    desc: 'Match suit or number, eights are wild. Beat 1 to 3 computers.',
    progress(get) {
      const s = get('crazy8.save.v1')?.state;
      return s?.status === 'playing' && s.discard.length > 1 ? `${plural(s.hands[0].length, 'card')} in hand` : null;
    },
    stats(get) {
      const c = counted(get, this.id);
      return { ...c, note: c.played ? 'Rounds' : '' };
    },
  },
  {
    id: 'sudoku', name: 'Sudoku', emoji: '🔢', category: 'Puzzles', prefix: 'sudoku.',
    desc: 'Fill the grid with 1 to 9. Four levels, endless puzzles.',
    progress(get) {
      const s = get('sudoku.save.v1')?.state;
      if (s?.status !== 'playing') return null;
      const blanks = s.puzzle.filter((v) => !v).length;
      const filled = s.values.filter(Boolean).length - (81 - blanks);
      return filled ? `${s.level[0].toUpperCase()}${s.level.slice(1)} · ${Math.round((filled / blanks) * 100)}% full` : null;
    },
    stats(get) {
      return { ...counted(get, this.id), solveOnly: true, note: bestTimes(get('sudoku.best.v1'), [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']]) };
    },
  },
  {
    id: 'minesweeper', name: 'Minesweeper', emoji: '💣', category: 'Puzzles', prefix: 'minesweeper.',
    desc: 'Clear the field without setting off a mine.',
    progress(get) {
      const s = get('minesweeper.save.v1');
      return s?.status === 'playing' ? `${s.level[0].toUpperCase()}${s.level.slice(1)} · ${formatTime(s.elapsedMs)}` : null;
    },
    stats(get) {
      return { ...counted(get, this.id), note: bestTimes(get('minesweeper.best.v1'), [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]) };
    },
  },
  {
    id: 'mastermind', name: 'Mastermind', emoji: '🔐', category: 'Puzzles', prefix: 'mastermind.',
    desc: 'Crack the hidden colour code from the clues.',
    progress(get) {
      const s = get('mastermind.save.v1')?.state;
      const n = s?.status === 'playing' ? s.guesses.length : 0;
      return n ? `${CODE_LEVELS[s.level].label} · ${n} guess${n === 1 ? '' : 'es'}` : null;
    },
    stats(get) {
      const best = get('mastermind.best.v1') ?? {};
      const note = Object.entries(CODE_LEVELS).filter(([k]) => best[k]).map(([k, l]) => `${l.label} ${best[k]}`).join(' · ');
      return { ...counted(get, this.id), note: note && `Fewest guesses: ${note}` };
    },
  },
  {
    id: 'lights-out', name: 'Lights Out', emoji: '💡', category: 'Puzzles', prefix: 'lightsout.',
    desc: 'Tap to flip lights until every one is off.',
    progress(get) {
      const s = get('lightsout.save.v1')?.state;
      const n = s?.status === 'playing' ? s.history.length : 0;
      return n ? `${LIGHT_LEVELS[s.level].label} · ${plural(n, 'move')}` : null;
    },
    stats(get) {
      const best = get('lightsout.best.v1') ?? {};
      const note = Object.entries(LIGHT_LEVELS).filter(([k]) => best[k])
        .map(([k, l]) => `${l.label} ${parText(best[k].over)} ${formatTime(best[k].ms)}`).join(' · ');
      return { ...counted(get, this.id), note: note && `Best: ${note}` };
    },
  },
  {
    id: 'nonograms', name: 'Nonograms', emoji: '🖼️', category: 'Puzzles', prefix: 'nonograms.',
    desc: 'Use the numbers to reveal a hidden picture.',
    progress(get) {
      const s = get('nonograms.save.v1')?.state;
      const n = s?.status === 'playing' ? s.marks.filter((m) => m === 1).length : 0;
      return n ? `${PICTURE_LEVELS[s.level].label} · ${plural(n, 'square')} filled` : null;
    },
    stats(get) {
      const note = bestTimes(get('nonograms.best.v1'), Object.entries(PICTURE_LEVELS).map(([k, l]) => [k, l.label.split(' ')[0]]));
      return { ...counted(get, this.id), note: note && `Best: ${note}` };
    },
  },
  {
    id: 'sliding-puzzle', name: 'Sliding Puzzle', emoji: '🧩', category: 'Puzzles', prefix: 'slide.',
    desc: 'Slide the tiles into order. Use your own photo too.',
    progress(get) {
      const s = get('slide.save.v1')?.state;
      return s?.status === 'playing' && s.moves > 0 ? `${s.size} × ${s.size} · ${plural(s.moves, 'move')}` : null;
    },
    stats(get) {
      const best = get('slide.best.v1') ?? {};
      const note = Object.keys(best).map((n) => `${n}×${n} ${best[n].moves} moves ${formatTime(best[n].ms)}`).join(' · ');
      return { ...counted(get, this.id), note: note && `Best: ${note}` };
    },
  },
  {
    id: 'colour-flood', name: 'Colour Flood', emoji: '🎨', category: 'Puzzles', prefix: 'flood.',
    desc: 'Fill the board with one colour before the moves run out.',
    progress(get) {
      const s = get('flood.save.v1')?.state;
      return s?.status === 'playing' && s.used > 0 ? `${FLOOD_LEVELS[s.level].label} · ${s.used} of ${plural(s.limit, 'move')}` : null;
    },
    stats(get) {
      const best = get('flood.best.v1') ?? {};
      const note = Object.entries(FLOOD_LEVELS).filter(([k]) => best[k]).map(([k, l]) => `${l.label} ${best[k]}`).join(' · ');
      return { ...counted(get, this.id), note: note && `Fewest moves: ${note}` };
    },
  },
  {
    id: 'five-dice', name: 'Five Dice', emoji: '🎲', category: 'Board', prefix: 'dice.',
    desc: 'Roll, hold and fill your scorecard.',
    progress(get) {
      const s = get('dice.save.v1')?.state;
      const n = s?.status === 'playing' ? Object.keys(s.scores).length : 0;
      return n || s?.rolls ? `Turn ${n + 1} of 13` : null;
    },
    stats(get) {
      const best = get('dice.best.v1');
      return { ...counted(get, this.id), scoreOnly: true, note: best ? `Best ${best}` : '' };
    },
  },
  {
    id: 'reversi', name: 'Reversi', emoji: '⚫', category: 'Board', prefix: 'reversi.',
    desc: 'Trap and flip discs against the computer, or a friend.',
    progress(get) {
      const s = get('reversi.save.v1');
      const n = s?.state.status === 'playing' ? s.state.history.length : 0;
      return n ? `${s.mode === 'two' ? '2 players' : 'Against the computer'} · ${plural(n, 'move')}` : null;
    },
    stats(get) {
      const c = counted(get, this.id);
      return { ...c, note: c.played ? 'Against the computer' : '' };
    },
  },
  {
    id: 'word-search', name: 'Word Search', emoji: '🔎', category: 'Words', prefix: 'wordsearch.',
    desc: 'Find the hidden words in themed letter grids.',
    progress(get) {
      const s = get('wordsearch.save.v1')?.state;
      return s?.status === 'playing' && s.found.length ? `${s.theme} · ${s.found.length} of ${plural(s.words.length, 'word')}` : null;
    },
    stats(get) {
      const note = bestTimes(get('wordsearch.best.v1'), [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]);
      return { ...counted(get, this.id), solveOnly: true, note: note && `Best: ${note}` };
    },
  },
  {
    id: 'math-cages', name: 'Math Cages', emoji: '➗', category: 'Puzzles', prefix: 'cages.',
    desc: 'Fill the grid so every cage makes its total.',
    progress(get) {
      const s = get('cages.save.v1')?.state;
      const n = s?.status === 'playing' ? s.values.filter(Boolean).length : 0;
      return n ? `${s.size} × ${s.size} · ${n} of ${s.values.length} filled` : null;
    },
    stats(get) {
      const note = bestTimes(get('cages.best.v1'), [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]);
      return { ...counted(get, this.id), solveOnly: true, note: note && `Best: ${note}` };
    },
  },
  {
    id: 'checkers', name: 'Checkers', emoji: '♟️', category: 'Board', prefix: 'checkers.',
    desc: 'Jump and crown against the computer, or a friend.',
    progress(get) {
      const s = get('checkers.save.v1');
      const n = s?.state.status === 'playing' ? s.state.history.length : 0;
      return n ? `${s.mode === 'two' ? '2 players' : 'Against the computer'} · ${plural(n, 'move')}` : null;
    },
    stats(get) {
      const c = counted(get, this.id);
      return { ...c, note: c.played ? 'Against the computer' : '' };
    },
  },
  {
    id: 'dot-pipes', name: 'Dot Pipes', emoji: '🔗', category: 'Puzzles', prefix: 'pipes.',
    desc: 'Join the matching dots and fill every square.',
    progress(get) {
      const s = get('pipes.save.v1')?.state;
      const n = s?.status === 'playing' ? s.paths.filter((p) => p.length > 1).length : 0;
      return n ? `${s.size} × ${s.size} · ${plural(n, 'pipe')} drawn` : null;
    },
    stats(get) {
      const note = bestTimes(get('pipes.best.v1'), [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']]);
      return { ...counted(get, this.id), solveOnly: true, note: note && `Best: ${note}` };
    },
  },
  {
    id: 'word-grid', name: 'Word Grid', emoji: '🔠', category: 'Words', prefix: 'wordgrid.',
    desc: 'Swipe letters into words before the clock runs out.',
    progress(get) {
      const s = get('wordgrid.save.v1')?.state;
      return s?.status === 'playing' ? `Paused · ${plural(s.found.length, 'word')}` : null;
    },
    stats(get) {
      const best = get('wordgrid.best.v1') ?? {};
      const note = Object.keys(best).map((n) => `${n}×${n} ${best[n]}`).join(' · ');
      return { ...counted(get, this.id), scoreOnly: true, note: note && `Best: ${note}` };
    },
  },
  {
    id: 'hearts', name: 'Hearts', emoji: '♥️', category: 'Cards', prefix: 'hearts.',
    desc: 'Dodge the hearts and the queen of spades.',
    progress(get) {
      const s = get('hearts.save.v1')?.state;
      const under = s && s.phase !== 'gameOver' && (s.handNo > 0 || s.played > 0);
      return under ? `Hand ${s.handNo + 1} · you have ${plural(s.scores[0], 'point')}` : null;
    },
    stats(get) {
      const c = counted(get, this.id);
      return { ...c, note: c.played ? 'Full games to 100' : '' };
    },
  },
  {
    id: '2048', name: '2048', emoji: '🧮', category: 'Puzzles', prefix: '2048.',
    desc: 'Swipe and merge numbers to reach 2048.',
    progress(get) {
      const s = get('2048.save.v1')?.state;
      return s?.moves > 0 && !s.over ? `Score ${s.score.toLocaleString()}` : null;
    },
    stats(get) {
      const best = get('2048.best.v1');
      return { ...counted(get, this.id), note: best ? `Best ${best.toLocaleString()}` : '' };
    },
  },
  {
    id: 'connect-four', name: 'Connect Four', emoji: '🔴', category: 'Board', prefix: 'connect4.',
    desc: 'Four in a row beats the computer, or a friend.',
    progress(get) {
      const s = get('connect4.save.v1');
      return s?.state.status === 'playing' && s.state.moves.length ? `${s.mode === 'two' ? '2 players' : 'Against the computer'} · ${plural(s.state.moves.length, 'move')}` : null;
    },
    stats(get) {
      const c = counted(get, this.id);
      return { ...c, note: c.played ? 'Against the computer' : '' };
    },
  },
  {
    id: 'blocks', name: 'Falling Blocks', emoji: '🧱', category: 'Arcade', prefix: 'blocks.',
    desc: 'Fit the falling pieces together and clear rows.',
    progress(get) {
      const s = get('blocks.save.v1');
      return s?.status === 'playing' ? `Paused · score ${s.score.toLocaleString()}` : null;
    },
    stats(get) {
      const best = get('blocks.best.v1');
      return { ...counted(get, this.id), scoreOnly: true, note: best ? `Best ${best.toLocaleString()}` : '' };
    },
  },
  {
    id: 'snake', name: 'Snake', emoji: '🐍', category: 'Arcade', prefix: 'snake.',
    desc: "Swipe to steer, eat apples, don't bite yourself.",
    progress(get) {
      const s = get('snake.save.v1')?.state;
      return s?.status === 'playing' ? `Paused · score ${s.score}` : null;
    },
    stats(get) {
      const best = get('snake.best.v1') ?? {};
      const note = [['walls', 'Walls'], ['wrap', 'No walls']].filter(([k]) => best[k]).map(([k, l]) => `${l} ${best[k]}`).join(' · ');
      return { ...counted(get, this.id), scoreOnly: true, note: note && `Best: ${note}` };
    },
  },
];

export const DAILY_GAMES = GAMES.filter((g) => g.today);

// Unfinished games, most recently opened first.
export function continueList(get, recent = {}) {
  return GAMES
    .map((game) => ({ game, note: game.progress?.(get) }))
    .filter((x) => x.note)
    .sort((a, b) => (recent[b.game.id] ?? 0) - (recent[a.game.id] ?? 0));
}

// Favourites in the order they were added, then recently opened games.
export function yourGames(favourites = [], recent = {}) {
  const byId = new Map(GAMES.map((g) => [g.id, g]));
  const others = Object.keys(recent).filter((id) => !favourites.includes(id)).sort((a, b) => recent[b] - recent[a]);
  return [...favourites, ...others].map((id) => byId.get(id)).filter(Boolean);
}

// Rows for the stats page and the totals above them. Games never played are
// left out.
export function allStats(get, day) {
  const rows = GAMES.map((game) => ({ game, ...game.stats(get, day) })).filter((r) => r.played || r.note);
  return {
    rows,
    played: rows.reduce((n, r) => n + (r.played ?? 0), 0),
    won: rows.reduce((n, r) => n + (r.won ?? 0), 0),
    bestStreak: Math.max(0, ...rows.map((r) => r.maxStreak ?? 0)),
  };
}
