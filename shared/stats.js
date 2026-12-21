// Counts for the stats page, plus the streak and undo rules that several
// games share. The functions taking plain objects have no DOM or storage, so
// they run under `node --test`.
import { load, store } from './util.js';

export const STATS_KEY = 'app.stats.v1'; // { since, games: { id: { played, won } } }
export const RECENT_KEY = 'app.recent.v1'; // { id: time last opened }
export const FAVOURITES_KEY = 'app.favourites.v1'; // [id, ...]

// ---------- counts for games that keep no record of their own ----------

export function addResult(stats, id, { played = 0, won = 0 }) {
  const games = { ...stats?.games };
  const g = { played: 0, won: 0, ...games[id] };
  games[id] = { played: Math.max(0, g.played + played), won: Math.max(0, g.won + won) };
  return { ...stats, games };
}

// Negative numbers take a result back (undoing a finished game).
export function recordGame(id, { won = false, played = true } = {}) {
  store(STATS_KEY, addResult(load(STATS_KEY, null), id, { played: Number(played), won: Number(won) }));
}

// First run after this page existed: carry over the scoreboards of games that
// only kept a running score, which the player can reset. Runs once.
export function startingStats(get, now) {
  let stats = { since: now, games: {} };
  const c4 = get('connect4.save.v1');
  if (c4?.scores && c4.mode !== 'two') {
    const { 1: won = 0, 2: lost = 0, draws = 0 } = c4.scores;
    stats = addResult(stats, 'connect-four', { played: won + lost + draws, won });
  }
  const c8 = get('crazy8.save.v1');
  if (Array.isArray(c8?.wins)) {
    stats = addResult(stats, 'crazy-eights', { played: c8.wins.reduce((a, b) => a + b, 0), won: c8.wins[0] });
  }
  return stats;
}

export function setUpStats() {
  if (!load(STATS_KEY, null)) store(STATS_KEY, startingStats((key) => load(key, null), Date.now()));
}

// ---------- daily streaks ----------

// A streak is alive if the last puzzle was today's or yesterday's.
export function liveStreak(stats, today) {
  return stats?.lastDay != null && stats.lastDay >= today - 1 ? stats.streak ?? 0 : 0;
}

// Count one finished day. Doing the same day twice changes nothing.
export function extendStreak(stats, day) {
  const s = { streak: 0, maxStreak: 0, lastDay: null, ...stats };
  if (s.lastDay === day) return s;
  s.streak = s.lastDay === day - 1 ? s.streak + 1 : 1;
  s.maxStreak = Math.max(s.maxStreak, s.streak);
  s.lastDay = day;
  return s;
}

// ---------- card games: undo, and counting each deal once ----------

// Undo puts the cards back but not the clock, and remembers what has already
// been counted so one deal can't be won or played twice.
export function undoTo(previous, current) {
  return {
    ...previous,
    elapsedMs: Math.max(previous.elapsedMs ?? 0, current.elapsedMs ?? 0),
    counted: current.counted,
    finished: current.finished,
    scored: current.scored,
  };
}

// True the first time a deal is played. Saves from before `counted` existed
// were counted on their first move.
export function firstMove(state, movesBefore) {
  if (state.counted ?? movesBefore > 0) return false;
  state.counted = true;
  return true;
}

// True the first time a deal is won.
export function firstFinish(state) {
  if (state.finished) return false;
  state.finished = true;
  return true;
}
