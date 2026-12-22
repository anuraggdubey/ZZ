import { memoryProfiles } from '../server/memoryProfiles.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { memoryQueue } from '../server/memoryQueue.ts'
import { arenaRequest, roomRequest, type Row, type Store } from '../server/rooms.ts'

function setup() {
  let now = 10000
  const rooms = new Map<string, Row>()
  const queue = memoryQueue(rooms, () => now)
  const profiles = memoryProfiles()
  const store: Store = {
    ...profiles,
    queue,
    async create() {
      throw Error('Only public searches expected')
    },
    async read(code) {
      const row = rooms.get(code)
      return row && row.expires > now ? { ...row, now } : null
    },
    async save(code, original, state, extend, before) {
      if (rooms.get(code)?.version !== original.version || now >= before) return false
      profiles.settle(state)
      rooms.set(code, { ...original, state, version: original.version + 1 })
      return true
    },
  }
  const call = (ticket: string, player = ticket, op = 'find', mode = 'duel') =>
    roomRequest({ op, token: ticket.repeat(64), player: player.repeat(64), mode }, store)
  return { rooms, queue, call, store, step: (ms: number) => (now += ms) }
}

test('Quick Play reserves two real seats and starts a single shared game after confirmation', async () => {
  const { call, rooms, store } = setup()
  assert.deepEqual(await call('a'), { search: 'waiting' })
  assert.deepEqual(await call('b'), { search: 'connecting' })
  assert.deepEqual(await call('b'), { search: 'connecting' })
  assert.equal(rooms.size, 0)
  const [a, b] = await Promise.all([call('a'), call('b')])
  assert.ok(a.game && b.game)
  assert.equal(a.quick, true)
  assert.equal(rooms.size, 1)
  assert.equal(a.code, b.code)
  assert.deepEqual(a.game.pairs, b.game.pairs)
  assert.deepEqual(a.game.wallets, [100, 100])
  assert.equal(a.game.phase, 'cue')
  assert.equal(a.game.deadline - a.game.started, 3000)
  assert.ok(!JSON.stringify(a).includes('seed'))
  assert.equal((await call('b', 'b', 'cancel')).code, a.code)
  assert.ok((await roomRequest({ op: 'join', code: a.code, token: 'c'.repeat(64) }, store)).error)
  assert.equal((await call('c')).search, 'waiting')
})

test('Repeated searches, same-browser tabs and other modes never pair together', async () => {
  const { call, rooms } = setup()
  assert.equal((await call('a')).search, 'waiting')
  assert.equal((await call('a')).search, 'waiting')
  assert.equal((await call('b', 'a')).search, 'waiting')
  assert.equal((await call('c', 'c', 'find', 'squad')).search, 'waiting')
  assert.equal((await call('d')).search, 'connecting')
  assert.equal((await call('b', 'a')).search, 'waiting')
  const a = await call('a')
  assert.equal((await call('d')).code, a.code)
  assert.equal(rooms.size, 1)
})

test('Cancelling before a late heartbeat or while paired never revives a search', async () => {
  const { call, rooms } = setup()
  assert.equal((await call('c', 'c', 'cancel')).search, 'cancelled')
  assert.equal((await call('c')).search, 'cancelled')
  await call('a')
  await call('b')
  assert.equal((await call('b', 'b', 'cancel')).search, 'cancelled')
  assert.equal((await call('a')).search, 'waiting')
  assert.equal((await call('b')).search, 'cancelled')
  assert.equal(rooms.size, 0)
})

test('Lost heartbeat releases the survivor and lets another player take the seat', async () => {
  const { call, step, rooms } = setup()
  await call('a')
  step(4000)
  await call('b')
  step(4000)
  assert.equal((await call('b')).search, 'waiting')
  assert.equal(rooms.size, 0)
  assert.equal((await call('c')).search, 'connecting')
  assert.equal((await call('b')).quick, true)
  assert.equal((await call('a')).search, 'waiting')
})

test('Concurrent requests for multiple players create disjoint pairs, with retries idempotent', async () => {
  const { call, rooms } = setup()
  const tickets = '0123456789abcdef'.split('')
  await Promise.all(tickets.map((t) => call(t)))
  await Promise.all(tickets.flatMap((t) => [call(t), call(t)]))
  const codes = (await Promise.all(tickets.map((t) => call(t)))).map((x) => x.code)
  assert.equal(rooms.size, 8)
  for (const code of codes) {
    assert.ok(code)
    assert.equal(codes.filter((c) => c === code).length, 2)
  }
})

test('Invalid modes, credentials or player IDs cannot enter the queue', async () => {
  const { call, rooms } = setup()
  assert.ok((await call('x')).error)
  assert.ok((await call('a', 'x')).error)
  assert.ok((await call('a', 'a', 'find', 'unknown')).error)
  assert.equal(rooms.size, 0)
})

test('Public profiles bind to search credentials and results commit exactly once across seats', async () => {
  const { store, step, call } = setup()
  const player = 'c'.repeat(64)
  const edit = (name: string, avatar: number) =>
    arenaRequest({ op: 'profile', player, name, avatar, rating: 2000, wins: 99 }, store)
  assert.ok((await edit('<invalid>', 1)).error)
  assert.ok((await edit('Bravo', 16)).error)
  const saved = await edit('Bravo', 4)
  assert.equal(saved.me.rating, 1000)
  assert.equal(saved.me.wins, 0)
  assert.ok(!JSON.stringify(saved).includes(player))
  await call('a', 'c')
  await call('b', 'd')
  const { code } = await call('a', 'c')
  const move = (id: string, op: string, amount = 1) =>
    roomRequest(
      {
        op,
        code,
        token: id.repeat(64),
        phase: 'open',
        round: 0,
        turn: 0,
        action: { type: 'bid', side: 0, amount },
        player: 'f'.repeat(64),
      },
      store,
    )
  assert.equal((await move('b', 'sync')).players[1].name, 'Bravo')
  step(3100)
  await move('a', 'move', 25)
  await move('b', 'move', 39)
  await move('b', 'leave')
  const blocked = await roomRequest(
    {
      op: 'move',
      code,
      token: 'b'.repeat(64),
      turn: 1,
      phase: 'open',
      round: 0,
      action: { type: 'bid', side: 0, amount: 42 },
    },
    store,
  )
  assert.equal(blocked.game.bids[0].amount, 39)
  step(40000)
  const punch = (id: string) =>
    roomRequest(
      {
        op: 'move',
        code,
        token: id.repeat(64),
        turn: 1,
        phase: 'fight',
        round: 0,
        action: { type: 'fight', input: 'punch' },
      },
      store,
    )
  const absent = await punch('b')
  assert.equal(absent.game.phase, 'fight')
  assert.equal(absent.turn, 1)
  assert.equal(absent.game.fight.sequence, 0)
  const strike = await punch('a')
  assert.equal(strike.turn, 2)
  assert.equal(strike.game.fight.sequence, 1)
  assert.equal(strike.game.awards[0][0], null)
  assert.equal(strike.game.fight.players[0].team.length, 1)
  assert.equal(strike.changes, undefined)
  step(63000)
  const [a, b] = await Promise.all([move('a', 'sync'), move('b', 'sync')])
  assert.equal(a.game.phase, 'finished')
  assert.deepEqual(a.game.result.wins, [1, 0])
  assert.equal(a.game.result.winner, 0)
  assert.equal(b.game.result.winner, 1)
  assert.deepEqual(a.changes, [16, -16])
  assert.deepEqual(b.changes, [-16, 16])
  assert.equal(a.players[0].name, 'Bravo')
  assert.equal(b.players[0].rank, 2)
  await move('a', 'sync')
  const result = await arenaRequest({ op: 'standings', player }, store)
  assert.equal(result.me.wins, 1)
  assert.equal(result.me.losses, 0)
  assert.equal(result.me.rating, 1016)
  assert.equal(result.me.rank, 1)
  assert.deepEqual(
    result.leaders.map((p) => p.rating),
    [1016, 984],
  )
})
