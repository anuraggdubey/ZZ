# ZZ

ZZ is a mobile-first fighter auction. Tap either portrait, enter your bid and watch your rival’s offer on the same card. When a rival leads, you can tap a suggested total or enter your own, then confirm with **Place bid**. Win fighters over three rounds in **Squad War**, or play one quick round in **Duel**.

## Play

- Tap the player avatar in the header to set a unique public name and choose one of the 16 fighter portraits. Your browser holds the access key. Your profile and ranked record live on the server. Clearing site data loses access. There’s no sign-in, recovery flow or automatic transfer to another device.
- Open [ZZ Arena](https://zz-arena.vercel.app) and tap **Quick Play**. Use **Switch mode** first if you want Duel. Quick Play waits for another person in the selected mode. No code or account is required. After 10 seconds without a rival, choose **Play computer** for unranked practice in the same mode, **Keep searching** or **Quit**. You can cancel while searching. When both players connect, a three-second countdown starts.
- Choose **Play a friend → Create room**. Send the link or six-character code to one friend. They open the link and tap **Join room**, or enter the code under **Join room**. Both players should be ready when the second joins. An unused invitation expires after ten minutes.
- Choose **Practice** to face the computer immediately. Both modes use the same [open auction and battle rules](PROTOTYPE.md).
- Open **Deck** for sourced profiles of all [16 fighters](FIGHTERS.md). **Compare** previews a base matchup. Matches draw editions that can change each stat by up to two points. The portraits and arena illustration come from supplied screenshots.
- **Deck → Import portraits** accepts up to 20 JPG, PNG or WebP files, up to 6 MB each. Imported slots get generic abilities. These files stay in the current tab and clear on refresh. Live rooms always use the shared built-in deck.

## Competition

Tap either player's portrait beside the match timer to see their ranked wins, losses, draws, Elo and position. The clock continues while the profile is open. The result shows each rating change. **Leaderboard** lists the top 50 ranked players and always shows your own position. Tap a row for details.

Both Quick Play modes share one rating. Players start at 1,000 Elo and enter the standings after one scored match. Equal ratings share a rank. The match winner is decided by clashes, then points, then coins. Elo uses a K-factor of 32. A win against an equally rated opponent gains 16 points. In a draw, the lower-rated player can gain points. The server updates both records and saves the room result in a single database transaction.

Practice, private matches, walkovers and matches from before the rankings release do not affect standings. Once both players have bid in Quick Play, leaving locks that player's bids and the match continues. The room advances when a browser checks in. If everyone disconnects and nobody returns before expiry, an unfinished match can go unscored.

## Run locally

Use Node.js 24 and pnpm 10. From the repository root run

```sh
cd apps/web
pnpm install --frozen-lockfile
pnpm dev
```

Vite runs the room service in memory. For Quick Play, use separate browser profiles or a normal and a private window on the same development server. Tabs sharing the same stored browser ID cannot play against each other. Restarting Vite clears the local rooms and standings. Practice runs in the browser and ends on refresh.

## Verify

Run these in `apps/web`. Playwright starts a separate development server on port 4197.

```sh
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
```

Setting `ZZ_LIVE_URL` runs a friendly two-browser profile and room test against a deployment. Adding `ZZ_TEST_RANKED=1` runs a public Duel too. Use an isolated database for ranked tests because they create leaderboard entries.

## Live hosting

Vercel builds `apps/web` with `pnpm build`, serves `dist` and runs `api/room.ts` as a Node function. Apply [the room schema](packages/db/001_arena_rooms.sql), [the matchmaking migration](packages/db/002_quick_play.sql) and [the ranking migration](packages/db/003_rankings.sql) in order to Neon Postgres. Supply a server-only `DATABASE_URL` with read and write access to the game tables and permission to execute the game functions. A static file server alone supports practice only.

Each phone polls for current offers. The server checks the seat, bid, round, wallet and deadline, and withholds the other player’s exact stats until battle. The tab keeps a seat token in session storage so reloading can restore an active match. The game clock keeps running while a player is away. Rooms expire 15 minutes after joining. New rooms trigger cleanup of expired rows. Match history stays in the browser.

Quick Play searches the oldest compatible active ticket in the same mode. Each player uses a random per-search token and a separate browser ID. The database stores hashes of both. A short transaction reserves two seats, then the first player’s next poll confirms the pairing. Searches expire after eight seconds without a poll. Cancelled tickets stay closed for one minute so delayed requests cannot restart them. After the match is committed, a simultaneous cancel returns the live game. The player can use Leave match to exit.

Browser IDs help prevent accidental self-matches. Players can still create other identities in separate browser profiles. Identity verification, anti-collusion measures and large-scale load testing remain open.
