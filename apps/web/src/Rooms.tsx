import { useEffect, useState, useRef } from 'react'
import { Bot, Check, Copy, Link2, DoorOpen, Users, RefreshCw, Radio } from 'lucide-react'
import { newToken, request, remember, resume, RoomError, type Credentials, type Session } from './live'
import { title } from './shared'
import type { Mode } from './game'
import './rooms.css'

type Props = {
  kind: 'create' | 'join' | 'resume'
  mode: Mode
  onPlay: (mode: Mode, room?: Session) => void
  onClose: () => void
}
const normalize = (s: string) => s.toUpperCase().replace(/[\s-]/g, '')
export default function Rooms({ kind, mode, onPlay, onClose }: Props) {
  const [code, enter] = useState(() =>
    normalize(new URLSearchParams(location.hash.slice(1)).get('invite') ?? ''),
  )
  const [chosen, choose] = useState(mode)
  const [waiting, wait] = useState<Session | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, warn] = useState('')
  const [note, say] = useState('')
  const [manual, show] = useState('')
  const [seconds, tick] = useState(600)
  const active = useRef(true)
  const running = useRef(false)
  const [token] = useState(newToken)
  const join = kind === 'join'
  const [restoring, restore] = useState(kind === 'resume')
  const url = location.origin + location.pathname + '#invite=' + waiting?.code

  function accept(creds: Credentials, initial: Session['initial']) {
    if (!active.current) return
    const seat = { ...creds, code: initial.code, initial }
    remember(seat)
    if (initial.game) onPlay(initial.mode, seat)
    else {
      wait(seat)
      choose(initial.mode)
      tick(Math.ceil((initial.expires - initial.now) / 1000))
    }
  }
  async function connect(
    op: 'create' | 'join' | 'sync' | 'rotate',
    credentials: Credentials = { token, code },
  ) {
    if (running.current) return
    running.current = true
    setBusy(true)
    warn('')
    say('')
    show('')
    try {
      if (op === 'rotate' && waiting) {
        await request(waiting, 'leave')
        remember(null)
        wait(null)
      }
      const initial = await request(credentials, op === 'rotate' ? 'create' : op, { mode: chosen })
      accept(credentials, initial)
    } catch (e) {
      if (e instanceof RoomError) remember(null)
      warn(e instanceof RoomError ? e.message : 'Connection interrupted. Please try again.')
    } finally {
      running.current = false
      setBusy(false)
      restore(false)
    }
  }
  useEffect(() => {
    active.current = true
    if (location.hash.startsWith('#invite='))
      history.replaceState(null, '', location.pathname + location.search)
    const saved = resume()
    if (kind === 'resume' && saved) void connect('sync', saved)
    else restore(false)
    return () => {
      active.current = false
    }
  }, [])
  useEffect(() => {
    if (!waiting) return
    const seat = waiting
    let stopped = false
    let timer: number
    async function poll() {
      if (stopped) return
      if (!running.current)
        try {
          const state = await request(seat, 'sync')
          if (stopped || running.current) return
          warn('')
          if (state.game) {
            accept(seat, state)
            return
          }
          tick(Math.max(0, Math.ceil((state.expires - state.now) / 1000)))
        } catch (e) {
          if (stopped || running.current) return
          if (e instanceof RoomError) {
            remember(null)
            wait(null)
            warn(e.message)
            return
          }
          warn('Reconnecting…')
        }
      timer = window.setTimeout(poll, 900)
    }
    timer = window.setTimeout(poll, 600)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [waiting])
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      say('Copied')
      show('')
    } catch {
      show(value)
      say('Select and copy below.')
    }
  }
  async function close() {
    if (!waiting || running.current) return
    running.current = true
    setBusy(true)
    try {
      await request(waiting, 'leave')
      remember(null)
      onClose()
    } catch {
      warn('Could not close the room. Please retry.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  return (
    <section className="rooms">
      <h2>{waiting ? 'Your room' : restoring ? 'Reconnecting' : join ? 'Join room' : 'Create room'}</h2>
      <div className="room-tag">
        <Users size={16} />
        Two players · Live bids
      </div>
      {error && <p role="alert">{error}</p>}
      {waiting ? (
        <>
          <div className="room-info">
            <span>{title(chosen)}</span>
            <span>
              <Radio size={16} /> Waiting · {Math.floor(seconds / 60)}:
              {String(seconds % 60).padStart(2, '0')}
            </span>
          </div>
          <p>Send this code or invite link to your opponent. The game starts when they join.</p>
          <button
            className="room-code"
            aria-label={'Copy code ' + waiting.code}
            onClick={() => copy(waiting.code)}
          >
            {waiting.code}
            <Copy size={18} />
          </button>
          <div className="room-split">
            <button onClick={() => copy(url)}>
              <Link2 />
              Copy link
            </button>
            <button disabled={busy} onClick={() => connect('rotate')}>
              <RefreshCw />
              Rotate
            </button>
          </div>
          {note && <p role="status">{note}</p>}
          {manual && (
            <input aria-label="Invitation" value={manual} readOnly onFocus={(e) => e.target.select()} />
          )}
          <button className="room-close" disabled={busy} onClick={close}>
            Close room
          </button>
        </>
      ) : restoring ? (
        <p>Restoring your seat…</p>
      ) : join ? (
        <form
          className="rooms"
          onSubmit={(e) => {
            e.preventDefault()
            if (code.length === 6) void connect('join')
          }}
        >
          <label htmlFor="room-entry">Room code</label>
          <input
            id="room-entry"
            className="room-code"
            value={code}
            onChange={(e) => {
              enter(normalize(e.target.value))
              warn('')
            }}
            maxLength={7}
            placeholder="ABCDEF"
            autoComplete="off"
            spellCheck={false}
          />
          <p>Join your friend’s arena. Pick either fighter and enter your bid before the clock runs out.</p>
          <button className="primary" disabled={busy || code.length !== 6}>
            <DoorOpen />
            {busy ? 'Joining…' : 'Join room'}
          </button>
        </form>
      ) : (
        <>
          <div className="room-split">
            {(['squad', 'duel'] as const).map((m) => (
              <button key={m} aria-pressed={chosen === m} onClick={() => choose(m)}>
                {m === chosen && <Check />}
                {title(m)}
              </button>
            ))}
          </div>
          <p>Invite one friend to bid from another device. Both players use the same 16 fighters.</p>
          <button className="primary" disabled={busy} onClick={() => connect('create')}>
            <Users />
            {busy ? 'Connecting…' : 'Create room'}
          </button>
          <button className="secondary" disabled={busy} onClick={() => onPlay(chosen)}>
            <Bot />
            Practice vs computer
          </button>
        </>
      )}
    </section>
  )
}
