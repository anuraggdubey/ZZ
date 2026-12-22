import type { Card, Seat } from './game.ts'
import { skills, type Skill } from './moves.ts'

export const inputs: FightInput[] = [
  'punch',
  'kick',
  'guard',
  'advance',
  'retreat',
  'tag',
  'skill0',
  'skill1',
  'skill2',
]
export type FightInput =
  'punch' | 'kick' | 'guard' | 'advance' | 'retreat' | 'tag' | 'skill0' | 'skill1' | 'skill2'
type Pair<T> = [T, T]
export type FighterState = {
  team: Card[]
  active: number
  x: number
  damage: number
  hits: number
  punches: number
  combo: number
  lastHit: number
  form: number
  formUntil: number
  guardUntil: number
  hurtUntil: number
  frozenUntil: number
  action: FightInput | null
  since: number
  until: number
  ready: Record<FightInput, number>
  bench: number[][]
}
export type FightEvent = {
  id: number
  at: number
  landing: number
  seat: Seat
  target: Seat
  card: number
  input: FightInput
  kind: 'cast' | 'hit' | 'block' | 'miss'
  damage: number
  from: number
  x: number
  to: number
}
type Impact = { at: number; seat: Seat; input: FightInput; last: boolean }
export type Fight = {
  start: number
  end: number
  now: number
  players: Pair<FighterState>
  events: FightEvent[]
  sequence: number
  pending: Impact[]
  botAt: number
  botPlan?: { input: FightInput; from: number; at: number }
  decisions: number
}

const other = (s: Seat): Seat => (s === 0 ? 1 : 0)
const forward = (s: Seat) => (s === 0 ? 1 : -1)
const clamp = (x: number) => Math.max(-3, Math.min(3, x))
const active = (p: FighterState) => p.team[p.active]
const kit = (p: FighterState) => (active(p).custom ? 16 : active(p).id)
const separation = 1.08
const chainMs = 1650

function entrant(team: Card[], x: number): FighterState {
  if (!team.length) throw new RangeError('Each player needs a fighter')
  return {
    team,
    active: 0,
    x,
    damage: 0,
    hits: 0,
    punches: 0,
    combo: 0,
    lastHit: 0,
    form: 0,
    formUntil: 0,
    guardUntil: 0,
    hurtUntil: 0,
    frozenUntil: 0,
    action: null,
    since: 0,
    until: 0,
    ready: { punch: 0, kick: 0, guard: 0, advance: 0, retreat: 0, tag: 0, skill0: 0, skill1: 0, skill2: 0 },
    bench: team.map(() => [0, 0, 0]),
  }
}

export function createFight(team0: Card[], team1: Card[], start: number): Fight {
  return {
    start,
    end: start + 60000,
    now: start,
    players: [entrant(team0, -1.4), entrant(team1, 1.4)],
    events: [],
    sequence: 0,
    pending: [],
    botAt: start + 1250,
    decisions: 0,
  }
}

export function mirrorFight(f: Fight): Fight {
  const flip = (p: FighterState) => ({ ...p, x: -p.x })
  return {
    ...f,
    players: [flip(f.players[1]), flip(f.players[0])],
    events: f.events.map((e) => ({
      ...e,
      seat: other(e.seat),
      target: e.seat,
      from: -e.from,
      x: -e.x,
      to: -e.to,
    })),
    pending: f.pending.map((e) => ({ ...e, seat: other(e.seat) })),
  }
}

export function fightWinner(f: Fight): Seat | null {
  const [a, b] = f.players
  const difference = a.damage - b.damage || a.hits - b.hits
  return difference > 0 ? 0 : difference < 0 ? 1 : null
}

// Keep immutable snapshots cheap. Card and bench entries aren't mutated.
function writable(f: Fight): Fight {
  const copy = (p: FighterState) => ({ ...p, ready: { ...p.ready }, bench: p.bench.slice() })
  return {
    ...f,
    players: [copy(f.players[0]), copy(f.players[1])],
    pending: f.pending.slice(),
    events: f.events.slice(),
  }
}

type Move = Pick<
  Skill,
  | 'power'
  | 'duration'
  | 'cooldown'
  | 'range'
  | 'lunge'
  | 'strikes'
  | 'ranged'
  | 'pierce'
  | 'push'
  | 'freeze'
  | 'form'
  | 'formMs'
>
const basics: Record<Exclude<FightInput, 'skill0' | 'skill1' | 'skill2'>, Move> = {
  punch: { power: 9, duration: 460, cooldown: 0, range: 1.32, lunge: 1.78, push: 0.12 },
  kick: { power: 14, duration: 710, cooldown: 0, range: 1.52, lunge: 1.89, push: 0.4 },
  guard: { power: 0, duration: 790, cooldown: 1680, range: 0 },
  advance: { power: 0, duration: 310, cooldown: 0, range: 0, lunge: 1.85 },
  retreat: { power: 0, duration: 360, cooldown: 540, range: 0, lunge: -1.55 },
  tag: { power: 0, duration: 500, cooldown: 4400, range: 0 },
}
function move(p: FighterState, input: FightInput): Move {
  if (input === 'skill0' || input === 'skill1' || input === 'skill2') {
    return skills(kit(p))[Number(input[5])]
  }
  return basics[input]
}

function emit(
  f: Fight,
  seat: Seat,
  input: FightInput,
  kind: FightEvent['kind'],
  damage = 0,
  landing = f.now,
  from = f.players[seat].x,
) {
  const p = f.players[seat]
  const target = other(seat)
  f.events.push({
    id: ++f.sequence,
    at: f.now,
    landing,
    seat,
    target,
    card: kit(p),
    input,
    kind,
    damage,
    from,
    x: p.x,
    to: f.players[target].x,
  })
  if (f.events.length > 16) f.events.shift()
}

function can(p: FighterState, input: FightInput, at: number) {
  return at >= Math.max(p.until, p.frozenUntil, p.ready[input]) && (input !== 'tag' || p.team.length > 1)
}

function reach(p: FighterState) {
  const id = kit(p)
  if (id === 11 && p.form) return 0.88
  if ((id === 1 && p.form === 1) || (id === 13 && p.form === 2)) return 0.6
  return 0
}

function stride(p: FighterState, m: Move) {
  return (m.lunge ?? 0) * (kit(p) === 6 && p.form === 1 ? 1.5 : 1)
}

function protectedByForm(p: FighterState) {
  return p.form === 1 && [3, 4, 8, 12].includes(kit(p))
}

function cast(f: Fight, seat: Seat, input: FightInput) {
  const p = f.players[seat]
  const rival = f.players[other(seat)]
  const m = move(p, input)
  const id = kit(p)
  const { stats } = active(p)
  const now = f.now
  if (input === 'tag') {
    p.bench[p.active] = [p.ready.skill0, p.ready.skill1, p.ready.skill2]
    p.active = (p.active + 1) % p.team.length
    ;[p.ready.skill0, p.ready.skill1, p.ready.skill2] = p.bench[p.active]
    p.form = p.formUntil = 0
  }
  if (m.form) {
    p.form = m.form
    p.formUntil = now + (m.formMs ?? 0)
  }
  const rapid = (id === 1 && p.form === 2) || (id === 6 && p.form === 1)
  const speed = m.power && !m.form ? (1 - (stats[2] - 88) * 0.004) * (rapid ? 0.81 : 1) : 1
  const duration = Math.round(m.duration * speed)
  p.action = input
  if (input === 'punch') p.punches++
  p.since = now
  p.until = now + duration
  p.ready[input] = now + Math.max(duration, Math.round(m.cooldown * (1 - (stats[3] - 88) * 0.002)))
  if (input === 'guard') p.guardUntil = p.until

  const distance = Math.abs(rival.x - p.x)
  const from = p.x
  const lunge = stride(p, m)
  p.x = clamp(p.x + forward(seat) * Math.min(lunge, Math.max(0, distance - separation)))
  // Melee makes contact on the animation's extension frame. Bolts travel
  // after release, leaving time to defend even when far away.
  const landing = now + Math.round(duration * (m.ranged ? 0.56 + distance * 0.03 : 0.42))
  emit(f, seat, input, 'cast', 0, landing, from)
  if (!m.power) return
  const count = m.strikes ?? 1
  const interval = count > 1 ? Math.floor((now + duration * 0.93 - landing) / (count - 1)) : 0
  for (let i = 0; i < count; i++)
    f.pending.push({ seat, input, at: landing + interval * i, last: i === count - 1 })
  f.pending.sort((a, b) => a.at - b.at)
}

function hit(f: Fight, seat: Seat, input: FightInput, damage: number) {
  const src = f.players[seat]
  const dst = f.players[other(seat)]
  src.damage += damage
  src.hits++
  src.combo++
  src.lastHit = f.now
  dst.hurtUntil = f.now + 205
  emit(f, seat, input, 'hit', damage)
}

// All blows on this timestamp use the same pre-knockback positions.
// A connected blow never cancels an attack already in flight.
function impacts(f: Fight) {
  const distance = Math.abs(f.players[0].x - f.players[1].x)
  const recoil: Pair<number> = [0, 0]
  while (f.pending[0]?.at === f.now) {
    const { seat, input, last } = f.pending.shift()!
    const target = other(seat)
    const p = f.players[seat],
      r = f.players[target]
    const m = move(p, input)
    const id = kit(p),
      enemy = kit(r)
    const stats = active(p).stats,
      defense = active(r).stats
    if (distance > m.range + reach(p)) {
      emit(f, seat, input, 'miss')
      continue
    }
    const invulnerable = protectedByForm(r)
    const guarded = r.guardUntil > f.now && !m.pierce
    const reflect = enemy === 13 && r.form === 1 && m.ranged
    if (reflect || invulnerable || guarded) {
      emit(f, seat, input, 'block')
      if (reflect) hit(f, target, 'skill0', Math.round(m.power * 1.25))
      continue
    }
    const empowered = ((id === 1 || id === 8 || id === 13) && p.form === 2) || (id === 11 && p.form === 1)
    const armor =
      enemy === 11 && r.form === 2
        ? 0.55
        : (enemy === 1 && r.form === 1) || (enemy === 8 && r.form === 2)
          ? 0.76
          : 1
    const scale = 1 + (stats[0] - 90) * 0.006 - (defense[1] - 86) * 0.003 - (defense[4] - 87) * 0.003
    const chain = 1 + Math.min(5, p.combo) * 0.025
    hit(f, seat, input, Math.max(1, Math.round(m.power * scale * chain * armor * (empowered ? 1.28 : 1))))
    if (m.freeze) r.frozenUntil = f.now + m.freeze
    if (last) recoil[target] += m.push ?? 0.32
  }
  for (const s of [0, 1] as const) f.players[s].x = clamp(f.players[s].x - forward(s) * recoil[s])
}

const specialInputs: FightInput[] = ['skill0', 'skill1', 'skill2']

// Each decision uses a clock-seeded stream. Rematches vary, while the same
// fight always replays identically, independent of rendering or polling.
function botRandom(f: Fight) {
  let seed =
    Math.floor(f.start * 1000) ^
    Math.imul(++f.decisions, 0x9e3779b9) ^
    Math.imul(kit(f.players[1]) + 1, 0x45d9f3b)
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function predictRush(f: Fight) {
  const now = f.now
  const recent = f.events
    .filter((e) => e.seat === 0 && e.kind === 'cast' && e.at <= now - 220 && now - e.at < 2600)
    .slice(-3)
  return (
    recent.length >= 3 &&
    recent.every((e) => e.input === recent[0].input) &&
    ['punch', 'kick'].includes(recent[0].input)
  )
}

function chooseBotAction(f: Fight, random: () => number): FightInput | null {
  const [r, p] = f.players
  const now = f.now
  const distance = p.x - r.x
  const room = 3 - p.x
  const last = f.events
    .slice()
    .reverse()
    .find((e) => e.seat === 1 && e.kind === 'cast')
  const nextHit = f.pending.find((e) => e.seat === 0)
  const incoming = nextHit && now - r.since >= 220 ? move(r, nextHit.input) : null
  const available = (input: FightInput) => can(p, input, now)
  const defended = protectedByForm(r) && r.formUntil > now + 450
  const pressing = r.combo >= 3 && now - r.lastHit < 800
  const backingOff = p.damage > r.damage + 65
  const idle = now - Math.max(f.start, r.until) > 2500
  const inRange = (m: Move) => distance <= stride(p, m) + m.range + reach(p)
  const rush = predictRush(f)
  if (rush && !protectedByForm(p)) {
    if (available('guard') && distance < 2.9 && random() < 0.92) return 'guard'
    const counter = specialInputs.find(
      (input) => available(input) && move(p, input).form === 1 && [3, 4, 8, 12].includes(kit(p)),
    )
    if (counter && !p.form) return counter
    const offense = specialInputs.filter(
      (input) => available(input) && inRange(move(p, input)) && move(p, input).power,
    )
    if (offense.length) return offense[Math.floor(random() * offense.length)]
    if (distance < 2.9) return 'punch'
  }
  // React only after seeing a windup, and before actual contact.
  if (
    incoming &&
    distance <= incoming.range + reach(r) &&
    !protectedByForm(p) &&
    random() < (pressing ? 0.75 : 0.51)
  ) {
    const counter = specialInputs.find((input) => {
      const m = move(p, input)
      return (
        available(input) &&
        m.form === 1 &&
        ([3, 4, 8, 12].includes(kit(p)) || (kit(p) === 13 && incoming.ranged))
      )
    })
    if (counter && !p.form && random() < 0.66) return counter
    if (
      distance + Math.min(room, 1.55) > incoming.range + reach(r) &&
      available('retreat') &&
      (incoming.pierce || random() < 0.26)
    )
      return 'retreat'
    if (!incoming.pierce && available('guard')) return 'guard'
  }

  const choices: Array<[FightInput, number]> = []
  function add(input: FightInput, weight: number) {
    if (available(input)) choices.push([input, last?.input === input ? weight * 0.3 : weight])
  }
  if (distance > 3 || (!defended && distance > 2.6 && !p.combo)) add('advance', distance > 3 ? 85 : 17)
  if (room > 1 && distance < 2.1 && !protectedByForm(p) && (!r.action || now - r.since >= 220)) {
    add('retreat', defended || pressing ? 32 : backingOff ? 18 : 7)
  }
  if (now > f.start + 6500 && now > p.ready.tag + 4100 && !p.form) {
    const waiting = specialInputs.filter((input) => p.ready[input] > now).length
    add('tag', 5 + waiting * 6)
  }
  // Against repeated punches, predict the next swing once a pattern emerges.
  if (pressing && !r.action && distance < 2 && !protectedByForm(p)) add('guard', 26)
  if (!defended && r.guardUntil < now + 180) {
    if (inRange(basics.punch)) add('punch', p.combo ? 33 : 25)
    if (inRange(basics.kick)) add('kick', distance > 2 ? 32 : 21)
  }
  for (const input of specialInputs) {
    const m = move(p, input)
    if (m.form && p.form) continue
    if (m.form && !m.power) {
      const protective = m.form === 1 && [3, 4, 8, 12, 13].includes(kit(p))
      if (!protective) add(input, defended ? 27 : 10)
      else if (pressing && !r.action) add(input, 14)
      continue
    }
    if (defended || !inRange(m) || (!m.pierce && r.guardUntil > now + 520)) continue
    if (m.ranged && kit(r) === 13 && r.form === 1) continue
    const priority = m.pierce && r.guardUntil > now ? 40 : distance > 3 ? 26 : 16
    add(input, priority * (idle || backingOff ? 0.45 : 1))
  }
  let roll = random() * choices.reduce((total, [, weight]) => total + weight, 0)
  for (const [input, weight] of choices) {
    roll -= weight
    if (roll < 0) return input
  }
  return null
}

function think(f: Fight) {
  const [r, p] = f.players
  const now = f.now
  const random = botRandom(f)
  const planned = f.botPlan?.input
  delete f.botPlan
  if (p.frozenUntil > now || p.until > now) {
    f.botAt = Math.max(p.frozenUntil, p.until) + 240
    return
  }
  const choice = planned ?? chooseBotAction(f, random)
  if (!choice || !can(p, choice, now)) {
    f.botAt = now + 260
    return
  }
  const m = move(p, choice)
  if (!planned && (choice === 'kick' || (choice.startsWith('skill') && m.power))) {
    // Once announced, commit even if the player steps out of range or guards.
    f.botAt = now + 280 + Math.floor(random() * (predictRush(f) ? 50 : 190))
    f.botPlan = { input: choice, from: now, at: f.botAt }
    return
  }
  cast(f, 1, choice)
  const leading = p.damage - r.damage > 65
  const idle = now - Math.max(f.start, r.until) > 2500
  const followUp =
    predictRush(f) ||
    choice === 'guard' ||
    choice === 'advance' ||
    m.freeze ||
    (!leading && !idle && p.combo < 3 && random() < 0.32)
  // A short burst, then an opening for a response. Give a learner more
  // breathing room while ahead, without altering stats, damage or cooldowns.
  const pause = followUp ? 90 + random() * 160 : 450 + random() * 510 + (leading ? 280 : 0) + (idle ? 400 : 0)
  f.botAt = p.until + Math.round(pause)
}

function nextEvent(f: Fight, bot: boolean) {
  let next = Math.min(f.pending[0]?.at ?? Infinity, f.end, bot ? f.botAt : Infinity)
  for (const p of f.players) {
    if (p.form) next = Math.min(next, p.formUntil)
    if (p.combo) next = Math.min(next, p.lastHit + chainMs)
    if (p.action) next = Math.min(next, p.until)
  }
  return next
}

/** Event-driven, so tab suspension, live polling and fast rendering all
 * produce the same fight. Idle polls share the previous immutable snapshot. */
export function advanceFight(f: Fight, now: number, bot: boolean): Fight {
  if (!Number.isFinite(now) || now <= f.now || f.now >= f.end || nextEvent(f, bot) > now) return f
  const next = writable(f)
  while (next.now < next.end) {
    const at = nextEvent(next, bot)
    if (at > now) break
    next.now = Math.max(next.now, at)
    for (const p of next.players) {
      if (p.formUntil <= at) p.form = 0
      if (p.lastHit + chainMs <= at) p.combo = 0
      if (p.until <= at) p.action = null
    }
    if (at === next.end) {
      next.pending = []
      delete next.botPlan
      break
    }
    if (next.pending[0]?.at === at) impacts(next)
    if (bot && next.botAt === at) think(next)
  }
  return next
}

export function fightInput(f: Fight, seat: Seat, input: FightInput, now: number): Fight {
  if ((seat !== 0 && seat !== 1) || !inputs.includes(input) || !Number.isFinite(now) || now < f.now) return f
  // The game loop advances with the appropriate bot flag before calling this.
  const current = advanceFight(f, now, false)
  if (now >= current.end || !can(current.players[seat], input, now)) return current
  const next = writable(current)
  next.now = now
  cast(next, seat, input)
  return next
}
