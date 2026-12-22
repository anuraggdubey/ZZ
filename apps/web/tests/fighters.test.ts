import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fighters, activates, abilityText } from '../src/fighters.ts'
import { base, score, createGame, type Card } from '../src/game.ts'

function edition(id: number, shift = 0): Card {
  const f = fighters[id]
  const stats = f.stats.map((v) => v + shift)
  return { id, stats, rating: Math.round(stats.reduce((a, b) => a + b, 0) / 5), ability: f.move }
}

test('All 120 pairings and 25 edition combinations keep legal stats and reachable abilities', () => {
  assert.equal(fighters.length, 16)
  assert.equal(new Set(fighters.map((f) => f.move)).size, 16)
  const triggered = new Set(),
    missed = new Set()
  let pairs = 0
  for (let i = 0; i < 16; i++) {
    for (let j = i + 1; j < 16; j++) {
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          pairs++
          const left = edition(i, a),
            right = edition(j, b)
          assert.ok(Math.abs(base(left) - base(right)) <= 8)
          for (const [card, rival] of [
            [left, right],
            [right, left],
          ]) {
            assert.ok(card.stats.every((n) => n >= 1 && n <= 100))
            const hit = score(card, rival, 0)
            assert.equal(hit.total, base(card) + hit.ability)
            assert.ok(hit.ability === 0 || hit.ability === 3)
            assert.ok(abilityText(card.ability).length > 0)
            ;(hit.ability ? triggered : missed).add(card.ability)
          }
        }
    }
  }
  assert.equal(pairs, 3000)
  assert.equal(triggered.size, 16)
  assert.equal(missed.size, 16)
})

test('Signature thresholds, strict rival comparisons and reserve affect a clash', () => {
  const luffy = edition(0),
    naruto = edition(1)
  assert.equal(score(luffy, naruto, 0).total, 92)
  assert.equal(score(naruto, luffy, 0).total, 91)
  assert.equal(score(naruto, luffy, 30).total, 94)
  assert.equal(score(edition(0, -1), naruto, 0).ability, 0)
  assert.equal(activates('Rasenshuriken', naruto.stats, edition(0, 2).stats), false)
  assert.equal(score(edition(2), edition(5), 0).ability, 0)
  assert.equal(score(edition(2), naruto, 0).ability, 3)
})

test('Built-in moves follow the fighter across matches and imported portraits are generic', () => {
  const seen = new Set()
  for (let seed = 0; seed < 100; seed++) {
    for (const custom of [0, 3, 20]) {
      const g = createGame('squad', 0, seed, Math.max(custom, 16), undefined, custom)
      for (const card of g.pairs.flat()) {
        if (card.id < custom) assert.ok(['Burst', 'Guard', 'Composure'].includes(card.ability))
        else {
          const fighter = fighters[card.id]
          seen.add(card.id)
          assert.equal(card.ability, fighter.move)
          assert.ok(card.stats.every((n, i) => Math.abs(n - fighter.stats[i]) <= 2))
        }
      }
    }
  }
  assert.equal(seen.size, 16)
})
