import test from 'node:test'
import assert from 'node:assert/strict'
import {
  act,
  advance,
  base,
  battle,
  createGame,
  leading,
  maxBid,
  reserve,
  type Card,
  type Game,
  type Mode,
  type Seat,
} from '../src/game.ts'

const due = (g: Game) => advance(g, g.deadline)
const room = (mode: Mode) => due(createGame(mode, 0, 101, 16, 0, true))
const bid = (g: Game, seat: Seat, side: Seat, amount: number, elapsed = 500) =>
  act(g, { type: 'bid', side, amount }, g.started + elapsed, seat)
const card = (id: number, points: number, ability: Card['ability'] = 'Guard'): Card => ({
  id,
  stats: Array(5).fill(points),
  rating: points,
  ability,
})

for (const mode of ['duel', 'squad'] as const) {
  test(mode + ' · both players see bids and pay only their final winning amounts', () => {
    const g = room(mode)
    assert.equal(g.phase, 'open')
    assert.equal(g.botAt, null)
    assert.deepEqual(g.bids, [null, null])
    assert.equal(leading(g, 0), null)
    assert.equal(leading(g, 1), null)
    const first = bid(g, 0, 1, 13)
    const counter = bid(first, 1, 1, 14)
    assert.equal(leading(counter, 1), 1)
    assert.deepEqual(counter.bids, [
      { side: 1, amount: 13 },
      { side: 1, amount: 14 },
    ])
    const higher = bid(counter, 0, 1, 17)
    assert.equal(leading(higher, 1), 0)
    const switched = bid(higher, 0, 0, 3)
    assert.equal(leading(switched, 1), 1)
    assert.equal(leading(switched, 0), 0)
    assert.deepEqual(switched.wallets, [100, 100])
    const raised = bid(switched, 1, 1, 19)
    assert.equal(leading(raised, 1), 1)
    assert.equal(advance(raised, raised.deadline - 1).phase, 'open')
    const settled = due(raised)
    assert.deepEqual(settled.wallets, [97, 81])
    assert.deepEqual(settled.paid, [[3], [19]])
    assert.deepEqual(settled.awards, [[g.pairs[0][0]], [g.pairs[0][1]]])
    assert.equal(bid(settled, 0, 0, 4), settled)
  })

  test(mode + ' · an outbid player gets no automatic fighter, refund or reserve points', () => {
    const open = room(mode)
    const contested = bid(bid(open, 0, 1, 43), 1, 1, 44)
    const settled = due(contested)
    assert.deepEqual(settled.awards, [[null], [open.pairs[0][1]]])
    assert.deepEqual(settled.wallets, [100, 56])
    const result = battle(settled)
    assert.deepEqual(result.wins, [0, 1])
    assert.deepEqual(result.clashes[0][0], { base: 0, reserve: 0, ability: 0, total: 0, decisive: false })
    assert.equal(result.clashes[0][1].ability, 0)
    assert.deepEqual(result.bargain, [null, 0])
    assert.equal(result.mvp, 0)
  })
}

test('Squad · preserve a coin for each future round, spend the last coin at the end', () => {
  let g = room('squad')
  for (const amount of [98, 1, 1]) {
    assert.equal(maxBid(g), amount)
    assert.deepEqual(g.bids, [null, null])
    assert.equal(bid(g, 0, 0, amount + 1), g)
    const raised = bid(bid(g, 0, 0, amount), 1, 1, 1)
    assert.equal(raised.phase, 'open')
    g = due(due(raised))
  }
  assert.equal(g.phase, 'review')
  assert.deepEqual(g.wallets, [0, 97])
  assert.deepEqual(g.paid, [
    [98, 1, 1],
    [1, 1, 1],
  ])
})

test('Reject illegal bids, repeats, lower self bids and ties without mutating state', () => {
  const g = room('duel')
  const saved = structuredClone(g)
  for (const n of [0, -1, 101, 2.5, NaN, Infinity, '3' as unknown as number]) {
    assert.equal(bid(g, 0, 1, n), g)
  }
  assert.equal(bid(g, 0, 2 as Seat, 1), g)
  assert.equal(bid(g, 2 as Seat, 0, 1), g)
  const first = bid(g, 0, 1, 97)
  assert.equal(bid(first, 0, 1, 97), first)
  assert.equal(bid(first, 0, 1, 45), first)
  assert.equal(bid(first, 1, 1, 97), first)
  const raised = bid(first, 1, 1, 100)
  assert.equal(raised.phase, 'open')
  assert.equal(maxBid(raised, 1), 100)
  assert.equal(bid(raised, 0, 1, 99), raised)
  assert.deepEqual(due(raised).wallets, [100, 0])
  assert.deepEqual(g, saved)
})

test('Clock · cue, extension, exact cutoff, hard cap and stale command protection', () => {
  const cue = createGame('squad', 0, 101, 16, 0, true)
  assert.equal(bid(cue, 0, 0, 5, 1999), cue)
  const g = due(cue)
  assert.equal(g.deadline - g.started, 16000)
  const first = bid(g, 0, 0, 13, 15000)
  assert.equal(first.deadline - g.started, 19000)
  const ended = bid(first, 1, 0, 15, 19000)
  assert.equal(ended.phase, 'flip')
  assert.deepEqual(ended.wallets, [87, 100])
  let second = bid(first, 1, 0, 14, 18999)
  second = bid(second, 0, 0, 23, 22000)
  assert.equal(second.deadline - g.started, 24000)
  assert.equal(bid(second, 1, 0, 25, 24000).phase, 'flip')
  const next = bid(second, 1, 0, 25, 27000)
  assert.equal(next.phase, 'open')
  assert.equal(next.round, 1)
  assert.deepEqual(next.bids, [null, null])
  assert.deepEqual(next.wallets, [77, 100])
  assert.equal(next.started - g.started, 26500)
})

test('Both humans can shorten review, then fight simultaneously after the countdown', () => {
  const review = due(due(bid(bid(room('duel'), 0, 0, 9), 1, 1, 17)))
  assert.equal(review.phase, 'review')
  assert.equal(review.deadline - review.started, 3000)
  const ready = act(review, { type: 'ready' }, review.started, 1)
  assert.equal(ready.phase, 'review')
  assert.equal(act(ready, { type: 'ready' }, review.started, 1), ready)
  const fight = act(ready, { type: 'ready' }, review.started + 20, 0)
  assert.equal(fight.phase, 'fight')
  assert.equal(fight.deadline - fight.started, 63000)
  const start = fight.fight!.start
  const punch = { type: 'fight', input: 'punch' } as const
  assert.equal(act(fight, punch, start - 1), fight)
  const trade = act(act(fight, punch, start, 0), punch, start, 1)
  assert.equal(advance(trade, fight.deadline - 1).phase, 'fight')
  const finished = act(trade, punch, fight.deadline, 0)
  assert.equal(finished.phase, 'finished')
  assert.deepEqual(finished.result!.wins, [1, 1])
  assert.ok(finished.result!.totals.every((d) => d > 0))
  assert.equal(due(due(review)).result!.decidedBy, 'draw')
})

test('An empty round scores 0–0, never grants a bargain, and later rounds can still count', () => {
  const first = due(room('squad'))
  assert.deepEqual(first.awards, [[null], [null]])
  const empty = battle(first)
  assert.deepEqual(empty.totals, [0, 0])
  assert.equal(empty.mvp, null)
  const second = bid(bid(due(first), 0, 1, 17), 1, 0, 11)
  const match = advance(second, 130000)
  assert.equal(match.phase, 'finished')
  assert.deepEqual(
    match.fight!.players.map((p) => p.team),
    [[second.pairs[1][1]], [second.pairs[1][0]]],
  )
  const result = battle(match)
  assert.deepEqual(result.bargain, [1, 1])
  assert.equal(result.clashes.length, 3)
  assert.deepEqual(
    result.clashes[2].map((s) => s.total),
    [0, 0],
  )
})

test('A seat that never bids triggers a walkover instead of a score', () => {
  for (const initial of [room('duel'), bid(room('squad'), 0, 1, 25), due(createGame('duel', 0, 12))]) {
    const end = advance(initial, 100000)
    assert.equal(end.phase, 'walkover')
    assert.equal(end.result, null)
  }
})

test('Practice opponent opens after 3 seconds or counters a human, and switches over budget', () => {
  const open = due(createGame('squad', 0, 12))
  assert.deepEqual(advance(open, open.started + 2999).bids, [null, null])
  assert.ok(advance(open, open.started + 3000).bids[1])
  const first = bid(open, 0, 1, 7)
  const reaction = first.botAt! - open.started - 500
  assert.ok(reaction >= 1500 && reaction <= 2000)
  const counter = advance(first, first.botAt!)
  assert.equal(leading(counter, 1), 1)
  assert.ok(counter.bids[1]!.amount > 7)
  const over = bid(counter, 0, 1, 97, 3000)
  const switched = advance(over, over.botAt!)
  assert.equal(leading(switched, 1), 0)
  assert.equal(leading(switched, 0), 1)
  assert.equal(switched.botAt, null)
})
test('S3 · break ties by points, then coins, then draw', () => {
  const a = card(0, 80)
  const b = card(1, 81)
  const awards: Game['awards'] = [[a], [b]]
  const paid: Game['paid'] = [[80], [85]]
  const coins = battle({ awards, paid, wallets: [20, 15] })
  assert.deepEqual(coins.wins, [0, 0])
  assert.equal(coins.decidedBy, 'coins')
  assert.equal(coins.winner, 0)
  assert.equal(coins.mvp, null)
  const tied = battle({ awards: [[a], [a]], paid, wallets: [20, 20] })
  assert.equal(tied.winner, null)
  assert.equal(tied.decidedBy, 'draw')
  const points = battle({
    awards: [
      [a, card(2, 82), a],
      [b, a, a],
    ],
    paid: [
      [0, 0, 0],
      [0, 0, 0],
    ],
    wallets: [100, 100],
  })
  assert.equal(points.decidedBy, 'points')
  assert.equal(points.winner, 0)
})

test('Stat thresholds, rounding once, no clamp and reserve cap', () => {
  assert.deepEqual([0, 9, 10, 29, 30, 100].map(reserve), [0, 0, 1, 2, 3, 3])
  assert.equal(base({ ...card(0, 80), stats: [81, 81, 80, 80, 80] }), 81)
  assert.equal(base({ ...card(0, 80), stats: [81, 80, 80, 81, 80] }), 80)
  const results = battle({
    awards: [
      [card(0, 100), card(1, 90, 'Composure'), card(2, 90, 'Burst')],
      [card(3, 89), card(4, 89, 'Composure'), card(5, 85, 'Burst')],
    ],
    wallets: [100, 100],
    paid: [
      [0, 0, 0],
      [0, 0, 0],
    ],
  })
  assert.equal(results.clashes[0][0].total, 106)
  assert.equal(results.clashes[0][0].decisive, false)
  for (const [a, b] of results.clashes) {
    assert.equal(a.ability, 3)
    assert.equal(b.ability, 0)
  }
})

test('Seeded practice matches preserve identity, timing and wallet conservation across 16–20 slots', () => {
  for (let seed = 0; seed < 500; seed++) {
    const size = 16 + (seed % 5)
    const mode = seed % 2 ? 'squad' : 'duel'
    const game = createGame(mode, 0, seed, size)
    assert.deepEqual(game, createGame(mode, 0, seed, size))
    assert.ok(game.pairs.flat().every((c) => c.id >= 0 && c.id < size))
    assert.ok(game.pairs.every(([a, b]) => Math.abs(base(a) - base(b)) <= 8))
    let g = due(game)
    const first = bid(g, 0, seed % 3 ? 0 : 1, 1 + (seed % 98))
    g = first
    for (let i = 0; i < 45 && g.phase !== 'finished'; i++) {
      if (g.phase === 'open' && !g.bids[0]) {
        g = bid(g, 0, i % 2 ? 0 : 1, 1 + (seed % maxBid(g)))
      } else {
        g = advance(g, Math.min(g.botAt ?? Infinity, g.deadline))
      }
    }
    assert.equal(g.phase, 'finished')
    assert.equal(g.awards[0].length, game.pairs.length)
    const ids = g.awards
      .flat()
      .filter((c) => c !== null)
      .map((c) => c.id)
    assert.equal(new Set(ids).size, ids.length)
    for (const s of [0, 1] as const) {
      assert.equal(g.wallets[s] + g.paid[s].reduce((a, b) => a + b, 0), 100)
      assert.ok(g.wallets[s] >= 0)
      assert.ok(g.awards[s].every((a, i) => (a === null ? g.paid[s][i] === 0 : g.paid[s][i] > 0)))
    }
  }
})
