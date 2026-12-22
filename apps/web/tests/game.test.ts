import test from 'node:test'
import assert from 'node:assert/strict'
import { act, advance, base, battle, createGame, reserve, type Card, type Game, type Seat } from '../src/game.ts'

const raise = (g: Game, amount: number, seat: Seat, elapsed: number) =>
  act(g, { type: 'raise', amount }, g.started + elapsed, seat)
const lock = (g: Game, seat: Seat, side: Seat, amount: number) =>
  act(g, { type: 'lock', side, amount }, g.started + 500, seat)
const due = (g: Game) => advance(g, g.deadline)
const card = (id: number, points: number, ability: Card['ability'] = 'Guard'): Card =>
  ({ id, stats: Array(5).fill(points), rating: points, ability })

test('S1 · replay, automatic close, private awards, fixed outcome despite skipping', () => {
  function play() {
    let g = createGame('squad', 0, 101, 16, 0)
    g.pairs = [
      [card(0, 91, 'Burst'), card(1, 87)],
      [card(2, 88), { ...card(3, 88), stats: [86, 92, 87, 88, 88] }],
      [card(4, 84), card(5, 89)],
    ]
    g = due(g)
    g = raise(g, 20, 1, 200)
    g = raise(g, 45, 0, 400)
    assert.deepEqual(g.wallets, [100, 100])
    g = act(g, { type: 'pass' }, g.started + 600, 1)
    assert.deepEqual(g.wallets, [55, 100])
    g = due(g)
    g = raise(g, 15, 0, 200)
    g = raise(g, 55, 1, 400)
    assert.equal(g.phase, 'flip')
    assert.deepEqual(g.wallets, [55, 45])
    assert.equal(act(g, { type: 'pass' }, g.started + 10), g)
    g = due(g)
    g = raise(g, 10, 1, 200)
    g = raise(g, 40, 0, 400)
    g = act(g, { type: 'pass' }, g.started + 600, 1)
    assert.deepEqual(g.wallets, [15, 45])
    assert.deepEqual(g.paid, [[45, 0, 40], [0, 55, 0]])
    g = due(g)
    assert.equal(g.result, null)
    const reveal = act(g, { type: 'ready' }, g.started + 100)
    const result = reveal.result!
    assert.deepEqual(result.clashes.map(pair => pair.map(sc => sc.total)), [[92, 90], [92, 91], [85, 92]])
    assert.deepEqual(result.wins, [2, 1])
    assert.deepEqual(result.totals, [269, 273])
    assert.equal(result.winner, 0)
    assert.equal(result.decidedBy, 'wins')
    assert.equal(result.clashes[1][0].decisive, true)
    assert.equal(result.mvp, 0)
    assert.equal(result.bargain[0], 1)
    const end = act(reveal, { type: 'skip' }, reveal.started + 30)
    assert.equal(end.phase, 'finished')
    assert.equal(end.result, due(reveal).result)
    return end
  }
  assert.deepEqual(play(), play())
})

test('S2 · all-in finalizes exactly once, a zero wallet still receives all cards', () => {
  const before = due(createGame('squad', 0, 49, 16, 0))
  const g = raise(before, 100, 1, 50)
  assert.equal(g.phase, 'flip')
  assert.deepEqual(g.wallets, [100, 0])
  assert.equal(raise(g, 100, 1, 100), g)
  const second = due(g)
  const free = raise(second, 5, 0, 100)
  assert.equal(free.phase, 'flip')
  const last = due(free)
  assert.equal(last.phase, 'flip')
  assert.deepEqual(last.paid, [[0, 5, 0], [100, 0, 0]])
  assert.equal(last.awards[1].length, 3)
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
    awards: [[a, card(2, 82), a], [b, a, a]], paid: [[0, 0, 0], [0, 0, 0]], wallets: [100, 100],
  })
  assert.equal(points.decidedBy, 'points')
  assert.equal(points.winner, 0)
})

test('D1–D3 · free split, sealed equal choices, all-in and reversed default priority', () => {
  const duel = due(createGame('duel', 0, 190, 16, 0))
  const first = lock(duel, 0, 0, 80)
  assert.equal(lock(first, 0, 1, 95), first)
  assert.equal(lock(duel, 0, 0, 42), duel)
  const split = lock(first, 1, 1, 45)
  assert.deepEqual(split.wallets, [100, 100])
  assert.equal(split.awards[0][0], duel.pairs[0][0])
  const tie = lock(lock(duel, 1, 1, 70), 0, 1, 70)
  assert.deepEqual(tie.wallets, [100, 30])
  assert.equal(tie.awards[1][0], duel.pairs[0][1])
  assert.deepEqual(tie, lock(lock(duel, 0, 1, 70), 1, 1, 70))
  const all = lock(lock(duel, 0, 0, 10), 1, 0, 100)
  assert.deepEqual(all.wallets, [100, 0])
  assert.equal(all.awards[1][0], duel.pairs[0][0])
  const reversed = due(createGame('duel', 0, 190, 16, 1))
  const owned = lock(lock(reversed, 1, 1, 70), 0, 1, 70)
  assert.deepEqual(owned.wallets, [30, 100])
  assert.equal(owned.awards[0][0], reversed.pairs[0][1])
})

test('Duel defaults cost zero and a passive human cannot get a scored match', () => {
  const g = due(createGame('duel', 0, 101))
  const defaulted = due(g)
  assert.deepEqual(defaulted.locks[0], { side: g.first, amount: 0 })
  assert.equal(defaulted.wallets[0], 100)
  const review = due(defaulted)
  const end = act(review, { type: 'ready' }, review.started)
  assert.equal(end.phase, 'walkover')
  assert.equal(end.result, null)
  const sleep = advance(createGame('squad', 0, 101), 60_000, false)
  assert.equal(sleep.phase, 'walkover')
})

test('T1 · a late bid cannot extend again or settle twice, extensions cap at 14s', () => {
  const g = due(createGame('squad', 0, 301, 16, 1))
  const raised = raise(g, 60, 0, 9000)
  assert.equal(raised.deadline - g.started, 11000)
  // Suppress computer input for this clock-only fixture.
  const manual = { ...raised, botAt: null }
  const ended = raise(manual, 65, 1, 11000)
  assert.equal(ended.phase, 'flip')
  assert.deepEqual(ended.wallets, [40, 100])
  assert.equal(raise(ended, 65, 1, 1), ended)
  let extended = raise(manual, 65, 1, 10999)
  extended = raise(extended, 70, 0, 12400)
  extended = raise(extended, 75, 1, 13500)
  assert.equal(extended.deadline - g.started, 14000)
  assert.equal(raise(extended, 80, 0, 14000).phase, 'flip')
})

test('Illegal or repeated moves preserve the input and cannot change ownership', () => {
  const cue = createGame('squad', 0, 17, 16, 1)
  assert.equal(raise(cue, 5, 0, 1999), cue)
  const g = due(cue)
  const copy = structuredClone(g)
  for (const amount of [-5, 0, 2.5, 9, 101, 105, Infinity, NaN]) {
    assert.equal(raise(g, amount, 0, 100), g)
  }
  assert.equal(raise(g, 5, 1, 100), g)
  const raised = raise(g, 5, 0, 100)
  assert.equal(raise(raised, 5, 0, 100), raised)
  assert.equal(raise(raised, 5, 1, 150), raised)
  assert.deepEqual(g, copy)
})

test('Stat thresholds, rounding once, no clamp and reserve cap', () => {
  assert.deepEqual([0, 9, 10, 29, 30, 100].map(reserve), [0, 0, 1, 2, 3, 3])
  assert.equal(base({ ...card(0, 80), stats: [81, 81, 80, 80, 80] }), 81)
  assert.equal(base({ ...card(0, 80), stats: [81, 80, 80, 81, 80] }), 80)
  const results = battle({
    awards: [[card(0, 100), card(1, 90, 'Composure'), card(2, 90, 'Burst')],
      [card(3, 89), card(4, 89, 'Composure'), card(5, 85, 'Burst')]],
    wallets: [100, 100], paid: [[0, 0, 0], [0, 0, 0]],
  })
  assert.equal(results.clashes[0][0].total, 106)
  assert.equal(results.clashes[0][0].decisive, false)
  for (const [a, b] of results.clashes) {
    assert.equal(a.ability, 3)
    assert.equal(b.ability, 0)
  }
})

test('Seeded matches preserve ownership and wallet conservation across 16–20 slots', () => {
  for (let seed = 0; seed < 500; seed++) {
    const size = 16 + seed % 5
    const mode = seed % 2 ? 'squad' : 'duel'
    const game = createGame(mode, 0, seed, size)
    assert.deepEqual(game, createGame(mode, 0, seed, size))
    assert.ok(game.pairs.flat().every(c => c.id >= 0 && c.id < size))
    assert.ok(game.pairs.every(([a, b]) => Math.abs(base(a) - base(b)) <= 8))
    let g = due(game)
    let now = g.started
    for (let i = 0; i < 50 && g.phase !== 'finished'; i++) {
      if (g.phase === 'sealed' && !g.locks[0]) {
        now += 500
        g = lock(g, 0, seed % 4 ? 0 : 1, seed % 21 * 5)
      }
      else if (g.phase === 'open' && g.holder === 1) {
        const action = seed % 3 ? { type: 'raise' as const, amount: g.price + 5 } : { type: 'pass' as const }
        now += 300
        g = act(g, action, now)
      } else {
        now = Math.min(g.botAt ?? Infinity, g.deadline)
        g = advance(g, now)
      }
    }
    assert.equal(g.phase, 'finished')
    assert.equal(new Set(g.awards.flat().map(c => c.id)).size, game.pairs.length * 2)
    for (const seat of [0, 1] as const) {
      assert.equal(g.wallets[seat] + g.paid[seat].reduce((a, b) => a + b, 0), 100)
      assert.ok(g.wallets[seat] >= 0)
    }
  }
})
