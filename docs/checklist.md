# ZZ | Delivery checklist

[Play and setup](../README.md) · [Match rules](../PROTOTYPE.md) · [Fighters](../FIGHTERS.md) · [Techniques](../ARENA-MOVES.md)

The current build supports anime, two guest players and computer opponents. Checked items describe delivered work. Open items include future infrastructure proposals and wider rollout checks. Live rooms use HTTP polling and advance when a client checks in. Sockets and background workers are future options.

## Milestones

| Gate | Required evidence | Blocks |
|---|---|---|
| M0 · Rules understood | A, B and prototype review | Final UI and rules freeze |
| M1 · Repeatable local match | C, D01–D12 and deterministic fixtures | Real-time integration |
| M2 · Two browsers | E, F, G and H with synthetic pack | External playtest |
| M3 · Private pilot | I, J, applicable content sign-off and K01 | Public promotion |
| M4 · Public release | All applicable A–J, K01–K07, pack flags and launch review | Wider rollout |
| M5 · Retention review | K08–K09 | Scope of next version |

Each group includes an accountable role. In a solo project the builder can hold several roles. Verification must still have a reproducible record. Each gate includes the preceding gate.

**Capacity evidence.** For M3 and M4, verify J07 at the proposed rollout limit and record the tested configuration. Repeat J07 before increasing that limit. A smaller pilot does not establish readiness for 10,000 concurrent players. Track each tier in the evidence log.

## A · Product contract

**Owner** Product + design

- [ ] **A01** Record the ZZ-1 decisions using the approved name **ZZ**. Verify name and asset availability before public launch.
- [ ] **A02** Confirm the initial arena list, mobile browsers, locale and India-first test audience.
- [ ] **A03** Approve the two-seat rule and the difference between a card squad and human teammates.
- [ ] **A04** Review open bidding in both modes, switching, first valid offer priority and stand-ins against the Duel example.
- [ ] **A05** Approve private stats until battle, the review countdown and the full 60-second fight.
- [ ] **A06** Approve default retention windows, guest reset, invitation scope and consent plan with the release owner.
- [ ] **A07** Define the closed playtest cohort and success measures. Record unanswered questions in the decision log.

## B · Experience prototype

**Owner** Design + web

- [x] **B01** Build the playable flow from mode selection through bidding, roster review, fight and results.
- [ ] **B02** Verify that a fresh visitor can tap Quick Play, complete a ranked match, view the leaderboard and play again with an automatic guest name and avatar. No sign-up, login or profile prompt appears.
- [ ] **B03** Prototype code entry, direct invitation, host rotation, expiry, room full and repeated tap states.
- [x] **B04** Show both portraits, hide rival edition stats during bidding and reveal the roster at battle.
- [x] **B05** Show role, timer, wallet, price and legal action together at 320 px width.
- [ ] **B06** Verify a first-time user understands who pays and what happens if they never bid.
- [x] **B07** Exercise card selection, editable bid suggestions, switching, outbid feedback and confirmation.
- [ ] **B08** Provide keyboard focus, screen-reader text, reduced motion, muted audio and safe-area handling.
- [ ] **B09** Test five unfamiliar users on a clickable prototype. Log confusion and revise before engineering polish.

## C · Workspace and environments

**Owner** Platform

- [ ] **C01** Create the version-controlled TypeScript workspace, lockfile, runtime pin and development README.
- [ ] **C02** Bootstrap web, gateway, reusable job handlers, public contracts, private engine, content, database and tests. Start the runner inside the gateway by default.
- [ ] **C03** Enforce schema validation, strict typing, format, lint, secret scanning and server-only imports in CI.
- [ ] **C04** Verify local TLS, web, one always-on backend and PostgreSQL with synthetic data. Require no separate worker or Redis for this setup.
- [ ] **C05** Create isolated staging and production configurations. Verify required variables and redaction.
- [ ] **C06** Configure same-origin API, socket upgrade routing, static asset cache and private no-store responses.
- [ ] **C07** Create health checks including runner heartbeat and due lag, request IDs, structured redacted logs and baseline CI artifact retention.

## D · Rules and content engine

**Owner** Game + content

- [ ] **D01** Define immutable card, edition, role, pair, pack, rules and ability representations.
- [ ] **D02** Record ownership or clearance for every name, visual, sound and text. Block unreviewed assets.
- [ ] **D03** Build one synthetic anime-style test pack and validate all stat, role and duplicate constraints.
- [ ] **D04** Implement bounded pair generation, balanced alternatives, fixed initial draws and versioned fallback deals.
- [x] **D05** Settle visible bids per fighter, charging only the leaders and reserving funds for later rounds.
- [x] **D06** Use one open auction in Duel and three in Squad War. Keep the first valid offer at a tied price.
- [x] **D07** Implement auction deadlines, capped extensions, review, countdown and unscored walkovers.
- [x] **D08** Decide the fight by damage, then hits, then draw. Keep static comparisons in the Deck.
- [x] **D09** Run the practice opponent locally with timed bids and repeatable combat decisions for a given start and inputs.
- [ ] **D10** Implement saved-side challenge scoring separately from the dealer's auction awards.
- [x] **D11** Cover legal bids, wallet limits, awards, stand-ins, combat timing, cooldowns and tied results.
- [ ] **D12** Property-test legal command sequences, unique ownership, conservation, replay and forbidden transitions.
- [ ] **D13** Deferred while ZZ is anime-only. Review other packs separately before enabling them.
- [ ] **D14** Run 10,000 seeded simulations per pack/mode, mirrored tactics and opening-side fairness review.

## E · Database and guest lifecycle

**Owner** Backend

- [ ] **E01** Apply schema migrations to a blank database and a previous staging snapshot.
- [ ] **E02** Add keys, constraints, due indexes, binding exclusivity, unique awards and immutable content references.
- [ ] **E03** Implement short transactions with ordered locks, database time and bounded concurrency retries.
- [ ] **E04** Implement command receipts, intent digest conflict handling and a transactional outbox.
- [ ] **E05** Review guest credential lifecycle, origin protections and abuse controls while preserving one-tap play.
- [ ] **E06** Handle blocked cookies, simultaneous tab startup, session expiry, reset and revocation.
- [ ] **E07** Implement one active binding, tab control epochs, takeover and stale input rejection.
- [ ] **E08** Separate presence heartbeats from game revisions and persist recoverable seat ownership.
- [ ] **E09** Implement TTL sweeps, challenge independence, local history limits and deletion propagation.
- [ ] **E10** Verify database role boundaries and restore behavior using synthetic records.

## F · Matchmaking and invitations

**Owner** Backend + web

- [ ] **F01** Create fixed-arena and flexible Squad queue tickets with heartbeats, stale filtering and expiry.
- [ ] **F02** Implement oldest compatible matching, allowed-set intersection and atomic seat reservation.
- [ ] **F03** Test cancel versus match, multi-ticket abuse, bot acceptance races and a guest matching itself.
- [x] **F04** Offer unranked computer practice after 10 seconds without a rival. Verify continued human search, quit and retry without fabricated counts.
- [ ] **F05** Implement host creation with random short code, distinct token, digest lookup and host-only recovery.
- [ ] **F06** Add copy and native sharing, private fragment handling and no-side-effect preview.
- [ ] **F07** Implement code normalization, intentional Join, preview version checks and direct entry.
- [ ] **F08** Race two joiners for seat B. Verify one succeeds and stale room credentials stop working.
- [ ] **F09** Implement waiting host disconnect grace, rotate, close, expiry and READY failure compensation.
- [ ] **F10** Verify a host has no power over another player's wallet, timer or outcome after start.

## G · Authoritative live gameplay

**Owner** Backend + QA

- [ ] **G01** Publish HTTP and socket schemas, stable error codes, transport parity and unknown-field rejection.
- [ ] **G02** Implement socket authentication, derived seat subscriptions and allowed-action checks.
- [ ] **G03** Build READY handshake, opening cue and initial projection with no future cards.
- [x] **G04** Validate bids, readiness and combat inputs by seat, phase, round and input sequence before saving a versioned room update.
- [x] **G05** Mirror live snapshots for the second seat, exposing bids and keeping rival edition stats private until battle.
- [ ] **G06** Implement bounded SQL job claims, startup recovery, bot scheduling, soft extension and hard close. Verify deadlines advance without requests and competing runners cannot settle twice.
- [ ] **G07** Implement two-seat readiness, no-action defaults, walkover, leave, outage and watchdog policies.
- [x] **G08** Save the ranked result once with both rating updates. Exclude walkovers, friendly matches and practice.
- [ ] **G09** Add authoritative snapshots, ack reconciliation, missed notification repair and HTTP fallback.
- [ ] **G10** Handle background sleep, foreground return, disconnect, tab takeover and cookie loss.
- [ ] **G11** Race deadlines, duplicate bids and stale combat requests. Assert exactly one legal mutation.
- [ ] **G12** Implement two-way rematch, expired offer, bot replay, opt-out and atomic next-match cancellation.

## H · Playable browser client

**Owner** Web + design

- [ ] **H01** Build real entry routes, enabled pack tiles, accessible defaults and active binding recovery.
- [x] **H02** Implement searching, visible wait, cancel, accepted bot and host/join lobby states.
- [x] **H03** Render shared portrait pair, balances, legal buttons, timer correction and pending locks.
- [x] **H04** Show suggested totals above the rival lead and allow any legal manual bid before confirmation.
- [ ] **H05** Implement owner-only flip, locked roster history and reconnect without re-dealing.
- [x] **H06** Render the fight from live server snapshots with immediate local motion and server-confirmed damage.
- [ ] **H07** Implement result, draw, abandonment, breakdown, rematch, next and exit screens.
- [ ] **H08** Test placeholders on slow asset loads, expired sessions, offline state and all error remedies.
- [ ] **H09** Verify 320 px and larger layouts, landscape, text scaling, keyboard and mobile screen readers.
- [ ] **H10** Check real mobile browsers over throttled connections with public and private opponents.

## I · Share and return

**Owner** Full stack

- [ ] **I01** Export private-safe score images after content review. Provide plain-text fallback.
- [ ] **I02** Create owner-authorized challenge snapshots and idempotent playable links after FINISHED.
- [ ] **I03** Implement redacted preview, share-sheet cancellation, copy fallback and no-referrer behaviour.
- [ ] **I04** Implement independent dealer draft, frozen final rival and owner practice classification.
- [ ] **I05** Verify challenges still work 48 hours after source cleanup and expire at exactly seven days.
- [ ] **I06** Test link revocation, safety withdrawal, replay, missing assets and offline owner.
- [ ] **I07** Prevent challenge reminting loops and ensure shared links never grant a player seat in an old match.
- [ ] **I08** Implement clearable local summaries, preferences and guest reset across tabs.

## J · Security, reliability and analytics

**Owner** QA + operations

- [ ] **J01** Inspect both clients, previews, caches, hydration, assets, bundles, logs and errors for hidden information.
- [ ] **J02** Test authorization matrix for strangers, expired guests, swapped IDs, host-only actions and stale control.
- [ ] **J03** Apply guest/network throttling, code lookup limits, payload caps, socket limits and backpressure.
- [ ] **J04** Verify headers, cross-origin rejection, session invalidation and trusted proxy configuration.
- [ ] **J05** Restart the backend with embedded jobs after commit and before delivery. Verify recovery and duplicate handling. Test replica loss, Redis failure and runner handoff when scaling out.
- [ ] **J06** Simulate database outage, recover due rounds, verify no false wins and rehearse isolated restore.
- [ ] **J07** Run the staging load test through the intended rollout tier. Record latency, deadline lag, errors, backlog, database headroom and enforced admission limits. For 10,000 concurrent players verify 5,000 two-human matches, mixed traffic and up to 10,000 one-human matches. Report fallback and reconnect results separately.
- [ ] **J08** Emit deduplicated lifecycle events and validate opt-out, retention, pseudonyms and bot separation.
- [ ] **J09** Build dashboards for queue health, first actions, conversion, completions, replay and retention.
- [ ] **J10** Configure alerts, incident owners, feature flags, all-pack shutdown and rollback rehearsal.
- [ ] **J11** Confirm logs, error reporting and monitoring omit secrets and unapproved personal data.

## K · Release and iteration

**Owner** Release owner

- [ ] **K01** Sign off the two-browser reference game and all negative cases for each enabled pack and mode.
- [ ] **K02** Run a closed original-pack pilot. Record at least 100 first games and interview ten players.
- [ ] **K03** Report first-bid confusion, abandonment, bot reliance and replay with denominators by source.
- [ ] **K04** Rebalance under a new pack version where required. Re-run all fixtures before enabling it.
- [ ] **K05** Document privacy notice, support contact, known limitations, content approvals and incident escalation.
- [ ] **K06** Deploy a staged canary within verified J07 limits, verify outcome parity and rehearse draining and rollback with deadline recovery.
- [ ] **K07** Review launch gates, on-call coverage and test evidence. Record named go/no-go and rollback owner.
- [ ] **K08** Expand arena flags only when each pack passes tests. Review day 1 and day 7 cohorts.
- [ ] **K09** Decide whether daily specials, reactions, more categories or larger rooms justify another version.

## L · Anime arena and guest competition

- [x] **L01** Give guests automatic profiles, optional names and portraits, rival records and a top-50 Elo leaderboard.
- [x] **L02** Match two guests in the same mode, prevent same-browser pairing and handle cancellation during pairing.
- [x] **L03** Add Training for immediate fighter selection and Practice for a full auction against the computer.
- [x] **L04** Render 16 full-body fighters with individual faces, outfits, animated strikes, stage effects and audio.
- [x] **L05** Implement 48 techniques, transformations, guard, movement and squad tags with separate cooldowns.
- [x] **L06** Support simultaneous inputs, impact timing, knockback and a shared 60-second damage race.
- [x] **L07** Support touch and keyboard controls, held actions and a short input buffer.
- [x] **L08** Give the computer visible windups, varied attacks, reaction delays and defensive responses to repeated attacks.
- [ ] **L09** Confirm the revised two-browser combat tests in Quick Play and private rooms.
- [ ] **L10** Measure frame times and input delay on physical phones over mobile networks.

## Evidence log

Append rows as work closes. Reference exact task IDs. Link sanitized evidence only.

| IDs | Build / commit | Environment | Check and observed result | Reviewer / date |
|---|---|---|---|---|
| A04, B02–B05, B07 (partial) | f518c9e, 29323f6 | Local Chromium | S1 replay passed. Single-player simulation covers both modes, room previews and 320 px bid controls. No live service. | Automated only |
| B01, B04–B05, B07, F04, H02–H04, H06, L03–L04, L07 | 3c9366b | Local Chromium | [Practice and Training](../apps/web/tests/play.spec.ts) covered mobile bidding, computer fallback, held controls and forms. | 2026-12-23 |
| D05–D09, D11, G04–G05, G08, L01–L02, L05–L06, L08 | 3c9366b | Local Node | 45 unit tests passed across [game, combat, rooms, profiles and queue](../apps/web/tests/). | 2026-12-23 |
| L09 | 3c9366b | Local Chromium | A delayed punch missed after kick knockback. Updated browser scenarios to exchange punches before the kick and added a [timing regression](../apps/web/tests/combat.test.ts). Browser rerun stopped before completion. | 2026-12-23 |

## Blockers and decisions

| ID | Affected tasks | Question or defect | Owner / next action | Resolution and date |
|---|---|---|---|---|
| S1 | A04, D11, G11 | Earlier prototype assumed a pass and automatic settlement. | Game | Superseded by open bidding with a timer in both modes. See [current rules](../PROTOTYPE.md#bidding). |

**Release vetoes.** A hidden-information leak, unauthorized seat, duplicate charge, divergent result, unapproved content, broken mobile bidding or unrecoverable service failure stops rollout regardless of how many boxes are checked.
