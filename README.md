# Spades — Multiplayer

Partnership Spades for 4 players, built because the good Spades apps
(e.g. NeuralPlay's *Spades - Expert AI*, 4.4★) are single-player only.

## Play
- Host creates a room, gets a **4-digit PIN**, shares it. Friends join with the PIN.
- Seats: you + partner across the table vs the other pair. Empty seats fill with bots.
  Lobby auto-starts when all 4 seats are filled; host can "Fill with bots & start".
- Standard rules: 13 tricks, bidding incl. **Nil** (bid 0, ±100), spades trump,
  follow suit, spades can't lead until broken (unless only spades left),
  bags (overtricks +1 each, every 10 bags = −100), first to **500**.
  Nil bidder's tricks count toward the team total.
- Host room options: target 250/500/1000, Nil on/off, bag penalty on/off,
  lead spades anytime.
- Chat with profanity filter, report, and block. Per-player redaction: the
  server only ever sends you your own hand. Reconnect keeps your seat.
- Hint button (bid + card suggestion) and a played-cards counter.
- No ads, no accounts, no blind nil.

## Bot behavior (from Spades - Expert AI review complaints)
Reviews praise customization/hints/card counter/fast pace, and complain that
the partner bot cuts your winning card, nil bots trump themselves, bots don't
sandbag (win bags they shouldn't), reckless blind-nil bidding, intrusive ads,
freezes, and no multiplayer. Ours addresses each:
- Bot never cuts/overplays partner's winning card; covers partner's nil by
  overtaking when the nil is winning the trick.
- Nil bot ducks (highest losing card), never trumps in when a discard loses.
- Sandbagging: once the team contract is made, bot sheds high losing cards
  instead of taking bags.
- Nil only on a genuinely weak hand (no A/K, ≤3 spades, none above 9).
  No blind nil, so no rigged-feeling blind-nil comebacks; bots see only
  their own hand + public plays, same as a human.
- No ads. Lightweight page, auto-reconnect with seat kept.
Not carried over (single-player-only features): undo, replay, TRAM claim.

## Run locally
```sh
npm start          # http://localhost:3000
npm test           # rules/scoring/bot tests
```
Zero dependencies — Node 18+ only.

## Deploy (Render, like Pitch)
`render.yaml` is included. On Render: New → Blueprint → pick this repo →
Apply. Free tier sleeps when idle; first join after a quiet spell waits
~30–60s. Rooms are in-memory, so a restart clears active games.
