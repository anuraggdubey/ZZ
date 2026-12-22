import { activates, fighters, type Ability } from './fighters.ts'

/** Browser-only simulation. The caller supplies a monotonic timeline and a seed.
 * This object contains both seats' cards and must never be a multiplayer DTO. */
export type Mode = 'squad' | 'duel'
export type Seat = 0 | 1
type Pair<T> = [T, T]
export type Phase = 'cue' | 'open' | 'sealed' | 'flip' | 'review' | 'reveal' | 'finished' | 'walkover'
export type Bid = { side: Seat; amount: number }
export type Action =
  | { type: 'raise'; amount: number }
  | { type: 'pass' | 'ready' | 'skip' }
  | ({ type: 'lock' } & Bid)
export type Card = {
  id: number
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
  decidedBy: 'wins' | 'points' | 'coins' | 'draw'
  wins: Pair<number>
  totals: Pair<number>
  clashes: Pair<Score>[]
  mvp: number | null
  bargain: Pair<number>
}
export type Game = {
  mode: Mode
  seed: number
  phase: Phase
  round: number
  pairs: Pair<Card>[]
  wallets: Pair<number>
  awards: Pair<Card[]>
  paid: Pair<number[]>
  first: Seat
  holder: Seat
  price: number
  started: number
  deadline: number
  hardEnd: number
  botAt: number | null
  locks: Pair<Bid | null>
  participated: boolean
  viewed: boolean
  result: Result | null
}

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0)
const both = <T>(fn: (seat: Seat) => T): Pair<T> => [fn(0), fn(1)]
const validAmount = (n: number, wallet: number) =>
  Number.isInteger(n) && n >= 0 && n <= wallet && n % 5 === 0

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
      return { id, stats, rating, ability: fighter?.move ?? abilities[draw(abilities.length)] }
    }),
  )
}

export function createGame(
  mode: Mode,
  now: number,
  seed: number,
  size = 16,
  first?: Seat,
  customCount = 0,
): Game {
  if (!Number.isInteger(size) || size < 16 || size > 20) throw new RangeError('Use 16–20 cards')
  const holder = first ?? (random(seed ^ 0x35ac)(2) === 0 ? 0 : 1)
  return {
    mode,
    seed,
    phase: 'cue',
    round: 0,
    pairs: deal(seed, size, mode === 'duel' ? 1 : 3, customCount),
    wallets: [100, 100],
    awards: [[], []],
    paid: [[], []],
    first: holder,
    holder,
    price: 0,
    started: now,
    deadline: now + 2000,
    hardEnd: now + 2000,
    botAt: null,
    locks: [null, null],
    participated: false,
    viewed: false,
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

export function score(card: Card, rival: Card, wallet: number): Score {
  const earned = activates(card.ability, card.stats, rival.stats)
  const ability = earned ? 3 : 0
  const points = base(card)
  const bonus = reserve(wallet)
  return { base: points, ability, reserve: bonus, total: points + ability + bonus, decisive: false }
}

export function battle({ awards, paid, wallets }: Pick<Game, 'awards' | 'paid' | 'wallets'>): Result {
  const wins: Pair<number> = [0, 0]
  const totals: Pair<number> = [0, 0]
  const bargain: Pair<number> = [0, 0]
  const clashes = awards[0].map((_, i) => {
    const scores = both((s) => score(awards[s][i], awards[other(s)][i], wallets[s]))
    for (const seat of [0, 1] as const) {
      const sc = scores[seat]
      const margin = sc.total - scores[other(seat)].total
      sc.decisive = Math.sign(margin) !== Math.sign(margin - sc.ability)
      totals[seat] += sc.total
      if (margin > 0) wins[seat]++
      const prior = bargain[seat]
      const priceDiff = paid[seat][i] - paid[seat][prior]
      if (priceDiff < 0 || (priceDiff === 0 && sc.base > base(awards[seat][prior]))) bargain[seat] = i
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

function settle(g: Game, now: number, payer = g.holder): Game {
  const paid = both((s) => (s === payer ? g.price : 0))
  // A visible opening holder who never got a turn still participated.
  const noTurn = g.mode === 'squad' && g.holder === 0 && g.price === 0
  return {
    ...enter(g, 'flip', now, 2000),
    participated: g.participated || (noTurn && g.viewed),
    wallets: both((s) => g.wallets[s] - paid[s]),
    paid: both((s) => [...g.paid[s], paid[s]]),
    awards: both((s) => [...g.awards[s], g.pairs[g.round][s === g.holder ? 0 : 1]]),
  }
}

function resolveDuel(g: Game, now: number): Game {
  const locks = both((s) => g.locks[s] ?? { side: s === 0 ? g.first : other(g.first), amount: 0 })
  const [a, b] = locks
  if (a.side !== b.side) return settle({ ...g, locks, holder: a.side, price: 0 }, now)
  const priority = a.side === 0 ? g.first : other(g.first)
  const winner = a.amount === b.amount ? priority : a.amount > b.amount ? 0 : 1
  // Holder always refers to the left side. In Duel the payer can win either.
  const holder = a.side === 0 ? winner : other(winner)
  return settle({ ...g, locks, holder, price: locks[winner].amount }, now, winner)
}

// The bot's budget and reaction speed depend only on its strategy seed,
// auction number, public price, and its own wallet.
function botTime(g: Game, now: number) {
  return now + 1600 + random(g.seed ^ 0xa920 ^ (g.round << 8) ^ g.price)(601)
}

function botMove({ seed, mode, round, wallets, price }: Game): Action {
  const strategy = random(seed ^ 0xca5e ^ (round << 12))
  if (mode === 'duel') {
    return { type: 'lock', side: strategy(2) === 0 ? 0 : 1, amount: (strategy(15) + 3) * 5 }
  }
  const ceiling = Math.min(wallets[1], strategy(11) * 5)
  if (price >= ceiling) return { type: 'pass' }
  return { type: 'raise', amount: Math.min(ceiling, price + 5 * (strategy(3) + 1)) }
}

function open(g: Game, round: number, now: number): Game {
  const duel = g.mode === 'duel'
  const holder = round % 2 ? other(g.first) : g.first
  const next = { ...enter(g, duel ? 'sealed' : 'open', now, 10000), round, holder, price: 0, viewed: false }
  if (!duel && !next.wallets[other(holder)]) return settle(next, now)
  return {
    ...next,
    hardEnd: now + (duel ? 10000 : 14000),
    botAt: duel || holder === 0 ? botTime(next, now) : null,
  }
}

function reveal(g: Game, now: number): Game {
  if (!g.participated) return enter(g, 'walkover', now)
  return { ...enter(g, 'reveal', now, 7000), result: battle(g) }
}

function move(g: Game, action: Action, now: number, seat: Seat): Game {
  const participated = g.participated || seat === 0
  if (g.phase === 'sealed' && action.type === 'lock' && g.locks[seat] === null) {
    const { side, amount } = action
    if ((side !== 0 && side !== 1) || !validAmount(amount, g.wallets[seat])) return g
    const locks = both((s) => (s === seat ? { side, amount } : g.locks[s]))
    const next = { ...g, locks, participated, botAt: seat === 1 ? null : g.botAt }
    return locks[0] && locks[1] ? resolveDuel(next, now) : next
  }
  if (g.phase === 'open' && seat !== g.holder) {
    if (action.type === 'pass') return settle({ ...g, participated }, now)
    if (action.type !== 'raise' || !validAmount(action.amount, g.wallets[seat]) || action.amount <= g.price)
      return g
    const deadline = Math.min(g.hardEnd, Math.max(g.deadline, now + 2000))
    const next = { ...g, holder: seat, price: action.amount, deadline, participated }
    if (g.wallets[other(seat)] < action.amount + 5) return settle(next, now)
    return { ...next, botAt: seat === 0 ? botTime(next, now) : null }
  }
  if (g.phase === 'review' && action.type === 'ready') return reveal(g, now)
  if (g.phase === 'reveal' && action.type === 'skip') return enter(g, 'finished', now)
  return g
}

function expire(g: Game): Game {
  const now = g.deadline
  switch (g.phase) {
    case 'cue':
      return open(g, 0, now)
    case 'open':
      return settle(g, now)
    case 'sealed':
      return resolveDuel(g, now)
    case 'flip':
      return g.round + 1 < g.pairs.length ? open(g, g.round + 1, now) : enter(g, 'review', now, 3000)
    case 'review':
      return reveal(g, now)
    case 'reveal':
      return enter(g, 'finished', now)
    default:
      return g
  }
}

/** Process missed events in clock order. At exact equality timeout wins. */
export function advance(game: Game, now: number, visible = true): Game {
  let g = game
  while (g.phase !== 'finished' && g.phase !== 'walkover') {
    const robot = g.botAt !== null && g.botAt < g.deadline
    const due = robot ? g.botAt! : g.deadline
    if (now < due) break
    g = robot ? move(g, botMove(g), due, 1) : expire(g)
  }
  if (visible && !g.viewed && g.phase === 'open' && g.holder === 0 && !g.price && now >= g.started + 1000) {
    return { ...g, viewed: true }
  }
  return g
}

export function act(game: Game, action: Action, now: number, seat: Seat = 0): Game {
  if (now < game.started) return game
  const g = advance(game, now)
  // An expired command must never become a bid on another round or turn.
  if (g.phase !== game.phase || g.round !== game.round || g.holder !== game.holder) return g
  return move(g, action, now, seat)
}
