# ZZ

ZZ is a mobile-first, two-player card auction game. Bid for cards, see your picks privately, then reveal both teams and see who wins.

- **Duel** features one sealed bid and one clash.
- **Squad War** features three live auctions and three clashes.

The project is in planning. There is no runnable application yet.

## Project layout

```text
apps/
  web/          Browser interface
  api/          HTTP and real-time game server
  worker/       Match deadlines and background jobs
packages/
  contracts/    Shared request and response types
  engine/       Game rules and scoring
  content/      Card packs and validation
  db/           Database schema and queries
tests/          End-to-end and integration tests
ops/            Deployment and operations
```
