import type { Profile, Standings } from './profiles'
import type { Game, Mode } from './game'
export type Credentials = { code: string; token: string }
export type Live = {
  code: string
  mode: Mode
  turn: number
  version: number
  expires: number
  now: number
  offset: number
  game: Game | null
  quick?: boolean
  players?: [Profile, Profile]
  changes?: [number, number]
  message?: string
}
export type Session = Credentials & { initial: Live }
const key = 'zz.room.v2'
export function newToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
}
// A random bearer credential per browser, independent of each room's seat.
let currentPlayer: string | undefined
export function browserId() {
  if (currentPlayer) return currentPlayer
  const key = 'zz.player.v1'
  try {
    const saved = localStorage.getItem(key)
    if (saved && /^[a-f0-9]{64}$/.test(saved)) return (currentPlayer = saved)
    currentPlayer = newToken()
    localStorage.setItem(key, currentPlayer)
  } catch {
    currentPlayer ??= newToken()
  }
  return currentPlayer
}
export function standings(edit?: { name: string; avatar: number }): Promise<Standings> {
  return post({ op: edit ? 'profile' : 'standings', player: browserId(), ...edit })
}

export function resume(): Credentials | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
export function remember(creds: Credentials | null) {
  try {
    if (creds) sessionStorage.setItem(key, JSON.stringify({ code: creds.code, token: creds.token }))
    else sessionStorage.removeItem(key)
  } catch {
    /* in-memory seat still works */
  }
}
export class RoomError extends Error {}
async function post(data: object) {
  const sent = performance.now()
  const response = await fetch('/api/room', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('Could not reach the arena. Try again.')
  const state = await response.json()
  if (state.error) throw new RoomError(state.error)
  if (state.me && Array.isArray(state.leaders)) return state
  if (!state.code && !state.search) throw new Error('Room service unavailable.')
  return state.search ? state : { ...state, offset: state.now - (sent + performance.now()) / 2 }
}

export function request({ token, code }: Credentials, op: string, options: object = {}): Promise<Live> {
  const player = op === 'join' || op === 'create' ? browserId() : undefined
  return post({ token, code, op, player, ...options })
}

export type Ticket = { token: string; player: string; mode: Mode }
export function find(
  ticket: Ticket,
  cancel = false,
): Promise<Live | { search: 'waiting' | 'connecting' | 'cancelled' }> {
  return post({ ...ticket, op: cancel ? 'cancel' : 'find' })
}
