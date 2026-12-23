// Pure Reversi rules. The board is 64 squares: 0 empty, 1 black, 2 white.
// Black moves first.

export const SIZE = 8;
export const LEVELS = {
  easy: { label: 'Easy', depth: 0 },
  medium: { label: 'Medium', depth: 2 },
  hard: { label: 'Hard', depth: 5 },
};

const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

// The discs turned over if `player` plays at `i`. Empty means it isn't a move.
export function flips(board, i, player) {
  if (i < 0 || i >= 64 || board[i]) return [];
  const out = [];
  for (const [dr, dc] of DIRS) {
    let r = Math.floor(i / SIZE) + dr;
    let c = (i % SIZE) + dc;
    const run = [];
    while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r * SIZE + c] === 3 - player) {
      run.push(r * SIZE + c);
      r += dr;
      c += dc;
    }
    if (run.length && r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r * SIZE + c] === player) out.push(...run);
  }
  return out;
}

export function movesFor(board, player) {
  const out = [];
  for (let i = 0; i < 64; i++) if (flips(board, i, player).length) out.push(i);
  return out;
}

export const count = (board, player) => board.filter((v) => v === player).length;

export function newGame() {
  const board = new Array(64).fill(0);
  board[27] = board[36] = 2;
  board[28] = board[35] = 1;
  return {
    board,
    turn: 1,
    history: [], // { board, turn } before each move
    passed: 0, // the player who just had to miss a turn
    status: 'playing', // playing | over
    winner: 0, // 0 is a draw
  };
}

function place(board, i, player, turned) {
  const next = [...board];
  next[i] = player;
  for (const j of turned) next[j] = player;
  return next;
}

// Plays a move and returns the discs turned over, or null if it isn't legal.
export function play(state, i) {
  if (state.status !== 'playing') return null;
  const me = state.turn;
  const turned = flips(state.board, i, me);
  if (!turned.length) return null;
  state.history.push({ board: state.board, turn: me });
  state.board = place(state.board, i, me, turned);
  state.passed = 0;
  if (movesFor(state.board, 3 - me).length) state.turn = 3 - me;
  else if (movesFor(state.board, me).length) state.passed = 3 - me;
  else {
    state.status = 'over';
    const diff = count(state.board, 1) - count(state.board, 2);
    state.winner = diff > 0 ? 1 : diff < 0 ? 2 : 0;
  }
  return turned;
}

export function undo(state) {
  const last = state.history.pop();
  if (!last) return false;
  Object.assign(state, { board: last.board, turn: last.turn, passed: 0, status: 'playing', winner: 0 });
  return true;
}

// ---------- the computer ----------

// Corners are worth holding; the squares next to them give corners away.
const HALF = [
  100, -20, 10, 5,
  -20, -40, -2, -2,
  10, -2, 4, 2,
  5, -2, 2, 1,
];
const WEIGHTS = Array.from({ length: 64 }, (_, i) => {
  const r = Math.floor(i / 8);
  const c = i % 8;
  return HALF[Math.min(r, 7 - r) * 4 + Math.min(c, 7 - c)];
});

function evaluate(board, me) {
  let score = 0;
  for (let i = 0; i < 64; i++) if (board[i]) score += board[i] === me ? WEIGHTS[i] : -WEIGHTS[i];
  return score + 8 * (movesFor(board, me).length - movesFor(board, 3 - me).length);
}

function search(board, me, depth, alpha, beta) {
  const moves = movesFor(board, me);
  if (!moves.length) {
    if (!movesFor(board, 3 - me).length) return 1000 * (count(board, me) - count(board, 3 - me));
    return -search(board, 3 - me, depth, -beta, -alpha);
  }
  if (depth <= 0) return evaluate(board, me);
  moves.sort((a, b) => WEIGHTS[b] - WEIGHTS[a]);
  for (const i of moves) {
    const value = -search(place(board, i, me, flips(board, i, me)), 3 - me, depth - 1, -beta, -alpha);
    if (value > alpha) alpha = value;
    if (alpha >= beta) break;
  }
  return alpha;
}

export function bestMove(state, level = 'medium', rng = Math.random) {
  const { board, turn } = state;
  const moves = movesFor(board, turn);
  if (!moves.length) return -1;
  let { depth } = LEVELS[level] ?? LEVELS.medium;
  if (!depth) return moves[Math.floor(rng() * moves.length)];
  // Near the end, Hard works it out to the last disc.
  const empty = count(board, 0);
  if (level === 'hard' && empty <= 8) depth = empty;
  let best = [];
  let top = -Infinity;
  for (const i of moves) {
    const value = -search(place(board, i, turn, flips(board, i, turn)), 3 - turn, depth - 1, -Infinity, -(top - 1));
    if (value > top) {
      top = value;
      best = [i];
    } else if (value === top) best.push(i);
  }
  return best[Math.floor(rng() * best.length)];
}
