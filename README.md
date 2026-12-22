# ZZ

ZZ is a mobile-first card auction game. Pick a card, spend up to 100 coins and see your stats in private. At battle, the cards flip and the game explains each clash.

- **Squad War** uses three live auctions and three clashes.
- **Duel** uses one sealed bid and one clash.

## Play the prototype

Use Node.js 24 and pnpm 10. From the repository root run

```sh
cd apps/web
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address printed by Vite. Choose **Quick Play**, wait five seconds, and select **Play computer now**. Choose **Switch mode** for Duel. For a quick room demo, use **Join room** and enter **PLAYZZ**. No credentials, database or external APIs are needed.

Try taking the right card free in the first auction. Then outbid the computer, check the private flip and compare the score breakdown. The practice round starts with the human as challenger on the first Squad game in a visit. Rematches reverse priority, reset wallets and deal again. Later new games randomize priority.

## What works locally

- Auctions, legal actions, timers, private flip screens, review, battle, score breakdown, rematches, local history and text score sharing.
- Room preview, code entry, rotation and expiry. Copy a link into a second tab on the same origin and browser profile. **FULLZZ** and **LATEZZ** demonstrate unavailable rooms.
- The 16 fighter portraits and arena illustration come from supplied screenshots. Choose a fighter in **Deck** to see a sourced profile, or use **Compare** to try a base matchup. **Deck → Import portraits** accepts up to 20 JPG, PNG or WebP files, up to 6 MB each. Names come from filenames. Selected files stay in this tab and clear on refresh. Shorter imports keep the other fighters. The imported slots use generic abilities.
- Each built-in fighter keeps a signature move. The match draws an edition that adjusts all five stats by up to two points. The [fighter guide](FIGHTERS.md) gives the sources and explains the game rules. The [earlier comparison](ANIME-COMPARISON.md) covers a different shortlist and some different forms.

**Prototype boundaries.** All opponents are labelled computers. Invitations simulate entry in the same browser. The browser holds the entire local deal, and an actual refresh ends a match. Switching tabs keeps the clock running. Live human opponents, server-enforced privacy, durable reconnects, challenge hosting and production capacity testing are future work. Never use this client simulation as an authoritative multiplayer service.

## Check the build

Run these in `apps/web`. The browser suite starts its own Vite server on port 4197.

```sh
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
```

[Rules and first playtest](PROTOTYPE.md) includes the S1 reference game and human usability questions. Browser automation covers the simulated flows and leaves human comprehension and device testing open.

## Project layout

`apps/web` holds the standalone React, TypeScript and Vite prototype. The other directories reserve space for the production API, worker, shared contracts, server engine, content, database, end-to-end tests and operations.
