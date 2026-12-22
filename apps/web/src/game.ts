import { activates, fighters, type Ability } from './fighters.ts'
import {
  advanceFight,
  createFight,
  fightInput,
  fightWinner,
  type Fight,
  type FightInput,
} from './combat.ts'

/** Pure match state for the practice clock and live room server. Never send
 * the seed, future pairs or unrevealed rival stats in a public projection. */
export type Mode = 'squad' | 'duel'
export type Seat = 0 | 1
type Pair<T> = [T, T]
export type Phase = 'cue' | 'open' | 'flip' | 'review' | 'fight' | 'finished' | 'walkover'
export type Bid = { side: Seat; amount: number }
export type Action = ({ type: 'bid' } & Bid) | { type: 'ready' } | { type: 'fight'; input: FightInput }
export type Card = {
  id: number
  custom?: boolean
  stats: number[]
  ability: Ability
  rating: number
}
export type Score = {
  base: number
  reserve: number
  ability: number
  total: number
  decisive: boolean
}
export type Result = {
  winner: Seat | null
  decidedBy: 'wins' | 'points' | 'coins' | 'draw' | 'damage' | 'hits'
  wins: Pair<number>
  totals: Pair<number>
  clashes: Pair<Score>[]
  mvp: number | null
  bargain: Pair<number | null>
}
export type Game = {
  mode: Mode
  seed: number
  phase: Phase
  round: number
  pairs: Pair<Card>[]
  wallets: Pair<number>
  awards: Pair<(Card | null)[]>
  paid: Pair<number[]>
  humanMatch: boolean
  bids: Pair<Bid | null>
  played: Pair<boolean>
  ready: Pair<boolean>
  fight?: Fight
  started: number
  deadline: number
  hardEnd: number
  botAt: number | null
  result: Result | null
}

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0)
const both = <T>(fn: (seat: Seat) => T): Pair<T> => [fn(0), fn(1)]

/** Keep one coin for each auction still to come. */
export function maxBid(g: Game, seat: Seat = 0): number {
  return g.wallets[seat] - (g.pairs.length - g.round - 1)
}

/** Switching fighters releases a bid, so a previously outbid player can regain the lead. */
export function leading(g: Game, side: Seat): Seat | null {
  const [a, b] = g.bids
  if (a?.side !== side) return b?.side === side ? 1 : null
  return b?.side === side && b.amount > a.amount ? 1 : 0
}

// A deterministic generator for local deals. Separate streams keep bot decisions
// independent of how many draws are needed for the pack.
function random(seed: number) {
  return (limit: number) => {
    seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return Math.floor((((x ^ (x >>> 14)) >>> 0) / 4294967296) * limit)
  }
}

// Only locally imported portraits use the generic stat and ability pool.
const profiles = [
  [90, 84, 95, 81, 82],
  [84, 94, 81, 87, 90],
  [83, 88, 83, 95, 89],
  [95, 82, 82, 89, 84],
  [88, 86, 85, 89, 91],
  [82, 90, 93, 88, 84],
]
const abilities = ['Burst', 'Guard', 'Composure'] as const

function deal(seed: number, size: number, count: number, customCount: number): Pair<Card>[] {
  const draw = random(seed)
  const ids = Array.from({ length: size }, (_, id) => id)
  return Array.from({ length: count }, () =>
    both(() => {
      const [id] = ids.splice(draw(ids.length), 1)
      const fighter = id < customCount ? undefined : fighters[id]
      // Base profiles round to 86–90. ±2 preserves the eight-point pairing limit.
      const shift = draw(5) - 2
      const stats = (fighter?.stats ?? profiles[id % profiles.length]).map((value) => value + shift)
      const rating = Math.round(stats.reduce((a, b) => a + b) / 5)
      return {
        id,
        ...(!fighter && { custom: true }),
        stats,
        rating,
        ability: fighter?.move ?? abilities[draw(abilities.length)],
      }
    }),
  )
}

export function createGame(
  mode: Mode,
  now: number,
  seed: number,
  size = 16,
  customCount = 0,
  humanMatch = false,
): Game {
  if (!Number.isInteger(size) || size < 16 || size > 20) throw new RangeError('Use 16–20 cards')
  return {
    mode,
    seed,
    phase: 'cue',
    round: 0,
    pairs: deal(seed, size, mode === 'duel' ? 1 : 3, customCount),
    wallets: [100, 100],
    awards: [[], []],
    paid: [[], []],
    humanMatch,
    bids: [null, null],
    played: [false, false],
    ready: [false, !humanMatch],
    started: now,
    deadline: now + 2000,
    hardEnd: now + 2000,
    botAt: null,
    result: null,
  }
}

export function reserve(wallet: number) {
  return Math.min(3, Math.floor(wallet / 10))
}

export function base(card: Card) {
  const [power, defence, speed, iq, durability] = card.stats
  return Math.floor((30 * power + 20 * defence + 20 * speed + 15 * iq + 15 * durability + 50) / 100)
}

export function score(card: Card | null, rival: Card | null, wallet: number): Score {
  if (!card) return { base: 0, ability: 0, reserve: 0, total: 0, decisive: false }
  const earned = rival && activates(card.ability, card.stats, rival.stats)
  const ability = earned ? 3 : 0
  const points = base(card)
  const bonus = reserve(wallet)
  return { base: points, ability, reserve: bonus, total: points + ability + bonus, decisive: false }
}

export function battle({ awards, paid, wallets }: Pick<Game, 'awards' | 'paid' | 'wallets'>): Result {
  const wins: Pair<number> = [0, 0]
  const totals: Pair<number> = [0, 0]
  const bargain: Pair<number | null> = [null, null]
  const clashes = awards[0].map((_, i) => {
    const scores = both((s) => score(awards[s][i], awards[other(s)][i], wallets[s]))
    for (const seat of [0, 1] as const) {
      const sc = scores[seat]
      const margin = sc.total - scores[other(seat)].total
      sc.decisive = Math.sign(margin) !== Math.sign(margin - sc.ability)
      totals[seat] += sc.total
      if (margin > 0) wins[seat]++
      if (!awards[seat][i]) continue
      const prior = bargain[seat]
      if (
        prior === null ||
        paid[seat][i] < paid[seat][prior] ||
        (paid[seat][i] === paid[seat][prior] && sc.base > base(awards[seat][prior]!))
      ) {
        bargain[seat] = i
      }
    }
    return scores
  })
  const criteria = { wins, points: totals, coins: wallets }
  const keys = ['wins', 'points', 'coins'] as const
  const decidedBy = keys.find((key) => criteria[key][0] !== criteria[key][1]) ?? 'draw'
  const winner = decidedBy === 'draw' ? null : criteria[decidedBy][0] > criteria[decidedBy][1] ? 0 : 1
  let mvp: number | null = null
  if (winner !== null) {
    const margins = clashes.map((pair) => pair[winner].total - pair[other(winner)].total)
    const best = Math.max(...margins)
    if (best > 0) mvp = margins.indexOf(best)
  }
  return { winner, decidedBy, wins, totals, clashes, mvp, bargain }
}

function enter(g: Game, phase: Phase, now: number, duration = 0): Game {
  return { ...g, phase, started: now, deadline: now + duration, hardEnd: now + duration, botAt: null }
}

function settle(g: Game, now: number): Game {
  const won = both((s) => {
    const bid = g.bids[s]
    return bid && leading(g, bid.side) === s ? bid : null
  })
  const paid = both((s) => won[s]?.amount ?? 0)
  return {
    ...enter(g, 'flip', now, 2500),
    wallets: both((s) => g.wallets[s] - paid[s]),
    paid: both((s) => [...g.paid[s], paid[s]]),
    awards: both((s) => {
      const bid = won[s]
      return [...g.awards[s], bid ? g.pairs[g.round][bid.side] : null]
    }),
  }
}

function open(g: Game, round: number, now: number): Game {
  return {
    ...enter(g, 'open', now, 16000),
    round,
    bids: [null, null],
    hardEnd: now + 24000,
    botAt: g.humanMatch ? null : now + 3000,
  }
}

// A contested auction can leave one bidder without a team. The unclaimed
// fighter from their last contested pair becomes a weaker stand-in. Never
// grant an award, take coins, or turn a no-bid walkover into a fight.
export function lineup(g: Game, seat: Seat): Card[] {
  const team = g.awards[seat].filter((c): c is Card => !!c)
  if (team.length || !g.played.every(Boolean)) return team
  for (let i = g.pairs.length - 1; i >= 0; i--) {
    const won = g.awards[other(seat)][i]
    const spare = won && g.pairs[i].find((c) => c.id !== won.id)
    if (spare) return [{ ...spare, rating: spare.rating - 10, stats: spare.stats.map((n) => n - 10) }]
  }
  return []
}

function beginFight(g: Game, now: number): Game {
  if (!g.played.every(Boolean)) return enter(g, 'walkover', now)
  const fight = createFight(lineup(g, 0), lineup(g, 1), now + 3000)
  return { ...enter(g, 'fight', now, fight.end - now), fight }
}

// Local training enters the same simulator directly, without an auction.
export function sparring(you: number, rival: number, now: number): Game {
  const g = createGame('duel', now, 0)
  const cards = both((s) => {
    const id = s ? rival : you
    const fighter = fighters[id]
    const stats = [...fighter.stats]
    return {
      id,
      stats,
      rating: Math.round(stats.reduce((sum, n) => sum + n, 0) / 5),
      ability: fighter.move,
    }
  })
  return beginFight(
    { ...g, pairs: [cards], played: [true, true], awards: [[cards[0]], [cards[1]]], paid: [[0], [0]] },
    now,
  )
}

function finishFight(g: Game, now: number): Game {
  const fight = advanceFight(g.fight!, now, !g.humanMatch)
  const totals = both((s) => fight.players[s].damage)
  const hits = both((s) => fight.players[s].hits)
  const winner = fightWinner(fight)
  return {
    ...enter(g, 'finished', now),
    fight,
    result: {
      winner,
      totals,
      wins: hits,
      decidedBy: winner === null ? 'draw' : totals[0] !== totals[1] ? 'damage' : 'hits',
      clashes: [],
      mvp: null,
      bargain: [null, null],
    },
  }
}

// Practice strategy uses only the public bid, a seeded preference and the bot's budget.
function botMove(g: Game): Bid {
  const strategy = random(g.seed ^ 0xca5e ^ (g.round << 12))
  const budget = maxBid(g, 1)
  const ceiling = Math.min(budget, g.mode === 'duel' ? 46 + strategy(39) : 23 + strategy(19))
  const rival = g.bids[0]
  if (rival && rival.amount < ceiling) {
    return { side: rival.side, amount: Math.min(ceiling, rival.amount + 1 + strategy(9)) }
  }
  const side = rival ? other(rival.side) : strategy(2) === 0 ? 0 : 1
  return { side, amount: Math.min(budget, 4 + strategy(13)) }
}

function placeBid(g: Game, { side, amount }: Bid, now: number, seat: Seat): Game {
  if (side !== 0 && side !== 1) return g
  if (!Number.isInteger(amount) || amount < 1 || amount > maxBid(g, seat)) return g
  const leader = leading(g, side)
  if (leader !== null && amount <= g.bids[leader]!.amount) return g

  const next: Game = {
    ...g,
    bids: both((s) => (s === seat ? { side, amount } : g.bids[s])),
    played: both((s) => s === seat || g.played[s]),
    deadline: Math.min(g.hardEnd, Math.max(g.deadline, now + 4000)),
    botAt: null,
  }
  if (!g.humanMatch && seat === 0 && (!g.bids[1] || g.bids[1].side === side)) {
    next.botAt = now + 1500 + random(g.seed ^ g.round ^ amount)(501)
  }
  return next
}

function expire(g: Game): Game {
  const now = g.deadline
  switch (g.phase) {
    case 'cue':
      return open(g, 0, now)
    case 'open':
      return settle(g, now)
    case 'flip':
      return g.round + 1 < g.pairs.length ? open(g, g.round + 1, now) : enter(g, 'review', now, 3000)
    case 'review':
      return beginFight(g, now)
    case 'fight':
      return finishFight(g, now)
    default:
      return g
  }
}

/** Process elapsed deadlines in order, including when resuming a sleeping tab.
 * A bid at the exact close is too late. */
export function advance(game: Game, now: number): Game {
  let g = game
  while (g.phase !== 'finished' && g.phase !== 'walkover') {
    if (g.botAt !== null && g.botAt < g.deadline && g.botAt <= now) {
      const at = g.botAt
      g = placeBid({ ...g, botAt: null }, botMove(g), at, 1)
    } else if (g.deadline <= now) {
      g = expire(g)
    } else if (g.phase === 'fight' && g.fight) {
      const fight = advanceFight(g.fight, now, !g.humanMatch)
      return fight === g.fight ? g : { ...g, fight }
    } else {
      break
    }
  }
  return g
}

export function act(game: Game, action: Action, now: number, seat: Seat = 0): Game {
  if (now < game.started || (seat !== 0 && seat !== 1)) return game
  const g = advance(game, now)
  // Never carry an expired command over into the next auction.
  if (g.phase !== game.phase || g.round !== game.round) return g
  if (g.phase === 'open' && action.type === 'bid') return placeBid(g, action, now, seat)
  if (g.phase === 'review' && action.type === 'ready' && !g.ready[seat]) {
    const ready = both((s) => s === seat || g.ready[s])
    const next = { ...g, ready }
    return ready.every(Boolean) ? beginFight(next, now) : next
  }
  if (g.phase === 'fight' && action.type === 'fight' && g.fight && now >= g.fight.start) {
    const fight = fightInput(g.fight, seat, action.input, now)
    return fight === g.fight ? g : { ...g, fight }
  }
  return g
}
