// Pure Hearts rules. Player 0 is you; 1, 2 and 3 sit left, across and right.
// Cards are { id, suit (0-3: ♠♥♦♣), rank (1-13, 1 is the ace and is high) }.

export const PASS = ['left', 'right', 'across', 'none'];
export const GAME_OVER_AT = 100;
const SPADES = 0;
const HEARTS = 1;
const CLUBS = 3;
export const QUEEN = 11; // the queen of spades' id
export const TWO_OF_CLUBS = CLUBS * 13 + 1;

export const value = (card) => (card.rank === 1 ? 14 : card.rank);
export const points = (card) => (card.suit === HEARTS ? 1 : card.id === QUEEN ? 13 : 0);
export const sortHand = (hand) => [...hand].sort((a, b) => a.suit - b.suit || value(a) - value(b));

export function newGame(rng = Math.random) {
  const state = { scores: [0, 0, 0, 0], handNo: 0 };
  deal(state, rng);
  return state;
}

export function deal(state, rng = Math.random) {
  const deck = [];
  for (let suit = 0; suit < 4; suit++) {
    for (let rank = 1; rank <= 13; rank++) deck.push({ id: suit * 13 + rank - 1, suit, rank });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  Object.assign(state, {
    hands: [0, 1, 2, 3].map((p) => sortHand(deck.slice(p * 13, p * 13 + 13))),
    taken: [0, 0, 0, 0], // points this hand
    trick: [], // { player, card } in the order played
    played: 0, // tricks finished
    broken: false, // have hearts been played?
    received: [], // cards passed to you
    moon: null, // who shot the moon
  });
  if (PASS[state.handNo % 4] === 'none') lead(state);
  else state.phase = 'passing';
}

// The two of clubs starts.
function lead(state) {
  state.phase = 'playing';
  state.turn = state.hands.findIndex((h) => h.some((c) => c.id === TWO_OF_CLUBS));
}

// ---------- passing ----------

// Get rid of the dangerous cards: top spades, high hearts, then high cards.
export function choosePass(hand) {
  const spades = hand.filter((c) => c.suit === SPADES);
  // With plenty of low spades the queen can be held safely.
  const guarded = spades.filter((c) => value(c) < 12).length >= 4;
  const danger = (c) => {
    if (c.suit === SPADES && value(c) >= 12) return guarded ? 0 : 100 + value(c);
    if (c.suit === SPADES) return 0;
    const short = hand.filter((o) => o.suit === c.suit).length <= 3 ? 4 : 0;
    return value(c) + short + (c.suit === HEARTS && value(c) > 10 ? 6 : 0);
  };
  return [...hand].sort((a, b) => danger(b) - danger(a)).slice(0, 3).map((c) => c.id);
}

export function passCards(state, mine) {
  if (state.phase !== 'passing' || new Set(mine).size !== 3 || !mine.every((id) => state.hands[0].some((c) => c.id === id))) return false;
  const step = { left: 1, right: 3, across: 2 }[PASS[state.handNo % 4]];
  const given = state.hands.map((hand, p) => {
    const ids = p === 0 ? mine : choosePass(hand);
    return hand.filter((c) => ids.includes(c.id));
  });
  state.hands = state.hands.map((hand, p) => {
    const from = (p + 4 - step) % 4;
    return sortHand([...hand.filter((c) => !given[p].includes(c)), ...given[from]]);
  });
  state.received = given[(4 - step) % 4].map((c) => c.id);
  lead(state);
  return true;
}

// ---------- playing ----------

export function legal(state, p) {
  if (state.phase !== 'playing' || state.turn !== p) return [];
  const hand = state.hands[p];
  const first = state.played === 0;
  if (!state.trick.length) {
    if (first) return hand.filter((c) => c.id === TWO_OF_CLUBS);
    const others = hand.filter((c) => c.suit !== HEARTS);
    return state.broken || !others.length ? hand : others;
  }
  const following = hand.filter((c) => c.suit === state.trick[0].card.suit);
  if (following.length) return following;
  // No points on the first trick, unless that's all you have.
  const safe = hand.filter((c) => !points(c));
  return first && safe.length ? safe : hand;
}

export function playCard(state, p, id) {
  const card = legal(state, p).find((c) => c.id === id);
  if (!card) return false;
  state.hands[p] = state.hands[p].filter((c) => c.id !== id);
  state.trick.push({ player: p, card });
  if (card.suit === HEARTS) state.broken = true;
  // A full trick waits to be seen; collect() takes it.
  state.turn = state.trick.length === 4 ? -1 : (p + 1) % 4;
  return true;
}

export function winnerOf(trick) {
  const suit = trick[0].card.suit;
  return trick.filter((t) => t.card.suit === suit).reduce((a, b) => (value(b.card) > value(a.card) ? b : a)).player;
}

export function collect(state) {
  if (state.phase !== 'playing' || state.trick.length !== 4) return false;
  const winner = winnerOf(state.trick);
  state.taken[winner] += state.trick.reduce((n, t) => n + points(t.card), 0);
  state.trick = [];
  state.played++;
  state.turn = winner;
  if (state.played === 13) endHand(state);
  return true;
}

function endHand(state) {
  const moon = state.taken.indexOf(26);
  state.moon = moon < 0 ? null : moon;
  if (moon >= 0) state.taken = state.taken.map((_, p) => (p === moon ? 0 : 26));
  state.scores = state.scores.map((s, p) => s + state.taken[p]);
  state.phase = state.scores.some((s) => s >= GAME_OVER_AT) ? 'gameOver' : 'handOver';
}

export function nextHand(state, rng = Math.random) {
  if (state.phase !== 'handOver') return false;
  state.handNo++;
  deal(state, rng);
  return true;
}

// Lowest score wins; a shared lowest counts.
export const youWon = (state) => state.scores[0] === Math.min(...state.scores);

// ---------- the computer ----------

export function chooseCard(state, p) {
  const options = legal(state, p);
  if (options.length === 1) return options[0].id;
  const byValue = [...options].sort((a, b) => value(a) - value(b));
  const low = byValue[0];
  const high = byValue.at(-1);
  const queenOut = !state.hands[p].some((c) => c.id === QUEEN);

  if (!state.trick.length) {
    // Lead low, and fish for the queen with low spades when someone else has it.
    const fish = byValue.filter((c) => c.suit === SPADES && value(c) < 12);
    if (queenOut && fish.length) return fish[0].id;
    const calm = byValue.filter((c) => !(c.suit === SPADES && value(c) >= 12));
    return (calm[0] ?? low).id;
  }

  const suit = state.trick[0].card.suit;
  if (options[0].suit !== suit) {
    // Can't follow: throw away trouble.
    const queen = options.find((c) => c.id === QUEEN);
    if (queen) return queen.id;
    const bigSpade = byValue.filter((c) => c.suit === SPADES && value(c) > 12).at(-1);
    if (bigSpade && !queenOut) return bigSpade.id;
    const heart = byValue.filter((c) => c.suit === HEARTS).at(-1);
    return (heart ?? high).id;
  }

  const winning = Math.max(...state.trick.filter((t) => t.card.suit === suit).map((t) => value(t.card)));
  const under = byValue.filter((c) => value(c) < winning);
  const queen = under.find((c) => c.id === QUEEN);
  if (queen) return queen.id;
  const last = state.trick.length === 3;
  const costly = state.trick.some((t) => points(t.card));
  // Last to play on a harmless trick: get rid of a high card.
  if (last && !costly) return (byValue.filter((c) => c.id !== QUEEN).at(-1) ?? high).id;
  if (under.length) return under.at(-1).id;
  // Forced over: if last, use the biggest, otherwise hope someone tops it.
  const notQueen = byValue.filter((c) => c.id !== QUEEN);
  return ((last ? notQueen.at(-1) : notQueen[0]) ?? low).id;
}
