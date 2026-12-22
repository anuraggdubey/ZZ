import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import type { Profile, Standings } from '../src/profiles.ts'
import type { Room } from './rooms.ts'

type Player = Omit<Profile, 'rank'>
const scored = (p: Player) => p.wins + p.losses + p.draws > 0

// Vite-only implementation. Browser credentials are map keys and never part
// of the public player record, including the snapshots saved to a room.
export function memoryProfiles() {
  const byKey = new Map<string, Player>()
  const byId = new Map<string, Player>()
  const names = new Set<string>()

  function ensure(key: string): Player {
    const existing = byKey.get(key)
    if (existing) return existing
    let name: string
    do {
      name = 'Ace_' + randomBytes(4).toString('hex').toUpperCase()
    } while (names.has(name.toLowerCase()))
    const player = {
      id: randomUUID(),
      name,
      avatar: randomInt(16),
      wins: 0,
      losses: 0,
      draws: 0,
      rating: 1000,
    }
    byKey.set(key, player)
    byId.set(player.id, player)
    names.add(name.toLowerCase())
    return player
  }

  function snapshot(player: Player): Profile {
    if (!scored(player)) return { ...player, rank: null }
    let rank = 1
    for (const other of byId.values()) {
      if (scored(other) && other.rating > player.rating) rank++
    }
    return { ...player, rank }
  }

  async function standings(
    key: string,
    edit?: { name: string; avatar: number },
  ): Promise<Standings | { error: string }> {
    const me = ensure(key)
    if (edit) {
      const prior = me.name.toLowerCase()
      const wanted = edit.name.toLowerCase()
      if (wanted !== prior && names.has(wanted)) return { error: 'That name is taken.' }
      names.delete(prior)
      names.add(wanted)
      me.name = edit.name
      me.avatar = edit.avatar
    }
    const leaders = Array.from(byId.values())
      .filter(scored)
      .sort((a, b) => b.rating - a.rating || a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
      .slice(0, 50)
      .map(snapshot)
    return { me: snapshot(me), leaders }
  }

  async function pair(a: string, b: string): Promise<[Profile, Profile]> {
    return [snapshot(ensure(a)), snapshot(ensure(b))]
  }

  // Only the successful room writer calls this. Resolve IDs again because
  // a concurrent match or rename may have changed a saved player snapshot.
  function settle(state: Room): void {
    if (!state.quick || !state.game?.result || !state.players || state.changes) return
    const a = byId.get(state.players[0].id)
    const b = byId.get(state.players[1].id)
    if (!a || !b || a === b) return

    const { winner } = state.game.result
    const outcome = winner === null ? 0.5 : winner === 0 ? 1 : 0
    const expected = 1 / (1 + 10 ** ((b.rating - a.rating) / 400))
    const delta = Math.floor(32 * (outcome - expected) + 0.5)
    a.rating += delta
    b.rating -= delta
    if (winner === null) {
      a.draws++
      b.draws++
    } else {
      const [victor, defeated] = winner === 0 ? [a, b] : [b, a]
      victor.wins++
      defeated.losses++
    }
    state.changes = [delta, 0 - delta]
    state.players = [snapshot(a), snapshot(b)]
  }

  return { standings, pair, settle }
}
