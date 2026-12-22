import test from 'node:test'
import assert from 'node:assert/strict'
import { memoryProfiles } from '../server/memoryProfiles.ts'
import type { Room } from '../server/rooms.ts'
import { battle, createGame, type Seat } from '../src/game.ts'
import type { Profile, Standings } from '../src/profiles.ts'

type Store = ReturnType<typeof memoryProfiles>

async function board(store: Store, key: string, name?: string, avatar = 0): Promise<Standings> {
  const value = await store.standings(key, name ? { name, avatar } : undefined)
  assert.ok(!('error' in value))
  return value
}

function match(players: [Profile, Profile], winner: Seat | null): Room {
  const game = createGame('duel', 0, 12, 16, 0, true)
  const [a, b] = game.pairs[0]
  // A tied fixture gives the two distinct fighters the same stats and ability.
  game.awards = [[winner === 1 ? null : a], [winner === 0 ? null : { ...a, id: b.id }]]
  game.paid = [[winner === 1 ? 0 : 5], [winner === 0 ? 0 : 5]]
  game.wallets = [100 - game.paid[0][0], 100 - game.paid[1][0]]
  game.played = [true, true]
  game.phase = 'finished'
  game.result = battle(game)
  assert.equal(game.result.winner, winner)
  return { mode: 'duel', host: 'a', guest: 'b', turns: [1, 1], quick: true, game, players }
}

test('Stable public profiles never expose private keys or mutable records', async () => {
  const store = memoryProfiles()
  const keys = ['a'.repeat(64), 'b'.repeat(64)] as const
  const [a, b] = await store.pair(...keys)
  for (const profile of [a, b]) {
    assert.match(profile.name, /^Ace_[0-9A-F]{8}$/)
    assert.match(profile.id, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
    assert.ok(Number.isInteger(profile.avatar) && profile.avatar >= 0 && profile.avatar <= 15)
    assert.equal(profile.rating, 1000)
    assert.equal(profile.rank, null)
  }
  assert.notEqual(a.id, b.id)
  assert.notEqual(a.name, b.name)
  assert.deepEqual(await board(store, keys[0]), { me: a, leaders: [] })
  a.rating = 7000
  b.wins = 123
  const state = match(await store.pair(...keys), 0)
  store.settle(state)
  const result = await board(store, keys[0])
  for (const key of keys) assert.ok(!JSON.stringify([result, state.players]).includes(key))
  assert.equal(result.me.rating, 1016)
  assert.equal(result.leaders[1].wins, 0)
  result.leaders[0].name = 'Replacement'
  assert.equal((await board(store, keys[0])).me.name, a.name)
})

test('Case-insensitive names are reserved until renamed, duplicate edits are atomic', async () => {
  const store = memoryProfiles()
  const first = await board(store, 'x', 'Spike', 15)
  const second = await board(store, 'y', 'Cloud', 7)
  const duplicate = await store.standings('y', { name: 'sPiKe', avatar: 12 })
  assert.ok('error' in duplicate)
  assert.deepEqual(await board(store, 'y'), second)
  const renamed = await board(store, 'x', 'SPIKE', 4)
  assert.deepEqual(renamed.me, { ...first.me, name: 'SPIKE', avatar: 4 })
  await board(store, 'x', 'Falcon')
  assert.equal((await board(store, 'y', 'Spike')).me.name, 'Spike')
})

test('Quick results settle once, use current ratings and preserve mid-match edits', async () => {
  const store = memoryProfiles()
  const first = match(await store.pair('a', 'b'), 0)
  const second = match(await store.pair('a', 'b'), 1)
  store.settle(first)
  store.settle(first)
  store.settle(structuredClone(first))
  assert.deepEqual(first.changes, [16, -16])
  assert.deepEqual(
    first.players?.map((p) => [p.wins, p.losses, p.rating, p.rank]),
    [
      [1, 0, 1016, 1],
      [0, 1, 984, 2],
    ],
  )
  await board(store, 'a', 'Blue', 11)
  store.settle(second)
  assert.deepEqual(second.changes, [-17, 17])
  assert.deepEqual(
    second.players?.map((p) => [p.wins, p.losses, p.rating, p.rank]),
    [
      [1, 1, 999, 2],
      [1, 1, 1001, 1],
    ],
  )
  assert.equal(second.players?.[0].name, 'Blue')
  assert.equal(second.players?.[0].avatar, 11)
  assert.equal(first.players?.[0].rating, 1016)
})

test('Friendly rooms, unfinished games, unknown and duplicate players leave standings untouched', async () => {
  const store = memoryProfiles()
  const valid = match(await store.pair('a', 'b'), 1)
  const missing = match(await store.pair('a', 'b'), 0)
  missing.players![1].id = 'unknown'
  const ignored: Room[] = [
    { ...valid, quick: false },
    { ...valid, players: undefined },
    { ...valid, game: createGame('duel', 0, 7) },
    missing,
    match(await store.pair('a', 'a'), 0),
  ]
  for (const state of ignored) {
    store.settle(state)
    assert.equal(state.changes, undefined)
  }
  assert.deepEqual((await board(store, 'a')).leaders, [])
})

test('Draws preserve total rating, include zero deltas and award tied ranks in name order', async () => {
  const store = memoryProfiles()
  await board(store, 'a', 'zulu')
  await board(store, 'b', 'Bravo')
  await board(store, 'c', 'Alpha')
  await board(store, 'd', 'echo')
  const tie = match(await store.pair('b', 'd'), null)
  store.settle(tie)
  store.settle(tie)
  assert.deepEqual(tie.changes, [0, 0])
  store.settle(match(await store.pair('a', 'c'), 0))
  const draw = match(await store.pair('a', 'c'), null)
  store.settle(draw)
  assert.deepEqual(draw.changes, [-1, 1])
  const { me, leaders } = await board(store, 'unplayed')
  assert.equal(me.rank, null)
  assert.deepEqual(
    leaders.map((p) => [p.name, p.rank, p.draws, p.rating]),
    [
      ['zulu', 1, 1, 1015],
      ['Bravo', 2, 1, 1000],
      ['echo', 2, 1, 1000],
      ['Alpha', 4, 1, 985],
    ],
  )
})

test('Leaderboard stops at 50 but ranks beyond the cutoff still count', async () => {
  const store = memoryProfiles()
  for (let i = 0; i < 51; i++) {
    const name = 'Hero' + String(i).padStart(2, '0')
    await board(store, name, name)
    store.settle(match(await store.pair(name, 'loser' + i), 0))
  }
  const { leaders, me } = await board(store, 'loser50')
  assert.equal(leaders.length, 50)
  assert.equal(leaders[49].name, 'Hero49')
  assert.ok(leaders.every((p) => p.rank === 1))
  assert.equal(me.rank, 52)
})
