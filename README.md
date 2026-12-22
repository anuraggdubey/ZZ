# ZZ

ZZ is a mobile-first fighter auction. Tap either portrait, enter your bid and watch your rival’s offer on the same card. Win fighters over three rounds in **Squad War**, or play one quick round in **Duel**.

## Play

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

Vite runs the room service in memory. Open two browser sessions on the same development server to play. Restarting Vite clears its rooms. Practice runs in the browser and ends on refresh.

## Verify

Run these in `apps/web`. Playwright starts a separate development server on port 4197.

```sh
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
```

Set `ZZ_LIVE_URL` to a deployed site before running the browser tests to run only the two-browser room test there. This creates temporary rooms and plays a Duel.

## Live hosting

Vercel builds `apps/web` with `pnpm build`, serves `dist` and runs `api/room.ts` as a Node function. Apply [the schema](packages/db/001_arena_rooms.sql) to Neon Postgres and supply a server-only `DATABASE_URL` with read and write access. A static file server alone supports practice only.

Each phone polls for current offers. The server checks the seat, bid, round, wallet and deadline, and withholds the other player’s exact stats until battle. The tab keeps a seat token in session storage so reloading can restore an active match. The game clock keeps running while a player is away. Rooms expire 15 minutes after joining. New rooms trigger cleanup of expired rows. Match history stays in the browser.

This release supports private invitations and practice. Public matchmaking, persistent accounts and large-scale load testing remain open.
