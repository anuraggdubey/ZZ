import test from 'node:test'
import assert from 'node:assert/strict'
import { memoryQueue } from '../server/memoryQueue.ts'
import { roomRequest, type Row, type Store } from '../server/rooms.ts'

function setup() {
  let now = 10000
  const rooms = new Map<string, Row>()
  const queue = memoryQueue(rooms, () => now)
  const store: Store = {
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
