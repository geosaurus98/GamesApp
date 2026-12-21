// Pure Golf solitaire rules: clear seven columns by playing their bottom
// cards onto the pile, one rank higher or lower. Like golf, low scores win.
// Cards are { id, suit (0-3: ♠♥♦♣), rank (1-13) }.

// `wrap` lets Kings and Aces connect ("turning the corner").
export function deal(rng = Math.random, wrap = true) {
  const deck = [];
  for (let suit = 0; suit < 4; suit++) {
    for (let rank = 1; rank <= 13; rank++) deck.push({ id: suit * 13 + rank - 1, suit, rank });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const columns = Array.from({ length: 7 }, () => deck.splice(0, 5));
  const pile = [deck.pop()];
  return { columns, stock: deck, pile, wrap, moves: 0, streak: 0, bestStreak: 0, elapsedMs: 0, status: 'playing' };
}

// One rank up or down. With `wrap`, Kings and Aces count as neighbours too.
export function fits(card, onto, wrap = false) {
  const diff = Math.abs(card.rank - onto.rank);
  return diff === 1 || (wrap && diff === 12);
}

export function canPlay(state, col) {
  const column = state.columns[col];
  const card = column?.[column.length - 1];
  return !!card && fits(card, state.pile[state.pile.length - 1], !!state.wrap);
}

export function play(state, col) {
  if (state.status !== 'playing' || !canPlay(state, col)) return false;
  state.pile.push(state.columns[col].pop());
  state.moves++;
  state.streak++;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  update(state);
  return true;
}

export function draw(state) {
  if (state.status !== 'playing' || !state.stock.length) return false;
  state.pile.push(state.stock.pop());
  state.moves++;
  state.streak = 0;
  update(state);
  return true;
}

// Changes the King-Ace rule mid-round, which can leave no moves.
export function setWrap(state, wrap) {
  state.wrap = wrap;
  if (state.status === 'playing') update(state);
}

// Older records didn't count finished rounds, which the average needs. Take
// every round played as finished, apart from one still on the table.
export function upgradeRecord(record, current) {
  if (!record || record.finished !== undefined) return record;
  const open = current?.status === 'playing' && (current.counted || current.moves > 0) && !current.scored;
  return { ...record, finished: Math.max(0, record.played - (open ? 1 : 0)) };
}

export const average = (record) => (record.finished ? record.total / record.finished : null);

export const cardsLeft = (state) => state.columns.reduce((n, c) => n + c.length, 0);

// Golf scoring: cards left on the table; a clear table scores minus the
// stock cards you didn't need.
export const score = (state) => (cardsLeft(state) ? cardsLeft(state) : -state.stock.length);

export function playable(state) {
  return state.columns.map((_, i) => i).filter((i) => canPlay(state, i));
}

function update(state) {
  if (!cardsLeft(state)) state.status = 'won';
  else if (!state.stock.length && !playable(state).length) state.status = 'over';
}
