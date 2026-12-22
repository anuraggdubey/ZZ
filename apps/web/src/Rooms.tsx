import { useEffect, useRef, useState } from 'react'
import { Bot, Check, Clock3, Copy, DoorOpen, Link2, RefreshCw, Swords, Users } from 'lucide-react'
import type { Mode } from './game'
import { title } from './shared'
import './rooms.css'

type Props = {
  kind: 'create' | 'join'
  mode: Mode
  onPlay: (mode: Mode) => void
  onClose: () => void
}
type Room = { code: string; token: string; mode: Mode; expires: number; full: boolean }

// One shared practice lobby per browser profile. No live credentials or match data.
const key = 'zz:practice-room'
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const demos = ['PLAYZZ', 'FULLZZ', 'LATEZZ']
const normalize = (code: string) => code.toUpperCase().replace(/[\s-]/g, '')
const random = (length: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => alphabet[b % 32]).join('')

function createRoom(mode: Mode, previous?: Room): Room {
  let code = random(6)
  while (demos.includes(code) || code === previous?.code) code = random(6)
  return { code, token: random(39), mode, expires: previous?.expires ?? Date.now() + 600_000, full: false }
}

function readRoom(): Room | null {
  try {
    const r = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      r &&
      typeof r.code === 'string' &&
      typeof r.token === 'string' &&
      (r.mode === 'squad' || r.mode === 'duel') &&
      Number.isFinite(r.expires) &&
      typeof r.full === 'boolean'
    )
      return r
  } catch {
    /* A blocked storage area still supports the built-in practice codes. */
  }
  return null
}

function countdown(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

export default function Rooms({ kind, mode, onPlay, onClose }: Props) {
  const host = kind === 'create'
  const [room, setRoom] = useState(readRoom)
  const [choice, setChoice] = useState(mode)
  const [now, setNow] = useState(Date.now)
  const [token, setToken] = useState(() =>
    host ? null : new URLSearchParams(location.hash.slice(1)).get('invite'),
  )
  const [input, setInput] = useState('')
  const [message, setMessage] = useState('')
  const [manual, setManual] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)

  useEffect(() => {
    if (token !== null) history.replaceState(history.state, '', location.pathname + location.search)
  }, [token])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    function sync(e: StorageEvent) {
      if (e.key !== key && e.key !== null) return
      setRoom(readRoom())
      setManual('')
      setMessage('')
    }
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.clearInterval(timer)
    }
  }, [])

  const code = normalize(input)
  const demo = !host && token === null && code === demos[0]
  const match = room && (host || (token !== null ? token === room.token : code === room.code)) ? room : null
  const expiresIn = match ? Math.ceil((match.expires - now) / 1000) : 0
  const full = match?.full || (!host && token === null && code === demos[1])
  const expired = (match && expiresIn <= 0) || (!host && token === null && code === demos[2])
  const unavailable = full || expired || (!host && !match && !demo && (token !== null || code.length >= 6))
  const ready = !unavailable && (demo || match)
  const link = location.origin + location.pathname + '#invite=' + (match?.token ?? '')

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
      setManual('')
      setMessage(label + ' copied.')
    } catch {
      setManual(value)
      setMessage('Select the text below to copy it.')
    }
  }

  // Serialize simultaneous join, rotate and close clicks from other local tabs.
  async function act(action: 'create' | 'close' | 'rotate' | 'play') {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setManual('')
    setMessage('')
    function apply() {
      if (action === 'play' && demo) return onPlay(mode)
      const current = readRoom()
      if (current?.token !== room?.token || current?.full !== room?.full) {
        setRoom(current)
        setMessage('The room changed. Check the latest invitation.')
        return
      }
      if (action === 'close') {
        localStorage.removeItem(key)
        return onClose()
      }
      if (action !== 'create' && (!current || current.full || Date.now() >= current.expires)) {
        setNow(Date.now())
        return
      }
      if (action === 'play' && current) {
        localStorage.setItem(key, JSON.stringify({ ...current, full: true }))
        return onPlay(current.mode)
      }
      const next = action === 'rotate' && current ? createRoom(current.mode, current) : createRoom(choice)
      localStorage.setItem(key, JSON.stringify(next))
      setRoom(next)
      setNow(Date.now())
      if (action === 'rotate') setMessage('New code and link ready. Old invites are disabled.')
    }
    try {
      if (navigator.locks) await navigator.locks.request(key, apply)
      else apply()
    } catch {
      setMessage('Room storage unavailable. Choose Join room and try PLAYZZ.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return (
    <section className="rooms">
      <h2>{host ? (match ? 'Your room' : 'Create room') : 'Join room'}</h2>
      <div className="room-tag">
        <Users size={16} /> Anime · 2 seats · Local demo
      </div>
      {host && !match && (
        <>
          <div className="room-split" role="group" aria-label="Game mode">
            {(['squad', 'duel'] as const).map((m) => (
              <button key={m} aria-pressed={choice === m} onClick={() => setChoice(m)}>
                {choice === m && <Check size={16} />}
                {title(m)}
              </button>
            ))}
          </div>
          <p>
            Open your invite in another tab of this browser. One room lasts 10 minutes. Matches use a
            computer opponent.
          </p>
          <button className="primary" disabled={busy} onClick={() => act('create')}>
            <DoorOpen />
            Create room
          </button>
        </>
      )}
      {host && ready && match && (
        <>
          <button
            className="room-code"
            aria-label={'Copy room code ' + match.code}
            onClick={() => copy(match.code, 'Code')}
          >
            {match.code}
            <Copy size={18} />
          </button>
          <div className="room-split">
            <button onClick={() => copy(link, 'Invite link')}>
              <Link2 size={17} />
              Copy link
            </button>
            <button disabled={busy} onClick={() => act('rotate')}>
              <RefreshCw size={16} />
              Rotate
            </button>
          </div>
          <p>Preview the link in another tab of this browser. Rotating replaces both the code and link.</p>
        </>
      )}
      {!host && token === null && (
        <>
          <label htmlFor="room-entry">Room code</label>
          <input
            className="room-code"
            id="room-entry"
            autoComplete="off"
            spellCheck={false}
            placeholder="ABCDEF"
            value={input}
            maxLength={20}
            onChange={(e) => {
              setMessage('')
              setInput(e.target.value.toUpperCase())
            }}
          />
          {!ready && !unavailable && (
            <>
              <p>Use a six-character code created in this browser, or try a demo.</p>
              <div className="room-demos">
                {demos.map((d, index) => (
                  <button key={d} onClick={() => setInput(d)}>
                    {['Open', 'Full', 'Expired'][index]}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
      {unavailable && (
        <>
          <p role="alert">
            {full
              ? 'Room full. Both seats have been taken.'
              : expired
                ? 'Room expired. Start with a fresh code.'
                : 'Room unavailable. Check the latest code or invite in this browser.'}
          </p>
          {!host && (
            <button
              className="secondary"
              onClick={() => {
                setToken(null)
                setInput('')
                setMessage('')
              }}
            >
              Try another code
            </button>
          )}
        </>
      )}
      {message && <p role="status">{message}</p>}
      {manual && (
        <input
          aria-label="Copy invitation manually"
          readOnly
          value={manual}
          onFocus={(e) => e.target.select()}
        />
      )}
      {ready && (
        <>
          <div className="room-info">
            <span>
              <Swords size={16} />
              {title(match?.mode ?? mode)}
            </span>
            {match && (
              <span>
                <Clock3 size={16} />
                {countdown(expiresIn)}
              </span>
            )}
          </div>
          {!host && <p>One seat open. Joining starts a local game against the computer.</p>}
          <button className="primary" disabled={busy} onClick={() => act('play')}>
            <Bot size={20} />
            {host ? 'Play computer' : 'Join room'}
          </button>
        </>
      )}
      {host && match && (
        <button className="room-close" disabled={busy} onClick={() => act('close')}>
          Close room
        </button>
      )}
    </section>
  )
}
