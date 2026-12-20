// Pure Spades rules — no I/O. Cards: {suit:'S'|'H'|'D'|'C', rank:2..14, id:'S14'}
// 4-player: single deck, 13 each, partners across (seats 0&2 vs 1&3).
// 6-player: 2 teams of 3 (teammates every other seat: 0,2,4 vs 1,3,5),
// double deck with both 2♦ removed = 102 cards, 17 each. Every card has a
// twin (ids get a -a/-b copy suffix); if identical cards fall on one trick,
// the one played later wins.
export const SUITS = ['S', 'H', 'D', 'C'];
export const TARGET = 500;
export const cardsPerPlayer = playerCount => playerCount === 6 ? 17 : 13;

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) for (let rank = 2; rank <= 14; rank++)
    deck.push({ suit, rank, id: suit + rank });
  return deck;
}
export function createDoubleDeck() {
  const deck = [];
  for (const copy of ['a', 'b']) for (const c of createDeck())
    if (!(c.suit === 'D' && c.rank === 2)) deck.push({ ...c, id: `${c.id}-${copy}`, copy });
  return deck; // 102 cards
}
export function shuffle(deck, rng = Math.random) {
  const d = [...deck];
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}
export function dealHands(playerCount = 4, rng = Math.random) {
  const per = cardsPerPlayer(playerCount);
  const d = shuffle(playerCount === 6 ? createDoubleDeck() : createDeck(), rng);
  return Array.from({ length: playerCount }, (_, s) => sortHand(d.slice(s * per, s * per + per)));
}
export function deal(rng = Math.random) { return dealHands(4, rng); }
const suitOrder = { S: 0, H: 1, D: 2, C: 3 };
export function sortHand(hand) {
  return [...hand].sort((a, b) => suitOrder[a.suit] - suitOrder[b.suit] || b.rank - a.rank);
}
// trick: [{seat, card}] in play order
export function legalPlays(hand, trick, spadesBroken) {
  if (!trick.length) {
    if (spadesBroken) return [...hand];
    const nonSpades = hand.filter(c => c.suit !== 'S');
    return nonSpades.length ? nonSpades : [...hand]; // only spades left: may lead them
  }
  const led = trick[0].card.suit;
  const follow = hand.filter(c => c.suit === led);
  return follow.length ? follow : [...hand];
}
export function trickWinner(trick) {
  const led = trick[0].card.suit;
  let best = trick[0];
  for (const p of trick.slice(1)) {
    const c = p.card, b = best.card;
    if (c.suit === 'S' && b.suit !== 'S') best = p;
    // >= : in 6-player double deck, an identical twin played later wins.
    else if (c.suit === b.suit && c.rank >= b.rank) best = p;
    else if (b.suit !== 'S' && c.suit === led && b.suit !== led) best = p;
  }
  return best.seat;
}
export const teamOf = seat => seat % 2;

// bids[N] (0 = Nil), tricks[N], prevBags[2] -> points/bags per team.
// Works for 4 (2 per team) and 6 (3 per team); teams are seat parity.
// Nil: +/-100 each. Nil bidder's tricks count toward the team total (bags if over).
// Make contract: bid*10 + overtricks(bags). Set: -bid*10, no bags.
// Every 10 cumulative bags: -100.
export function scoreHand(bids, tricks, prevBags = [0, 0], opts = {}) {
  const points = [0, 0], bags = [...prevBags], detail = [{}, {}];
  for (let t = 0; t < 2; t++) {
    const seats = bids.map((_, s) => s).filter(s => teamOf(s) === t);
    const teamBid = seats.reduce((s, seat) => s + (bids[seat] > 0 ? bids[seat] : 0), 0);
    const teamTricks = seats.reduce((s, seat) => s + tricks[seat], 0);
    let pts = 0, newBags = 0;
    for (const seat of seats) if (bids[seat] === 0) pts += tricks[seat] === 0 ? 100 : -100;
    if (teamBid === 0) { newBags = teamTricks; pts += teamTricks; }
    else if (teamTricks >= teamBid) { newBags = teamTricks - teamBid; pts += teamBid * 10 + newBags; }
    else pts -= teamBid * 10;
    bags[t] += newBags;
    let bagPenalty = 0;
    if (opts.bagPenalty !== false) while (bags[t] >= 10) { bags[t] -= 10; bagPenalty += 100; }
    pts -= bagPenalty;
    points[t] = pts;
    detail[t] = { teamBid, teamTricks, newBags, bagPenalty };
  }
  return { points, bags, detail };
}
export function gameWinner(scores, target = TARGET) {
  const [a, b] = scores;
  if (a < target && b < target) return null;
  if (a === b) return null; // tied at/over target: play another hand
  return a > b ? 0 : 1;
}

// ---- Bots ----
export function estimateBid(hand, allowNil = true) {
  let est = 0;
  const bySuit = {};
  for (const c of hand) (bySuit[c.suit] ||= []).push(c.rank);
  for (const [suit, ranks] of Object.entries(bySuit)) {
    ranks.sort((x, y) => y - x);
    if (ranks.includes(14)) est += 1;
    if (ranks.includes(13)) est += ranks.length >= 2 ? 0.85 : 0.4;
    if (ranks.includes(12)) est += ranks.length >= 3 ? 0.6 : 0.25;
    if (suit === 'S') {
      est += Math.max(0, ranks.length - 3) * 0.55;          // long spades trump in
      est += ranks.filter(r => r >= 11).length * 0.25;
    } else if (ranks.length <= 1 && (bySuit.S?.length || 0) >= 2) est += 0.5; // ruffing
  }
  const spades = bySuit.S || [];
  const highCards = hand.filter(c => c.rank >= 13).length;
  const big = hand.length > 13; // 6-player double-deck hand (17 cards)
  // Double deck inflates raw estimate (twin A/K, longer suits) while each
  // player still averages 17/6 tricks — scale down so team bids stay sane.
  if (big) est *= 0.65;
  // Nil only with a genuinely weak hand: no A/K, no spade above 9, few spades.
  if (allowNil && highCards === 0 && spades.every(r => r <= 9) && spades.length <= (big ? 4 : 3) && est < 1.2) return 0;
  return Math.max(1, Math.min(big ? 13 : 10, Math.round(est)));
}
const low = cards => [...cards].sort((a, b) => a.rank - b.rank)[0];
const high = cards => [...cards].sort((a, b) => b.rank - a.rank)[0];
// state: {hands, trick, spadesBroken, bids, tricksWon}
export function botChooseCard(state, seat) {
  const hand = state.hands[seat];
  const legal = legalPlays(hand, state.trick, state.spadesBroken);
  const teammates = state.bids.map((_, s) => s).filter(s => s !== seat && teamOf(s) === teamOf(seat));
  const myNil = state.bids[seat] === 0;
  const partnerNil = teammates.some(s => state.bids[s] === 0);
  const teamSeats = [seat, ...teammates];
  const teamBid = teamSeats.reduce((n, s) => n + (state.bids[s] > 0 ? state.bids[s] : 0), 0);
  const teamTricks = teamSeats.reduce((n, s) => n + state.tricksWon[s], 0);
  const madeBid = teamBid > 0 && teamTricks >= teamBid;
  const losing = legal.filter(c => trickWinner([...state.trick, { seat, card: c }]) !== seat);
  const winning = legal.filter(c => trickWinner([...state.trick, { seat, card: c }]) === seat)
    .sort((a, b) => (a.suit === 'S') - (b.suit === 'S') || a.rank - b.rank);
  if (!state.trick.length) {
    if (myNil) { const ns = legal.filter(c => c.suit !== 'S'); return low(ns.length ? ns : legal); }
    if (partnerNil) { // cover partner's nil: lead high so we take tricks, not them
      const aces = legal.filter(c => c.rank === 14 && c.suit !== 'S');
      if (aces.length) return aces[0];
      const ns = legal.filter(c => c.suit !== 'S');
      return high(ns.length ? ns : legal);
    }
    if (madeBid) { const ns = legal.filter(c => c.suit !== 'S'); return low(ns.length ? ns : legal); } // sandbag
    const aces = legal.filter(c => c.rank === 14 && c.suit !== 'S');
    if (aces.length) return aces[0];
    const ns = legal.filter(c => c.suit !== 'S');
    return ns.length ? high(ns) : low(legal);
  }
  const winnerSeat = trickWinner(state.trick);
  if (myNil) return losing.length ? high(losing) : high(legal); // duck; never trump in if a discard loses
  if (teammates.includes(winnerSeat) && state.bids[winnerSeat] === 0) {
    // Teammate's nil is winning the trick — cover it by overtaking if we can.
    if (winning.length) return winning[0];
    return low(legal);
  }
  if (teammates.includes(winnerSeat)) { // never cut / overplay teammate's winning card
    const ns = legal.filter(c => c.suit !== 'S');
    return low(ns.length ? ns : legal);
  }
  if (madeBid && !partnerNil) {
    // Contract already made: sandbag — shed highest card that still loses.
    if (losing.length) return high(losing);
    return high(legal); // forced to take it; shed a high card
  }
  if (winning.length) return winning[0];
  const ns = legal.filter(c => c.suit !== 'S');
  return low(ns.length ? ns : legal);
}
