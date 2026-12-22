import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fighters } from '../src/fighters.ts'
import type { Card } from '../src/game.ts'
import {
  advanceFight,
  createFight,
  fightInput,
  fightWinner,
  inputs,
  mirrorFight,
  type FightInput,
} from '../src/combat.ts'
import { skills } from '../src/moves.ts'

function card(id: number): Card {
  const fighter = fighters[id]
  return { id, rating: 88, stats: [...fighter.stats], ability: fighter.move }
}
const start = 5000
const pair = (a = 0, b = 1) => createFight([card(a)], [card(b)], start)

test('Only the 60 second window scores, damage first, then hits, then draw', () => {
  const f = pair()
  assert.equal(f.end, 65000)
  assert.equal(fightInput(f, 0, 'punch', start - 1), f)
  assert.equal(fightInput(f, 0, 'hack' as FightInput, start), f)
  assert.equal(advanceFight(f, start + 1, false), f)
  const edge = fightInput(f, 0, 'punch', f.end - 1)
  const final = advanceFight(edge, f.end + 10000, false)
  assert.equal(final.now, f.end)
  assert.equal(final.pending.length, 0)
  assert.equal(fightInput(final, 1, 'skill0', final.end), final)
  assert.equal(fightWinner(final), null)
  final.players[1].hits = 5
  assert.equal(fightWinner(final), 1)
  final.players[0].damage = 1
  assert.equal(fightWinner(final), 0)
})

test('Both players can trade punches and kicks, regardless of call order or character speed', () => {
  for (const input of ['punch', 'kick'] as const) {
    for (const a of [0, 1] as const) {
      const f = pair(3, 7)
      const one = fightInput(f, a, input, start)
      assert.equal(fightInput(one, a, 'skill0', start + 10), one)
      const both = fightInput(one, a === 1 ? 0 : 1, input, start)
      const final = advanceFight(both, start + 1100, false)
      assert.deepEqual(
        f.players.map((p) => p.hits),
        [0, 0],
      )
      assert.deepEqual(
        final.players.map((p) => p.hits),
        [1, 1],
      )
      assert.deepEqual(mirrorFight(mirrorFight(final)), final)
      assert.deepEqual(advanceFight(mirrorFight(both), start + 1100, false), mirrorFight(final))
    }
  }
  const f = pair(0, 0)
  const both = fightInput(fightInput(f, 0, 'punch', start), 1, 'punch', start)
  const final = advanceFight(both, start + 500, false)
  assert.equal(fightWinner(final), null)
  assert.equal(final.players[0].hits, 1)
})

test('A delayed punch can fall short after kick knockback while a simultaneous punch connects', () => {
  const kick = fightInput(pair(), 0, 'kick', start)
  for (const delay of [0, 200]) {
    const trade = fightInput(kick, 1, 'punch', start + delay)
    const final = advanceFight(trade, start + 1000, false)
    assert.deepEqual(final.players.map((p) => p.hits), [1, delay ? 0 : 1])
  }
})

test('A guard can intercept a committed punch, retreat causes a miss, a piercing strike bypasses guard', () => {
  const incoming = fightInput(pair(), 0, 'punch', start)
  for (const response of ['guard', 'retreat'] as const) {
    const f = advanceFight(fightInput(incoming, 1, response, start + 60), start + 500, false)
    assert.equal(f.players[0].damage, 0)
    assert.equal(f.events.at(-1)?.kind, response === 'guard' ? 'block' : 'miss')
  }
  const giant = fightInput(pair(), 0, 'skill2', start)
  const pierced = advanceFight(fightInput(giant, 1, 'guard', start), start + 750, false)
  assert.equal(pierced.players[0].hits, 1)
})

test('All 48 skill slots work, respect cooldowns and produce the declared hit count or form', () => {
  for (let id = 0; id < 16; id++) {
    assert.equal(new Set(skills(id).map((m) => m.name)).size, 3)
    for (const slot of [0, 1, 2] as const) {
      const input = ('skill' + slot) as FightInput
      const move = skills(id)[slot]
      const f = fightInput(pair(id), 0, input, start)
      const after = advanceFight(f, start + 1550, false)
      assert.equal(after.players[0].form, move.form ?? 0, move.name)
      assert.equal(after.players[0].hits, move.power ? (move.strikes ?? 1) : 0, move.name)
      assert.equal(fightInput(after, 0, input, start + 1550), after)
      const ready = advanceFight(after, start + 20000, false)
      assert.equal(ready.players[0].form, 0)
      assert.equal(ready.players[0].combo, 0)
      assert.equal(fightInput(ready, 0, input, start + 20000).sequence, ready.sequence + 1)
    }
  }
})

test('Infinity stops even guard-breaking attacks, Full Counter reflects ranged energy only, time stop expires', () => {
  const attack = (defender: number, attacker: number) => {
    const f = fightInput(pair(attacker, defender), 0, 'skill2', start)
    return advanceFight(fightInput(f, 1, 'skill0', start), start + 1500, false)
  }
  assert.equal(attack(4, 0).players[0].damage, 0)
  assert.equal(attack(13, 0).players[0].hits, 1)
  assert.deepEqual(
    attack(13, 4).players.map((p) => p.hits),
    [0, 1],
  )
  const frozen = advanceFight(fightInput(pair(10), 0, 'skill2', start), start + 1000, false)
  assert.equal(fightInput(frozen, 1, 'punch', start + 1000), frozen)
  assert.equal(fightInput(frozen, 1, 'punch', start + 2400).players[1].action, 'punch')
})

test('Tag rotates squad members with separate cooldowns, no stacking forms or resetting points', () => {
  const f = createFight([card(11), card(1)], [card(4)], start)
  const shifted = fightInput(f, 0, 'skill0', start)
  const tagged = fightInput(shifted, 0, 'tag', start + 1200)
  assert.equal(tagged.players[0].active, 1)
  assert.equal(tagged.players[0].form, 0)
  assert.equal(tagged.players[0].hits, 1)
  assert.equal(fightInput(tagged, 1, 'tag', start + 1200), tagged)
  const sage = fightInput(tagged, 0, 'skill0', start + 1800)
  const fox = fightInput(sage, 0, 'skill1', start + 2600)
  assert.equal(fox.players[0].form, 2)
  const back = fightInput(fox, 0, 'tag', start + 7000)
  assert.equal(back.players[0].ready.skill0, shifted.players[0].ready.skill0)
  assert.equal(f.players[0].bench[0][0], 0)
  const custom = createFight([{ ...card(11), custom: true }], [card(3)], start)
  assert.equal(fightInput(custom, 0, 'skill0', start).players[0].form, 0)
})

test('Suspension, JSON round-trip and short polls produce identical practice fights with bounded history', () => {
  for (let i = 0; i < 16; i++) {
    const f = pair(15 - i, i)
    const final = advanceFight(f, f.end, true)
    let step = JSON.parse(JSON.stringify(f))
    for (let t = start; t < f.end; t += 119) step = advanceFight(step, t, true)
    assert.deepEqual(advanceFight(step, f.end, true), final)
    assert.equal(fightWinner(final), 1)
    assert.ok(final.events.length <= 16)
    assert.ok(final.players[1].hits > 10)
    assert.deepEqual(final, JSON.parse(JSON.stringify(final)))
  }
})

test('A full human fight keeps players inside the arena without overlap or duplicate hits', () => {
  let f = createFight([card(2), card(10)], [card(13), card(1)], start)
  for (let i = 0; i <= 600; i++) {
    for (const s of [0, 1] as const) {
      f = fightInput(f, s, inputs[(i * (s + 2) + s) % inputs.length], start + i * 100)
      const [a, b] = f.players
      assert.ok(a.x >= -3 && b.x <= 3 && b.x - a.x >= 1.079)
      assert.ok(f.pending.length <= 10)
    }
  }
  assert.equal(f.now, f.end)
  assert.ok(f.players.every((p) => p.damage > 0))
})

test('Lunges start at the old position, make contact and alternate punches across the mirrored view', () => {
  const first = fightInput(pair(), 0, 'punch', start)
  const swing = first.events[0]
  assert.equal(swing.from, -1.4)
  assert.ok(swing.to - swing.x <= 1.1)
  assert.equal(mirrorFight(first).events[0].from, 1.4)
  const second = fightInput(first, 0, 'punch', start + 600)
  assert.equal(second.players[0].punches, 2)
})

test('CPU announces heavy attacks, commits through a guard and cancels its windup if frozen', () => {
  let f = pair()
  for (let i = 0; i < 60; i++) {
    f = advanceFight(createFight([card(0)], [card(1)], start + i), start + i + 1250, true)
    if (f.botPlan?.input === 'kick') break
  }
  const plan = f.botPlan!
  assert.equal(plan.input, 'kick')
  assert.ok(plan.at - plan.from >= 280 && plan.at - plan.from <= 470)
  const early = advanceFight(f, plan.at - 1, true)
  assert.equal(early.players[1].action, null)
  const defended = fightInput(early, 0, 'guard', plan.at - 1)
  const connected = advanceFight(defended, plan.at + 550, true)
  assert.equal(connected.events.at(-1)?.kind, 'block')
  assert.equal(connected.players[1].damage, 0)
  const frozen = structuredClone(f)
  frozen.players[1].frozenUntil = plan.at + 1000
  const stopped = advanceFight(frozen, plan.at + 999, true)
  assert.equal(stopped.botPlan, undefined)
  assert.equal(stopped.players[1].action, null)
})

test('No instant bot counter on seeing a fresh attack. Vary openers across rematches.', () => {
  const openers = new Set()
  for (let i = 0; i < 32; i++) {
    const f = createFight([card(0)], [card(4)], start + i)
    const incoming = fightInput(f, 0, 'skill1', f.botAt - 10)
    const decision = advanceFight(incoming, f.botAt, true)
    const response = decision.botPlan?.input ?? decision.players[1].action
    assert.ok(!['guard', 'retreat', 'skill0'].includes(response!))
    openers.add(response)
  }
  assert.ok(openers.size >= 3)
})

test('Practice AI leaves openings, punishes predictable rushes and remains beatable with a varied attack', () => {
  const results = (pattern: FightInput[], interval: number) => {
    let guards = 0,
      wins = 0,
      actions = 0
    for (let i = 0; i < 64; i++) {
      let f = createFight([card(Math.floor(i / 4))], [card(i % 16)], start + i * 37)
      const end = f.end
      for (let t = f.start, n = 0; t < end; t += interval, n++) {
        const seq = f.sequence
        f = advanceFight(f, t, true)
        if (pattern.length) f = fightInput(f, 0, pattern[n % pattern.length], t)
        for (const event of f.events) {
          if (event.id <= seq || event.kind !== 'cast' || event.seat !== 1) continue
          actions++
          if (event.input === 'guard') guards++
        }
      }
      const final = advanceFight(f, end, true)
      if (fightWinner(final) === 0) wins++
      assert.ok(final.players[1].hits > 0)
      assert.equal(final.botPlan, undefined)
    }
    return { guards, wins, actions }
  }
  const idle = results([], 500)
  const basic = results(['punch', 'kick'], 1000)
  const rush = results(['punch'], 100)
  const mixed = results(['punch', 'kick', 'skill1', 'punch', 'skill2', 'skill0'], 1100)
  assert.equal(idle.wins, 0)
  assert.ok(idle.actions / 64 < 40)
  assert.ok(rush.guards > basic.guards * 2)
  assert.ok(basic.wins > 5 && basic.wins < 59)
  assert.ok(mixed.wins > rush.wins)
})
