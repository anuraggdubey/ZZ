# ZZ

ZZ is a mobile-first fighter auction. Tap either portrait, enter your bid and watch your rival’s offer on the same card. Win fighters over three rounds in **Squad War**, or play one quick round in **Duel**.

## Play

- Open [ZZ Arena](https://zz-arena.vercel.app) and tap **Quick Play**. Use **Switch mode** first if you want Duel. Quick Play waits for another person in the selected mode. No code or account is required. You can cancel while searching. When both players connect, a three-second countdown starts.
- Choose **Play a friend → Create room**. Send the link or six-character code to one friend. They open the link and tap **Join room**, or enter the code under **Join room**. Both players should be ready when the second joins. An unused invitation expires after ten minutes.
- Choose **Practice** to face the computer immediately. Both modes use the same [open auction and battle rules](PROTOTYPE.md).
- Open **Deck** for sourced profiles of all [16 fighters](FIGHTERS.md). **Compare** previews a base matchup. Matches draw editions that can change each stat by up to two points. The portraits and arena illustration come from supplied screenshots.
- **Deck → Import portraits** accepts up to 20 JPG, PNG or WebP files, up to 6 MB each. Imported slots get generic abilities. These files stay in the current tab and clear on refresh. Live rooms always use the shared built-in deck.

## Run locally

Use Node.js 24 and pnpm 10. From the repository root run

```sh
cd apps/web
pnpm install --frozen-lockfile
pnpm dev
```

Vite runs the room service in memory. For Quick Play, use separate browser profiles or a normal and a private window on the same development server. Tabs sharing the same stored browser ID cannot play against each other. Restarting Vite clears its rooms. Practice runs in the browser and ends on refresh.

## Verify

Run these in `apps/web`. Playwright starts a separate development server on port 4197.

```sh
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
```

Setting `ZZ_LIVE_URL` to a deployment runs two-browser tests for private rooms and public matchmaking there. The public test uses the real Duel queue. Use an isolated deployment and database for automated runs when other players are online.

## Live hosting

Vercel builds `apps/web` with `pnpm build`, serves `dist` and runs `api/room.ts` as a Node function. Apply [the room schema](packages/db/001_arena_rooms.sql) and then [the matchmaking migration](packages/db/002_quick_play.sql) to Neon Postgres. Supply a server-only `DATABASE_URL` with read and write access to both tables and permission to execute `arena_find`. A static file server alone supports practice only.

Each phone polls for current offers. The server checks the seat, bid, round, wallet and deadline, and withholds the other player’s exact stats until battle. The tab keeps a seat token in session storage so reloading can restore an active match. The game clock keeps running while a player is away. Rooms expire 15 minutes after joining. New rooms trigger cleanup of expired rows. Match history stays in the browser.

Quick Play searches the oldest compatible active ticket in the same mode. Each player uses a random per-search token and a separate browser ID. The database stores hashes of both. A short transaction reserves two seats, then the first player’s next poll confirms the pairing. Searches expire after eight seconds without a poll. Cancelled tickets stay closed for one minute so delayed requests cannot restart them. After the match is committed, a simultaneous cancel returns the live game. The player can use Leave match to exit.

The queue is unranked. Browser IDs help prevent accidental self-matches, but anyone can use another profile. There are no persistent player accounts. Large-scale load testing remains open.
