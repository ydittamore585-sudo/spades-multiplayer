import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

test('teams: Blue vs Orange with symbol + label, never red/green or color alone', () => {
  assert.match(html, /label:'● Blue'/);
  assert.match(html, /label:'◆ Orange'/);
  // Seat panels get distinct team backgrounds/borders.
  assert.match(html, /\.seat\.team-a\{[^}]*border-color:#6db3f2/);
  assert.match(html, /\.seat\.team-b\{[^}]*border-color:#ffb056/);
  // Team is derived from seat parity (partners across: 0&2 vs 1&3).
  assert.match(html, /const teamOf=seat=>TEAM\[seat%2===1\?1:0\]/);
});

test('teams: seats, bids, score, trick cards, chat all carry the team', () => {
  assert.match(html, /class="seat team-\$\{teamOf\(seat\)\.key\}/);
  assert.match(html, /teamChip\(s\)/); // name chip on every seat
  assert.match(html, /class="bid team-\$\{teamOf\(s\)\.key\}"/); // bid pill
  assert.match(html, /score-pill team-\$\{TEAM\[team\]\.key\}/); // score pills
  assert.match(html, /playing-card team-\$\{teamOf\(p\.seat\)\.key\}/); // played card stripe
  assert.match(html, /class="chat-\$\{teamOf\(m\.seat\)\.key\}"/); // chat names
  assert.match(html, /bidbtn team-\$\{teamOf\(you\)\.key\}/); // your bid buttons
});

test('teams: YOU and ★ PARTNER badges mark your pair', () => {
  assert.match(html, /<span class="badge">YOU<\/span>/);
  // Same-parity seats are your team: ★ PARTNER in 4-player, ★ TEAMMATE in 6.
  assert.match(html, /s%2===state\.you%2\?\(n===6\?'<span class="badge">★ TEAMMATE<\/span>':'<span class="badge">★ PARTNER<\/span>'\)/);
});
