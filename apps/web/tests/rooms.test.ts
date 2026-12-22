import { memoryProfiles } from '../server/memoryProfiles.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { roomRequest, type Row, type Store } from '../server/rooms.ts'
import { mirrorFight } from '../src/combat.ts'

test('two authenticated seats, atomic bids, projected hands, retry and mirrored results', async () => {
  let now = 10000
  let row: Row | null = null
  const store: Store = {
    ...memoryProfiles(),
    async queue() {
      throw Error('Private rooms must bypass matchmaking')
    },
    async create(code, state) {
      return (row = { state, version: 1, now, expires: now + 600000 })
    },
    async read() {
      return row && { ...row, now }
    },
    async save(code, original, state, extend, before) {
      if (!row || row.version !== original.version || before <= now) return false
      row = { ...row, state, version: row.version + 1 }
      return true
    },
  }
  const a = 'a'.repeat(64),
    b = 'b'.repeat(64),
    c = 'c'.repeat(64)
  const { code } = await roomRequest({ op: 'create', mode: 'duel', token: a }, store)
  const call = (token: string, op = 'sync', extra = {}) => roomRequest({ op, code, token, ...extra }, store)
  const [guest, other] = await Promise.all([call(b, 'join'), call(c, 'join')])
  assert.equal(guest.game?.phase, 'cue')
  assert.match(other.error!, /full/i)
  assert.equal((await call(c)).game, undefined)
  assert.ok(!JSON.stringify(guest).includes('seed'))
  assert.equal(Object.keys(guest.game!.pairs[0][0]).join(','), 'id')
  now += 2100
  const bid = (token: string, turn: number, side: number, amount: number) =>
    call(token, 'move', { phase: 'open', round: 0, turn, action: { type: 'bid', side, amount } })
  await Promise.all([bid(a, 0, 1, 17), bid(b, 0, 0, 36)])
  assert.deepEqual((await call(a)).game?.bids, [
    { side: 1, amount: 17 },
    { side: 0, amount: 36 },
  ])
  await bid(b, 1, 1, 38)
  await bid(a, 1, 0, 11)
  const stale = await bid(a, 1, 1, 40)
  assert.ok(stale.message)
  assert.deepEqual(stale.game?.bids, [
    { side: 0, amount: 11 },
    { side: 1, amount: 38 },
  ])
  now += 16000
  const [left, right] = await Promise.all([call(a), call(b)])
  assert.deepEqual(left.game?.wallets, [89, 62])
  assert.deepEqual(right.game?.wallets, [62, 89])
  assert.equal(Object.keys(left.game!.awards[1][0]!).join(','), 'id')
  assert.equal(Object.keys(right.game!.awards[1][0]!).join(','), 'id')
  now += 13000
  const enter = await call(a)
  assert.equal(enter.game!.phase, 'fight')
  assert.equal(enter.game!.result, null)
  const hit = (token: string, input: string) =>
    call(token, 'move', { phase: 'fight', round: 0, turn: 2, action: { type: 'fight', input } })
  assert.equal((await hit(a, 'unknown')).turn, 2)
  const [punch, kick] = await Promise.all([hit(a, 'punch'), hit(b, 'kick')])
  assert.equal(punch.turn, 3)
  assert.equal(kick.turn, 3)
  now += 1000
  const after = (await call(a)).game!.fight!
  assert.deepEqual(
    after.players.map((p) => p.hits),
    [1, 1],
  )
  assert.deepEqual((await call(b)).game!.fight, mirrorFight(after))
  assert.ok((await hit(a, 'punch')).message)
  now += 60000
  const first = (await call(a)).game!,
    second = (await call(b)).game!
  assert.equal(first.phase, 'finished')
  assert.equal(first.result?.winner, 1)
  assert.equal(second.result?.winner, 0)
  assert.equal(first.result?.decidedBy, 'damage')
  assert.deepEqual(first.result?.totals, second.result?.totals.slice().reverse())
  assert.deepEqual(first.awards[0], second.awards[1])
  assert.deepEqual(first.awards[1], second.awards[0])
})
