import type { Profile, Standings } from '../src/profiles.ts'
import { mirrorFight, inputs } from '../src/combat.ts'
import { createHash, randomBytes, randomInt } from 'node:crypto'
import {
  act,
  advance,
  createGame,
  type Game,
  type Mode,
  type Seat,
  type Action,
  type Card,
} from '../src/game.ts'

export type Room = {
  mode: Mode
  host: string
  hostKey?: string
  guestKey?: string
  players?: [Profile, Profile]
  changes?: [number, number]
  left?: [boolean, boolean]
  guest?: string
  game?: Game
  quick?: boolean
  closed?: boolean
  turns: [number, number]
}
export type Row = { state: Room; version: number; now: number; expires: number }
export type Queue = (
  mode: Mode,
  ticket: string,
  player: string,
  cancel: boolean,
  code: string,
) => Promise<string>
export interface Store {
  queue: Queue
  standings(key: string, edit?: { name: string; avatar: number }): Promise<Standings | { error: string }>
  pair(a: string, b: string, quickCode?: string): Promise<[Profile, Profile]>
  create(code: string, state: Room): Promise<Row | null>
  read(code: string): Promise<Row | null>
  save(code: string, row: Row, state: Room, extend: boolean, before: number): Promise<boolean>
}
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode = () => Array.from(randomBytes(6), (n) => alphabet[n % 32]).join('')
const identity = (card: Card) => ({ id: card.id })

// A viewer always sees their own seat first. Keep the deal, RNG seed, seat
// credentials and unopened editions on the server. Never change the L/R order.
export function view(g: Game, seat: Seat) {
  const rival = seat === 0 ? 1 : 0
  const pair = <T>(p: [T, T]) => [p[seat], p[rival]]
  const r = g.result
  return {
    mode: g.mode,
    phase: g.phase,
    round: g.round,
    humanMatch: true,
    started: g.started,
    deadline: g.deadline,
    hardEnd: g.hardEnd,
    pairs: g.pairs.map((p, i) => (i === g.round ? p.map(identity) : [])),
    played: pair(g.played),
    bids: pair(g.bids),
    wallets: pair(g.wallets),
    paid: pair(g.paid),
    ready: pair(g.ready),
    fight: g.fight && (seat ? mirrorFight(g.fight) : g.fight),
    awards: [g.awards[seat], r ? g.awards[rival] : g.awards[rival].map((c) => c && identity(c))],
    result: r && {
      winner: r.winner === null ? null : r.winner === seat ? 0 : 1,
      decidedBy: r.decidedBy,
      mvp: r.mvp,
      wins: pair(r.wins),
      totals: pair(r.totals),
      bargain: pair(r.bargain),
      clashes: r.clashes.map(pair),
    },
  }
}

function playerKey(player: unknown) {
  return typeof player === 'string' && /^[a-f0-9]{64}$/.test(player)
    ? createHash('sha256').update(player).digest('hex')
    : undefined
}

export async function arenaRequest(data: Record<string, unknown>, store: Store) {
  if (data.op !== 'standings' && data.op !== 'profile') return roomRequest(data, store)
  const key = playerKey(data.player)
  if (!key) return { error: 'Invalid player.' }
  if (data.op === 'standings') return store.standings(key)
  const { name, avatar } = data
  if (typeof name !== 'string' || !/^[a-zA-Z0-9_]{3,14}$/.test(name))
    return { error: 'Use 3–14 letters, numbers or underscores.' }
  if (typeof avatar !== 'number' || !Number.isInteger(avatar) || avatar < 0 || avatar >= 16)
    return { error: 'Pick an avatar from the deck.' }
  return store.standings(key, { name, avatar })
}

export async function roomRequest(data: Record<string, unknown>, store: Store) {
  const { op, token, mode } = data
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return { error: 'Invalid seat.' }
  const digest = createHash('sha256').update(token).digest('hex')
  if (op === 'create' && (mode === 'duel' || mode === 'squad')) {
    for (let i = 0; i < 4; i++) {
      const code = newCode()
      const row = await store.create(code, {
        mode,
        host: digest,
        hostKey: playerKey(data.player) ?? digest,
        turns: [0, 0],
      })
      if (row) return { code, mode, now: row.now, expires: row.expires, version: 1, turn: 0, game: null }
    }
    return { error: 'Please try again.' }
  }
  let { code } = data
  if (op === 'find' || op === 'cancel') {
    const { player } = data
    if (
      (mode !== 'duel' && mode !== 'squad') ||
      typeof player !== 'string' ||
      !/^[a-f0-9]{64}$/.test(player)
    )
      return { error: 'Invalid search.' }
    const browser = createHash('sha256').update(player).digest('hex')
    const result = await store.queue(mode, digest, browser, op === 'cancel', newCode())
    if (result === 'waiting' || result === 'connecting' || result === 'cancelled') return { search: result }
    code = result
  }
  if (typeof code !== 'string' || !/^[A-HJ-NP-Z2-9]{6}$/.test(code))
    return { error: 'Check your six-character code.' }
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await store.read(code)
    if (!row || row.state.closed) return { error: 'Room closed or expired.' }
    const { state, now } = row
    const host = state.host === digest
    const seat = host ? 0 : 1
    const next = { ...state }
    let changed = false,
      message = '',
      extend = false,
      before = row.expires
    if (op === 'join' && !host && !state.guest) {
      next.guest = digest
      next.guestKey = playerKey(data.player) ?? digest
      next.game = createGame(state.mode, now, randomInt(2 ** 32), 16, 0, true)
      changed = extend = true
    } else if (!host && state.guest !== digest) {
      return { error: state.guest ? 'Room full. Both seats are taken.' : 'This seat is unavailable.' }
    }
    // Both tickets are bound atomically. Start only once, even if both
    // browsers receive the match on the same clock tick.
    if (next.quick && !next.game && next.guest) {
      next.game = createGame(state.mode, now, randomInt(2 ** 32), 16, 0, true)
      next.game.deadline = next.game.hardEnd = now + 3000
      changed = true
    }
    if (next.game && next.guest && !next.players && !state.game) {
      next.players = await store.pair(
        next.hostKey ?? next.host,
        next.guestKey ?? next.guest,
        next.quick ? code : undefined,
      )
    }
    if (next.game) {
      let g = advance(next.game, now)
      if (g !== next.game) changed = true
      if (op === 'move' && !next.left?.[seat]) {
        const a = data.action as Action
        if (data.turn !== state.turns[seat] || data.round !== g.round || data.phase !== g.phase) {
          message = 'The match has moved on.'
        } else if (
          a &&
          (a.type === 'bid' || a.type === 'ready' || (a.type === 'fight' && inputs.includes(a.input)))
        ) {
          const updated = act(g, a, now, seat)
          if (updated !== g) {
            before = g.deadline
            g = updated
            next.turns = [...state.turns]
            next.turns[seat]++
            changed = true
          } else if (a.type !== 'fight') message = 'Bid unavailable. Check the leader and your wallet.'
        }
      }
      next.game = g
    }
    if (op === 'leave' && !next.game?.result) {
      if (next.quick && next.game?.played.every(Boolean)) {
        const left: [boolean, boolean] = [...(next.left ?? [false, false])]
        left[seat] = true
        next.left = left
        // No legal actions remain once both players have left.
        if (left.every(Boolean)) next.game = advance(next.game, Number.MAX_SAFE_INTEGER)
      } else next.closed = true
      changed = true
    }
    if (changed && !(await store.save(code, row, next, extend, before))) continue
    return {
      code,
      mode: next.mode,
      quick: next.quick,
      players: next.players && [next.players[seat], next.players[1 - seat]],
      changes: next.changes && [next.changes[seat], next.changes[1 - seat]],
      now,
      expires: row.expires,
      version: row.version + Number(changed),
      turn: next.turns[seat],
      game: next.game ? view(next.game, seat) : null,
      message,
    }
  }
  return { error: 'Room busy. Please retry.' }
}
