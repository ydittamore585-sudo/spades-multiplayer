// Multiplayer Spades server — zero dependencies (Node 18+).
// HTTP POST actions + SSE snapshots. Per-player redaction: a snapshot only
// ever contains the requesting player's own hand.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dealHands, cardsPerPlayer, legalPlays, trickWinner, scoreHand, gameWinner, estimateBid, botChooseCard, teamOf, TARGET } from './lib/game.js';

const PORT = process.env.PORT || 3000;
const here = path.dirname(fileURLToPath(import.meta.url));
const indexHtml = fs.readFileSync(path.join(here, 'public/index.html'), 'utf8');
const rooms = new Map(); // pin -> room
const BOT_NAMES = ['Bot Ace', 'Bot Queen', 'Bot King', 'Bot Jack', 'Bot Ten', 'Bot Nine'];
const BUILD = '20261225a';
const BAD = ['fuck','shit','bitch','asshole','bastard','dick','pussy','nigger','faggot','whore','slut','cunt'];
export const filterChat = t => BAD.reduce((s, w) => s.replace(new RegExp(w, 'gi'), '*'.repeat(w.length)), t).slice(0, 200);

function newRoom(playerCount = 4) {
  let pin;
  do pin = String(Math.floor(1000 + Math.random() * 9000)); while (rooms.has(pin));
  const room = {
    pin, phase: 'lobby', dealer: playerCount - 1, playerCount, turn: null, leader: null,
    players: Array(playerCount).fill(null), // {id(secret), name, bot, connected, blocked:Set<seat>}
    hands: Array.from({length:playerCount},()=>[]), bids: Array(playerCount).fill(null), tricksWon: Array(playerCount).fill(0),
    trick: [], lastTrick: null, spadesBroken: false, scores: [0, 0], bags: [0, 0],
    handNumber: 0, lastHand: null, winner: null, chat: [], reports: [], timer: null, hostSeat: 0, playedCards: [], options: { playerCount, target: 500, allowNil: true, bagPenalty: true, leadSpadesAnytime: false },
  };
  rooms.set(pin, room);
  return room;
}
function snapshot(room, seat) {
  return {
    pin: room.pin, phase: room.phase, you: seat, hostSeat: room.hostSeat, playerCount: room.playerCount, cardsPerPlayer: cardsPerPlayer(room.playerCount),
    players: room.players.map((p, s) => p ? { seat: s, name: p.name, bot: !!p.bot, connected: !!p.connected, handCount: room.hands[s].length } : null),
    hand: seat != null ? room.hands[seat] : [],
    bids: room.bids, tricksWon: room.tricksWon, trick: room.trick, lastTrick: room.lastTrick,
    turn: room.turn, dealer: room.dealer, spadesBroken: room.spadesBroken,
    scores: room.scores, bags: room.bags, handNumber: room.handNumber,
    lastHand: room.lastHand, winner: room.winner, target: room.options.target, options: room.options, playedCards: room.playedCards,
    chat: room.chat.filter(m => seat == null || !room.players[seat]?.blocked.has(m.seat)).slice(-50),
  };
}
const clients = new Map(); // pin -> Set<{res, seat}>
function broadcast(room) {
  for (const c of clients.get(room.pin) || []) {
    try { c.res.write(`data: ${JSON.stringify(snapshot(room, c.seat))}\n\n`); } catch {}
  }
}
function schedule(room, ms, fn) { clearTimeout(room.timer); room.timer = setTimeout(() => { fn(); broadcast(room); maybeBot(room); }, ms); }

function startHand(room) {
  room.hands = dealHands(room.playerCount);
  room.bids = Array(room.playerCount).fill(null);
  room.tricksWon = Array(room.playerCount).fill(0);
  room.trick = []; room.lastTrick = null; room.spadesBroken = room.options.leadSpadesAnytime; room.playedCards = [];
  room.handNumber++;
  room.phase = 'bidding';
  room.turn = (room.dealer + 1) % room.playerCount;
}
function startGame(room) {
  room.scores = [0, 0]; room.bags = [0, 0]; room.handNumber = 0; room.winner = null; room.lastHand = null;
  room.dealer = Math.floor(Math.random() * room.playerCount);
  startHand(room);
}
function fillBots(room) {
  for (let s = 0; s < room.playerCount; s++) if (!room.players[s])
    room.players[s] = { id: 'bot-' + crypto.randomUUID(), name: BOT_NAMES[s], bot: true, connected: true, blocked: new Set() };
}
function maybeAutoStart(room) {
  if (room.phase === 'lobby' && room.players.every(Boolean)) { startGame(room); }
}
function applyBid(room, seat, bid) {
  room.bids[seat] = bid;
  if (room.bids.every(b => b != null)) {
    room.phase = 'playing';
    room.leader = room.turn = (room.dealer + 1) % room.playerCount;
  } else room.turn = (seat + 1) % room.playerCount;
}
function applyPlay(room, seat, cardId) {
  const hand = room.hands[seat];
  const idx = hand.findIndex(c => c.id === cardId);
  if (idx < 0) return 'card not in hand';
  const card = hand[idx];
  if (!legalPlays(hand, room.trick, room.spadesBroken).some(c => c.id === cardId))
    return room.trick.length ? 'must follow suit' : 'spades not broken yet';
  hand.splice(idx, 1); room.playedCards.push(card);
  if (card.suit === 'S') room.spadesBroken = true;
  room.trick.push({ seat, card });
  if (room.trick.length < room.playerCount) { room.turn = (seat + 1) % room.playerCount; return null; }
  room.phase = 'trickEnd'; room.turn = null;
  const winSeat = trickWinner(room.trick);
  schedule(room, 1300, () => {
    room.tricksWon[winSeat]++;
    room.lastTrick = { plays: room.trick, winner: winSeat };
    room.trick = [];
    if (room.hands.every(h => !h.length)) return endHand(room);
    room.phase = 'playing';
    room.leader = room.turn = winSeat;
  });
  return null;
}
function endHand(room) {
  const { points, bags, detail } = scoreHand(room.bids, room.tricksWon, room.bags, room.options);
  room.scores = [room.scores[0] + points[0], room.scores[1] + points[1]];
  room.bags = bags;
  room.lastHand = { bids: [...room.bids], tricks: [...room.tricksWon], points, detail };
  room.winner = gameWinner(room.scores, room.options.target);
  if (room.winner != null) { room.phase = 'gameOver'; room.turn = null; return; }
  room.phase = 'handEnd'; room.turn = null;
  room.dealer = (room.dealer + 1) % room.playerCount;
  schedule(room, 5000, () => startHand(room));
}
function maybeBot(room) {
  if (!['bidding', 'playing'].includes(room.phase) || room.turn == null) return;
  const p = room.players[room.turn];
  if (!p?.bot) return;
  const seat = room.turn;
  schedule(room, 750, () => {
    if (room.turn !== seat) return;
    if (room.phase === 'bidding') applyBid(room, seat, estimateBid(room.hands[seat], room.options.allowNil));
    else if (room.phase === 'playing') {
      const card = botChooseCard(room, seat);
      applyPlay(room, seat, card.id);
    }
  });
}
function act(room, seat, a) {
  switch (a.type) {
    case 'fillBots':
      if (seat !== room.hostSeat || room.phase !== 'lobby') return 'host only, in lobby';
      fillBots(room); maybeAutoStart(room); return null;
    case 'start':
      if (seat !== room.hostSeat || room.phase !== 'lobby') return 'host only, in lobby';
      fillBots(room); startGame(room); return null;
    case 'bid': {
      if (room.phase !== 'bidding' || room.turn !== seat) return 'not your bid';
      const bid = Number(a.bid);
      if (!Number.isInteger(bid) || bid < 0 || bid > cardsPerPlayer(room.playerCount)) return 'bid 0 (Nil) to ' + cardsPerPlayer(room.playerCount);
      if (bid === 0 && !room.options.allowNil) return 'Nil is off in this room';
      applyBid(room, seat, bid); return null;
    }
    case 'play':
      if (room.phase !== 'playing' || room.turn !== seat) return 'not your turn';
      return applyPlay(room, seat, a.cardId);
    case 'chat': {
      const text = filterChat(String(a.text || '').trim());
      if (text) room.chat.push({ seat, name: room.players[seat].name, text, at: Date.now() });
      return null;
    }
    case 'report': // store who/when only — never the message text
      room.reports.push({ by: seat, about: Number(a.seat), at: Date.now() });
      return null;
    case 'block': room.players[seat].blocked.add(Number(a.seat)); return null;
    case 'unblock': room.players[seat].blocked.delete(Number(a.seat)); return null;
    case 'hint': {
      if (room.phase === 'bidding' && room.turn === seat) return { hintBid: estimateBid(room.hands[seat], room.options.allowNil) };
      if (room.phase === 'playing' && room.turn === seat) return { hint: botChooseCard(room, seat).id };
      return 'hint only on your turn';
    }
    case 'rematch':
      if (room.phase !== 'gameOver' || seat !== room.hostSeat) return 'host only, after game';
      startGame(room); return null;
    default: return 'unknown action';
  }
}
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type'}; const json=(res,code,obj)=>{res.writeHead(code,{'Content-Type':'application/json',...CORS});res.end(JSON.stringify(obj));};
const readBody = req => new Promise(r => { let d = ''; req.on('data', c => d += c); req.on('end', () => { try { r(JSON.parse(d || '{}')); } catch { r({}); } }); });

const server = http.createServer(async (req, res) => { if(req.method==='OPTIONS'){res.writeHead(204,CORS);return res.end();}
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(indexHtml);
  }
  const STATIC={'/favicon.svg':['public/favicon.svg','image/svg+xml'],'/manifest.webmanifest':['public/manifest.webmanifest','application/manifest+json'],'/icons/icon-32.png':['public/icons/icon-32.png','image/png'],'/icons/icon-180.png':['public/icons/icon-180.png','image/png'],'/icons/icon-192.png':['public/icons/icon-192.png','image/png'],'/icons/icon-512.png':['public/icons/icon-512.png','image/png']};
  if (STATIC[url.pathname]) { const [file,type]=STATIC[url.pathname]; try{res.writeHead(200,{'Content-Type':type,'Cache-Control':'public,max-age=86400'});return res.end(fs.readFileSync(path.join(here,file)));}catch{res.writeHead(404);return res.end();} }
  if (url.pathname === '/health') return json(res, 200, { ok: true, rooms: rooms.size, build: BUILD });
  if (url.pathname === '/api/create' && req.method === 'POST') {
    const { name, options } = await readBody(req);
    const playerCount = Number(options?.playerCount) === 6 ? 6 : 4;
    const room = newRoom(playerCount);
    if (options) room.options = {
      playerCount,
      target: [250, 500, 1000].includes(Number(options.target)) ? Number(options.target) : 500,
      allowNil: options.allowNil !== false,
      bagPenalty: options.bagPenalty !== false,
      leadSpadesAnytime: !!options.leadSpadesAnytime,
    };
    const id = crypto.randomUUID();
    room.players[0] = { id, name: String(name || 'Player').slice(0, 20), connected: false, blocked: new Set() };
    return json(res, 200, { pin: room.pin, playerId: id, seat: 0 });
  }
  if (url.pathname === '/api/join' && req.method === 'POST') {
    const { pin, name, playerId } = await readBody(req);
    const room = rooms.get(String(pin || ''));
    if (!room) return json(res, 404, { error: 'room not found — check the PIN' });
    if (playerId) { // reconnect to your seat
      const seat = room.players.findIndex(p => p && p.id === playerId);
      if (seat >= 0) return json(res, 200, { pin: room.pin, playerId, seat });
    }
    const seat = room.players.findIndex(p => !p);
    if (seat < 0) return json(res, 409, { error: 'room is full' });
    if (room.phase !== 'lobby') return json(res, 409, { error: 'game already started' });
    const id = crypto.randomUUID();
    room.players[seat] = { id, name: String(name || 'Player').slice(0, 20), connected: false, blocked: new Set() };
    maybeAutoStart(room); broadcast(room); maybeBot(room);
    return json(res, 200, { pin: room.pin, playerId: id, seat });
  }
  if (url.pathname === '/api/action' && req.method === 'POST') {
    const a = await readBody(req);
    const room = rooms.get(String(a.pin || ''));
    if (!room) return json(res, 404, { error: 'room not found' });
    const seat = room.players.findIndex(p => p && p.id === a.playerId && !p.bot);
    if (seat < 0) return json(res, 403, { error: 'not in this room' });
    const err = act(room, seat, a);
    broadcast(room); maybeBot(room);
    if (err && typeof err === 'object') return json(res, 200, { ok: true, ...err });
    return err ? json(res, 400, { error: err }) : json(res, 200, { ok: true });
  }
  if (url.pathname === '/api/events') {
    const room = rooms.get(url.searchParams.get('pin') || '');
    if (!room) return json(res, 404, { error: 'room not found' });
    const seat = room.players.findIndex(p => p && p.id === url.searchParams.get('playerId'));
    if (seat < 0) return json(res, 403, { error: 'not in this room' });
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive',...CORS});
    const client = { res, seat };
    if (!clients.has(room.pin)) clients.set(room.pin, new Set());
    clients.get(room.pin).add(client);
    room.players[seat].connected = true;
    res.write(`data: ${JSON.stringify(snapshot(room, seat))}\n\n`);
    const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 25000);
    req.on('close', () => {
      clearInterval(ping); clients.get(room.pin)?.delete(client);
      if (![...(clients.get(room.pin) || [])].some(c => c.seat === seat)) room.players[seat].connected = false;
      broadcast(room);
    });
    return;
  }
  json(res, 404, { error: 'not found' });
});
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, () => console.log(`Spades on http://localhost:${PORT}`));
}
export { server, rooms, snapshot };
