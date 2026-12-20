import { test } from 'node:test';
import assert from 'node:assert';
import { createDeck, deal, legalPlays, trickWinner, scoreHand, gameWinner, estimateBid, botChooseCard } from '../lib/game.js';

const C = (suit, rank) => ({ suit, rank, id: suit + rank });

test('deck 52 unique, deal 13 each covering deck', () => {
  assert.equal(new Set(createDeck().map(c => c.id)).size, 52);
  const hands = deal(() => 0.42);
  assert.deepEqual(hands.map(h => h.length), [13, 13, 13, 13]);
  assert.equal(new Set(hands.flat().map(c => c.id)).size, 52);
});
test('must follow suit', () => {
  const hand = [C('H', 5), C('S', 14)];
  assert.deepEqual(legalPlays(hand, [{ seat: 0, card: C('H', 9) }], false).map(c => c.id), ['H5']);
  assert.equal(legalPlays([C('S', 14), C('C', 3)], [{ seat: 0, card: C('H', 9) }], false).length, 2);
});
test('spades cannot lead until broken, unless only spades', () => {
  assert.deepEqual(legalPlays([C('S', 14), C('H', 5)], [], false).map(c => c.id), ['H5']);
  assert.equal(legalPlays([C('S', 14), C('S', 5)], [], false).length, 2);
  assert.equal(legalPlays([C('S', 14), C('H', 5)], [], true).length, 2);
});
test('trick winner: trump beats led ace, highest trump wins', () => {
  assert.equal(trickWinner([{seat:0,card:C('H',14)},{seat:1,card:C('S',2)},{seat:2,card:C('H',13)},{seat:3,card:C('C',14)}]), 1);
  assert.equal(trickWinner([{seat:0,card:C('S',9)},{seat:1,card:C('S',14)},{seat:2,card:C('S',13)},{seat:3,card:C('H',14)}]), 1);
  assert.equal(trickWinner([{seat:2,card:C('D',7)},{seat:3,card:C('D',12)},{seat:0,card:C('C',14)},{seat:1,card:C('D',3)}]), 3);
});
test('scoring: make with bags, set', () => {
  // team0 bid 4+3=7 took 9 -> 70+2 bags; team1 bid 5 took 4 -> -50
  const r = scoreHand([4, 3, 3, 2], [5, 2, 4, 2]);
  assert.deepEqual(r.points, [72, -50]);
  assert.deepEqual(r.bags, [2, 0]);
});
test('scoring: Nil made and Nil busted (tricks count to team)', () => {
  const made = scoreHand([0, 4, 5, 3], [0, 4, 6, 3]); // +100, team bid5 took6 ->51
  assert.equal(made.points[0], 151);
  const bust = scoreHand([0, 4, 5, 3], [2, 4, 4, 3]); // -100, team bid5 took6 ->51
  assert.equal(bust.points[0], -49);
});
test('scoring: 10 bags = -100 penalty, bags carry modulo', () => {
  const r = scoreHand([2, 6, 2, 3], [4, 3, 4, 2], [8, 0]); // team0 bid4 took8: 40+4, bags 12->2, -100
  assert.equal(r.points[0], -56);
  assert.equal(r.bags[0], 2);
});
test('game winner at 500, tie continues', () => {
  assert.equal(gameWinner([500, 430]), 0);
  assert.equal(gameWinner([510, 520]), 1);
  assert.equal(gameWinner([500, 500]), null);
  assert.equal(gameWinner([499, 100]), null);
});
test('bot bid sane, nil only weak, bot play always legal (full simulated hand)', () => {
  assert.equal(estimateBid([C('S',14),C('S',13),C('H',14),C('D',14),C('C',13),C('H',5),C('D',6),C('C',7),C('H',8),C('D',9),C('C',10),C('H',11),C('D',12)]) >= 4, true);
  // simulate 200 bot hands: every play legal, 13 tricks awarded
  for (let g = 0; g < 200; g++) {
    const hands = deal();
    const state = { hands: hands.map(h => [...h]), trick: [], spadesBroken: false,
      bids: hands.map(estimateBid), tricksWon: [0, 0, 0, 0] };
    let leader = 0;
    for (let t = 0; t < 13; t++) {
      state.trick = [];
      for (let i = 0; i < 4; i++) {
        const seat = (leader + i) % 4;
        const card = botChooseCard(state, seat);
        assert.ok(legalPlays(state.hands[seat], state.trick, state.spadesBroken).some(c => c.id === card.id), 'illegal bot play');
        state.hands[seat] = state.hands[seat].filter(c => c.id !== card.id);
        if (card.suit === 'S') state.spadesBroken = true;
        state.trick.push({ seat, card });
      }
      leader = trickWinner(state.trick);
      state.tricksWon[leader]++;
    }
    assert.equal(state.tricksWon.reduce((a, b) => a + b), 13);
  }
});

test('review fixes: bot never cuts partner winning card', () => {
  // Partner (seat2) winning with H14; bot seat0 void in hearts holding S14 — must discard, not trump partner
  const state = { hands: [[C('S',14),C('C',3)],[],[],[]], trick: [{seat:1,card:C('H',9)},{seat:2,card:C('H',14)}],
    spadesBroken: true, bids: [3,3,3,3], tricksWon: [0,0,0,0] };
  assert.equal(botChooseCard(state, 0).id, 'C3');
});
test('review fixes: nil bot never trumps in when a discard loses', () => {
  const state = { hands: [[C('S',5),C('C',12)],[],[],[]], trick: [{seat:1,card:C('H',9)}],
    spadesBroken: true, bids: [0,3,3,3], tricksWon: [0,0,0,0] };
  assert.equal(botChooseCard(state, 0).id, 'C12');
});
test('review fixes: bot covers partner nil that is winning', () => {
  // Partner seat2 bid Nil, currently winning with H12; bot seat0 holds H14 — must overtake
  const state = { hands: [[C('H',14),C('H',3)],[],[],[]], trick: [{seat:1,card:C('H',9)},{seat:2,card:C('H',12)}],
    spadesBroken: false, bids: [3,3,0,3], tricksWon: [0,0,0,0] };
  assert.equal(botChooseCard(state, 0).id, 'H14');
});
test('review fixes: sandbagging — made bid, bot sheds high losing card instead of winning bag', () => {
  // Team bid 4, already took 4. Opponent winning H12; bot can win H14 but should duck H11... use H10 losing high
  const state = { hands: [[C('H',14),C('H',10)],[],[],[]], trick: [{seat:1,card:C('H',12)}],
    spadesBroken: false, bids: [2,3,2,3], tricksWon: [2,0,2,0] };
  assert.equal(botChooseCard(state, 0).id, 'H10');
});
test('review fixes: no reckless nil — never with A/K or 4+ spades or high spade', () => {
  const weak = [C('S',2),C('S',3),C('H',4),C('H',5),C('D',6),C('D',7),C('C',8),C('C',9),C('H',10),C('D',11),C('C',12),C('H',3),C('D',4)];
  assert.equal(estimateBid(weak), 0);
  assert.notEqual(estimateBid([C('S',14),...weak.slice(1)]), 0);
  assert.notEqual(estimateBid([C('S',2),C('S',3),C('S',4),C('S',5),...weak.slice(4)]), 0);
  assert.notEqual(estimateBid(weak, false), 0); // nil off in room options
});
test('options: bag penalty off, custom target', () => {
  const r = scoreHand([2,6,2,3],[4,3,4,2],[8,0],{bagPenalty:false});
  assert.equal(r.points[0], 44); assert.equal(r.bags[0], 12);
  assert.equal(gameWinner([260,100],250), 0);
});
