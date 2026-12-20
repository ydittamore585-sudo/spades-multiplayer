# Spades — Play Listing (closed test prep, Dec 20 2026)

- App name: Spades
- Package: com.muddycreekdevelopments.spades (new, permanent once uploaded)
- Build: Spades-1.0.0.aab / Spades-1.0.0.apk (versionName 1.0.0, versionCode 1, Capacitor wrapper, UI bundled, API to https://spades-multiplayer-peao.onrender.com)
- Keystore: ~/workspace/spades-multiplayer/keystore/spades-release.keystore (alias spades, mode 600; password only in ~/workspace/spades-multiplayer/android/keystore.properties, mode 600 — BACK BOTH UP; ALL updates must use this key)
- Category: Games > Card
- Price: Free. No in-app purchases. Ads declaration: **No ads** in this build — no AdMob/AdSense SDK, only an in-layout 50px banner placeholder (house text). Future AdMob = banner unit only, never fullscreen/interstitial; update Ads declaration, Data Safety (advertising ID), content rating, listing in that same release, test ads until verified.
- Short description (<=80): Multiplayer partnership Spades — PIN rooms, bots, 4 or 6 players.
- Full description:
  Spades is multiplayer partnership Spades for 4 or 6 players. Create a room, share the 4-digit PIN, and friends join from anywhere. Empty seats fill with bots, so a game starts whenever you're ready.

  Teams are color-coded everywhere — Blue vs Orange, with symbols and labels too — and your partner (or teammates in 6-player) is badged so you always know who's on your side. 6-player is 2 teams of 3 with a double deck (both 2 of diamonds removed, 17 cards each; identical twin played later wins the trick).

  Standard rules: bidding including Nil, spades trump, follow suit, spades can't lead until broken, bags with the 10-bag penalty, first to 500 (host can pick 250/500/1000, Nil and bag penalty on/off). Bots are built from player complaints about other Spades apps: your partner bot never cuts your winning card, nil bots duck instead of trumping themselves, and bots sandbag instead of taking bags they shouldn't.

  Chat with profanity filter, report, and block. Hint button and played-cards counter included. No account needed. The server only ever sends you your own hand.
- Privacy policy URL: https://muddycreekdevelopments.com/privacy/spades (source ~/workspace/muddy-creek-website/app/privacy/spades/page.tsx — verify live 200 before submitting)
- Content rating: Everyone expected; users interact YES (room chat/display names, profanity filter + report + block), simulated gambling No, digital purchases No, location No. Target audience 18+, not Families.
- App access: no login — reviewer can create a room and fill with bots.
- Data Safety: collects display name, user IDs (random player ID), in-app messages (chat), other actions (game moves); not shared; encrypted in transit; ephemeral (rooms in server memory only); no deletion mechanism (no account). No advertising ID.
- Permissions (aapt2-verified): INTERNET, ACCESS_NETWORK_STATE only (+ dynamic receiver).
- Screenshots: screenshots/01-home.png, 02-table.png, 03-six.png, 04-chat.png (1080x1920, rendered from actual UI labels/colors — replace with device captures if possible). Icon icon-512.png, feature feature-graphic-1024x500.png.
- Closed test: Alpha, United States, tester list "Test" (15), release notes "Initial closed test."
- Caveats: not install-tested on a phone; Render free tier sleeps idle (first join ~30-60s wake); rooms in-memory.
