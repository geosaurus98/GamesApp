// Pure checkers (English draughts) rules. The board is 64 squares: 0 empty,
// 1 black man, 2 white man, 3 black king, 4 white king. Black starts at the
// bottom, moves up and goes first. Captures must be taken.

export const SIZE = 8;
export const DRAW_AFTER = 80; // moves (both sides) with only kings and no capture
export const LEVELS = {
  easy: { label: 'Easy', depth: 1 },
  medium: { label: 'Medium', depth: 4 },
  hard: { label: 'Hard', depth: 7 },
};

export const owner = (v) => (v ? ((v - 1) % 2) + 1 : 0);
export const isKing = (v) => v > 2;

const DIAGONALS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const directions = (v) => (isKing(v) ? DIAGONALS : DIAGONALS.slice(owner(v) === 1 ? 0 : 2, owner(v) === 1 ? 2 : 4));
const crowns = (v, to) => !isKing(v) && Math.floor(to / SIZE) === (owner(v) === 1 ? 0 : SIZE - 1);

function at(i, dr, dc, n = 1) {
  const r = Math.floor(i / SIZE) + dr * n;
  const c = (i % SIZE) + dc * n;
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE ? r * SIZE + c : -1;
}

// Every run of jumps from `i`. The piece has left `from`, and pieces already
// jumped stay in the way but can't be jumped again.
function jumps(board, piece, from, i, path, captures, out) {
  let more = false;
  for (const [dr, dc] of directions(piece)) {
    const over = at(i, dr, dc);
    const to = at(i, dr, dc, 2);
    if (to < 0 || (board[to] && to !== from)) continue;
    if (!board[over] || owner(board[over]) === owner(piece) || captures.includes(over)) continue;
    more = true;
    const nextPath = [...path, to];
    const nextCaptures = [...captures, over];
    // A man that is crowned stops there.
    if (crowns(piece, to)) out.push({ from, path: nextPath, captures: nextCaptures });
    else jumps(board, piece, from, to, nextPath, nextCaptures, out);
  }
  if (!more && captures.length) out.push({ from, path, captures });
}

// A move is { from, path: [each square landed on], captures: [squares] }.
export function legalMoves(board, player) {
  const taking = [];
  const quiet = [];
  for (let i = 0; i < board.length; i++) {
    const piece = board[i];
    if (owner(piece) !== player) continue;
    jumps(board, piece, i, i, [], [], taking);
    if (taking.length) continue;
    for (const [dr, dc] of directions(piece)) {
      const to = at(i, dr, dc);
      if (to >= 0 && !board[to]) quiet.push({ from: i, path: [to], captures: [] });
    }
  }
  return taking.length ? taking : quiet;
}

function apply(board, move) {
  const next = [...board];
  const piece = next[move.from];
  const to = move.path.at(-1);
  next[move.from] = 0;
  for (const i of move.captures) next[i] = 0;
  next[to] = crowns(piece, to) ? piece + 2 : piece;
  return next;
}

export function newGame() {
  const board = Array.from({ length: 64 }, (_, i) => {
    const r = Math.floor(i / SIZE);
    if ((r + (i % SIZE)) % 2 === 0) return 0;
    return r < 3 ? 2 : r > 4 ? 1 : 0;
  });
  return {
    board,
    turn: 1,
    quiet: 0,
    history: [], // { board, turn, quiet } before each move
    last: null, // the squares of the last move
    status: 'playing', // playing | over
    winner: 0, // 0 is a draw
  };
}

export function play(state, move) {
  if (state.status !== 'playing') return false;
  const legal = legalMoves(state.board, state.turn).find((m) => m.from === move.from && m.path.join() === move.path.join());
  if (!legal) return false;
  state.history.push({ board: state.board, turn: state.turn, quiet: state.quiet });
  state.quiet = legal.captures.length || !isKing(state.board[legal.from]) ? 0 : state.quiet + 1;
  state.board = apply(state.board, legal);
  state.last = [legal.from, ...legal.path];
  state.turn = 3 - state.turn;
  if (!legalMoves(state.board, state.turn).length) {
    state.status = 'over';
    state.winner = 3 - state.turn;
  } else if (state.quiet >= DRAW_AFTER) {
    state.status = 'over';
    state.winner = 0;
  }
  return true;
}

export function undo(state) {
  const last = state.history.pop();
  if (!last) return false;
  Object.assign(state, last, { last: null, status: 'playing', winner: 0 });
  return true;
}

// ---------- the computer ----------

function evaluate(board, me) {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const v = board[i];
    if (!v) continue;
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    const centre = c > 1 && c < 6 && r > 1 && r < 6 ? 4 : 0;
    let worth = 160 + centre * 2;
    if (!isKing(v)) {
      const forward = owner(v) === 1 ? SIZE - 1 - r : r;
      // Pieces left at home stop the other side getting kings.
      worth = 100 + forward * 3 + (forward === 0 ? 8 : 0) + centre;
    }
    score += owner(v) === me ? worth : -worth;
  }
  return score;
}

function search(board, player, depth, alpha, beta) {
  const moves = legalMoves(board, player);
  if (!moves.length) return -10000 - depth; // lose as late as possible
  // Don't stop counting in the middle of an exchange.
  if (depth <= 0 && !moves[0].captures.length) return evaluate(board, player);
  for (const move of moves) {
    const value = -search(apply(board, move), 3 - player, depth - 1, -beta, -alpha);
    if (value > alpha) alpha = value;
    if (alpha >= beta) break;
  }
  return alpha;
}

export function bestMove(state, level = 'medium', rng = Math.random) {
  const moves = legalMoves(state.board, state.turn);
  if (moves.length < 2) return moves[0] ?? null;
  const { depth } = LEVELS[level] ?? LEVELS.medium;
  // Easy often just picks something.
  if (level === 'easy' && rng() < 0.5) return moves[Math.floor(rng() * moves.length)];
  let best = [];
  let top = -Infinity;
  for (const move of moves) {
    const value = -search(apply(state.board, move), 3 - state.turn, depth - 1, -Infinity, -(top - 1));
    if (value > top) {
      top = value;
      best = [move];
    } else if (value === top) best.push(move);
  }
  return best[Math.floor(rng() * best.length)];
}
