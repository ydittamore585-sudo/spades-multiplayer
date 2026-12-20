# Spades — Multiplayer

Partnership Spades for 4 or 6 players, built because the good Spades apps
(e.g. NeuralPlay's *Spades - Expert AI*, 4.4★) are single-player only.

## Play
- Host creates a room, gets a **4-digit PIN**, shares it. Friends join with the PIN.
- Seats: you + partner across the table vs the other pair. Empty seats fill with bots.
- Teams are color-coded everywhere — **● Blue** vs **◆ Orange** (never
  red/green, always symbol + label too): seat panels, name chips, bid pills,
  score pills, played cards, and chat names. You are badged **YOU**, your
  partner **★ PARTNER** (6-player: **★ TEAMMATE**).
  Lobby auto-starts when all seats are filled; host can "Fill with bots & start".
- Standard rules: 13 tricks, bidding incl. **Nil** (bid 0, ±100), spades trump,
  follow suit, spades can't lead until broken (unless only spades left),
  bags (overtricks +1 each, every 10 bags = −100), first to **500**.
  Nil bidder's tricks count toward the team total.
- **6-player mode** (host picks Players 4 or 6): **2 teams of 3**, teammates
  every other seat (Blue seats 1/3/5, Orange 2/4/6). **Double deck with both
  2♦ removed = 102 cards, 17 each**, 17 tricks. Every card has a twin; if
  identical cards fall on one trick, **the one played later wins**. Bidding
  (incl. Nil ±100), bags, and target work the same; team bid/tricks sum all
  three teammates.
- Host room options: players 4/6, target 250/500/1000, Nil on/off, bag
  penalty on/off, lead spades anytime.
- Chat with profanity filter, report, and block. Per-player redaction: the
  server only ever sends you your own hand. Reconnect keeps your seat.
- Hint button (bid + card suggestion) and a played-cards counter.
- One small banner ad at the bottom (see Ads), no accounts, no blind nil.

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
- Ads are banner-only and small (below), never the intrusive kind reviewers
  complain about. Lightweight page, auto-reconnect with seat kept.
Not carried over (single-player-only features): undo, replay, TRAM claim.

## Ads (banner only — owner's rule)
Ads make the money, so there is exactly one ad slot, kept small and
non-annoying:
- **Banner only. Never fullscreen, interstitial, rewarded, or pop-up.**
- In normal page flow at the very bottom, below the table, hand, chat, and
  footer — not fixed/absolute — so it can never cover cards or buttons.
- Reserved 50px height (max 728px wide), so the layout never shifts when
  an ad loads. Not dismissible; small is the trade-off that keeps it earning.
- Web: AdSense-ready. `SPADES_ADS` in `public/index.html` holds
  `adsenseClient` (`ca-pub-…`) and `adsenseSlot` (banner unit id). Both are
  empty today, so a house placeholder shows and **no ad script loads**.
  To go live: create a horizontal banner unit in AdSense, fill in those two
  values, redeploy, and add the site's `ads.txt` per AdSense instructions.
- Future Play/Android build: **AdMob banner unit only**, same placement
  rule (small bottom banner inside the layout, with content padded clear of
  it). Shipping ads means updating the Play Ads declaration, Data Safety
  (advertising ID), content rating, and listing in that same release, and
  using AdMob test ads until the release build is verified.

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

## Android / Play (Dec 20, 2026)
Capacitor wrapper, package `com.muddycreekdevelopments.spades`, app name **Spades**.
UI bundled in `mobile/` (copy of `public/index.html` with API base pointed at the
Render server; server sends CORS headers for the WebView origin). Build:
`play-store/Spades-1.0.0.aab` + `.apk` (1.0.0/vc1, INTERNET only).
Keystore `keystore/spades-release.keystore` (alias spades) + password in
`android/keystore.properties`, both mode 600, gitignored — **back both up;
all updates must use this key**. Listing/privacy/data-safety in
`play-store/LISTING.md`; privacy https://muddycreekdevelopments.com/privacy/spades.
Ads: no AdMob SDK yet, banner placeholder only, Play Ads declaration = No.
Future AdMob banner unit only, never fullscreen. Not install-tested yet.
