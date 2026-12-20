import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import { createDoubleDeck, dealHands, legalPlays, trickWinner, scoreHand, estimateBid, botChooseCard, cardsPerPlayer } from '../lib/game.js';

const C = (suit, rank, copy) => ({ suit, rank, id: suit + rank + (copy ? '-' + copy : '') });

test('6-player deck: double deck minus both 2♦ = 102, twins, 17 each', () => {
  const deck = createDoubleDeck();
  assert.equal(deck.length, 102);
  assert.equal(new Set(deck.map(c => c.id)).size, 102);
  assert.equal(deck.filter(c => c.suit === 'D' && c.rank === 2).length, 0);
  assert.equal(deck.filter(c => c.suit === 'S' && c.rank === 14).length, 2);
  const hands = dealHands(6, () => 0.42);
  assert.deepEqual(hands.map(h => h.length), [17, 17, 17, 17, 17, 17]);
  assert.equal(new Set(hands.flat().map(c => c.id)).size, 102);
  assert.equal(cardsPerPlayer(6), 17);
  assert.equal(cardsPerPlayer(4), 13);
  assert.deepEqual(dealHands(4).map(h => h.length), [13, 13, 13, 13]);
});

test('6-player trick: identical twin played later wins', () => {
  assert.equal(trickWinner([
    { seat: 0, card: C('H', 14, 'a') }, { seat: 1, card: C('H', 13, 'a') },
    { seat: 2, card: C('H', 14, 'b') }, { seat: 3, card: C('C', 14, 'a') },
    { seat: 4, card: C('H', 12, 'a') }, { seat: 5, card: C('D', 14, 'a') },
  ]), 2);
  // Twin spades: later A♠ beats earlier A♠.
  assert.equal(trickWinner([
    { seat: 0, card: C('S', 14, 'a') }, { seat: 3, card: C('S', 14, 'b') },
  ]), 3);
});

test('6-player scoring: 2 teams of 3, Nil, bags', () => {
  // Blue (0,2,4) bid 3+0+4=7 took 3+0+5=8 -> 70+1 bag, Nil made +100 = 171
  // Orange (1,3,5) bid 2+3+3=8 took 3+3+3=9 -> 80+1 = 81
  const r = scoreHand([3, 2, 0, 3, 4, 3], [3, 3, 0, 3, 5, 3]);
  assert.deepEqual(r.points, [171, 81]);
  assert.deepEqual(r.bags, [1, 1]);
  // Set: Blue bid 9 took 7 -> -90; Orange bid 8 took 10 -> 80+2
  const s = scoreHand([3, 3, 3, 3, 3, 2], [2, 4, 3, 3, 2, 3]);
  assert.deepEqual(s.points, [-90, 82]);
});

test('6-player bots: full simulated hands, every play legal, 17 tricks', () => {
  for (let g = 0; g < 100; g++) {
    const hands = dealHands(6);
    const state = { hands: hands.map(h => [...h]), trick: [], spadesBroken: false,
      bids: hands.map(h => estimateBid(h)), tricksWon: [0, 0, 0, 0, 0, 0] };
    for (const b of state.bids) assert.ok(b >= 0 && b <= 17, 'bid in range');
    let leader = 0;
    for (let t = 0; t < 17; t++) {
      state.trick = [];
      for (let i = 0; i < 6; i++) {
        const seat = (leader + i) % 6;
        const card = botChooseCard(state, seat);
        assert.ok(legalPlays(state.hands[seat], state.trick, state.spadesBroken).some(c => c.id === card.id), 'illegal bot play');
        state.hands[seat] = state.hands[seat].filter(c => c.id !== card.id);
        if (card.suit === 'S') state.spadesBroken = true;
        state.trick.push({ seat, card });
      }
      leader = trickWinner(state.trick);
      state.tricksWon[leader]++;
    }
    assert.equal(state.tricksWon.reduce((a, b) => a + b), 17);
  }
});

test('6-player bot never overplays a teammate winning card; covers teammate Nil', () => {
  // Teammate seat 2 winning H14; bot seat 0 void in hearts with A♠ — discard, don't trump.
  const state = { hands: [[C('S', 14, 'a'), C('C', 3, 'a')], [], [], [], [], []],
    trick: [{ seat: 1, card: C('H', 9, 'a') }, { seat: 2, card: C('H', 14, 'a') }],
    spadesBroken: true, bids: [3, 3, 3, 3, 3, 3], tricksWon: [0, 0, 0, 0, 0, 0] };
  assert.equal(botChooseCard(state, 0).id, 'C3-a');
  // Teammate seat 4 bid Nil and is winning with H12; bot seat 0 overtakes with twin... H14.
  const cover = { hands: [[C('H', 14, 'a'), C('H', 3, 'a')], [], [], [], [], []],
    trick: [{ seat: 3, card: C('H', 9, 'a') }, { seat: 4, card: C('H', 12, 'a') }],
    spadesBroken: false, bids: [3, 3, 3, 3, 0, 3], tricksWon: [0, 0, 0, 0, 0, 0] };
  assert.equal(botChooseCard(cover, 0).id, 'H14-a');
});

test('6-player UI/server wiring: host player picker, rules text, bid range', () => {
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const server = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');
  assert.match(html, /id="opt-players"><option value="4" selected>4<\/option><option value="6">6<\/option>/);
  assert.match(html, /playerCount:\+\$\('opt-players'\)\.value/);
  assert.match(html, /2 teams of 3, teammates every other seat/);
  assert.match(html, /double deck minus both 2♦ = 102 cards, 17 each; identical twin played later wins/);
  assert.match(html, /length:\(s\.cardsPerPlayer\|\|13\)\+1/);
  assert.match(server, /Number\(options\?\.playerCount\) === 6 \? 6 : 4/);
  assert.match(server, /dealHands\(room\.playerCount\)/);
});
