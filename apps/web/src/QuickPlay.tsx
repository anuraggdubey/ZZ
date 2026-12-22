import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { find, newToken, remember, RoomError, type Session, type Ticket } from './live'
import { Modal } from './shared'
import type { Mode } from './game'
import QuickPanel from './QuickPanel'

type Props = { mode: Mode; onPlay: (mode: Mode, room: Session) => void; onClose: () => void }
// Keep a pending search across a refresh in this tab only. Expired searches
// and links opened in another tab should never start matchmaking on their own.
const searchKey = 'zz.search.v1'
export function pendingSearch(): Ticket | null {
  try {
    const navigation = performance.getEntriesByType('navigation')[0] as
      | PerformanceNavigationTiming
      | undefined
    if (navigation?.type !== 'reload') return null
    const saved = JSON.parse(sessionStorage.getItem(searchKey) ?? 'null')
    if (saved && saved.at > Date.now() - 8000 && ['squad', 'duel'].includes(saved.ticket.mode))
      return saved.ticket
  } catch {
    /* Session storage is optional. */
  }
  return null
}

type Status = ComponentProps<typeof QuickPanel>['status']

// Tabs share a random browser identity, never a seat credential.
function browserId() {
  const key = 'zz.player.v1'
  try {
    const saved = localStorage.getItem(key)
    if (saved && /^[a-f0-9]{64}$/.test(saved)) return saved
    const id = newToken()
    localStorage.setItem(key, id)
    return id
  } catch {
    return newToken()
  }
}

export default function QuickPlay({ mode, onPlay, onClose }: Props) {
  const [ticket, replace] = useState<Ticket>(
    () => pendingSearch() ?? { mode, token: newToken(), player: browserId() },
  )
  const invalid = useRef(false)
  const [status, setStatus] = useState<Status>('searching')
  const [seconds, setSeconds] = useState(0)
  const [attempt, retry] = useState(0)
  const ending = useRef(false)
  const active = useRef(false)

  async function cancel() {
    if (ending.current) return
    ending.current = true
    setStatus('ending')
    try {
      const state = await find(ticket, true)
      // A pair may have been committed just as Cancel was pressed.
      if (!('search' in state) && state.game) {
        enter(state)
        return
      }
    } catch {
      // An unreachable queue drops the seat after eight seconds without polls.
    }
    if (active.current) onClose()
  }

  function enter(initial: Session['initial']) {
    if (!active.current) return
    active.current = false
    const seat = { token: ticket.token, code: initial.code, initial }
    remember(seat)
    onPlay(initial.mode, seat)
  }

  useEffect(() => {
    let stopped = false
    function saveSearch() {
      if (ending.current || !active.current || invalid.current) return
      try {
        sessionStorage.setItem(searchKey, JSON.stringify({ ticket, at: Date.now() }))
      } catch {}
    }
    try {
      sessionStorage.removeItem(searchKey)
    } catch {}
    window.addEventListener('pagehide', saveSearch)
    active.current = true
    const start = performance.now()
    let timer: number,
      errors = 0
    const elapsed = setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 1000)
    async function poll() {
      if (stopped || ending.current) return
      let delay = 1200
      try {
        const state = await find(ticket)
        if (stopped || ending.current) return
        errors = 0
        if (!('search' in state)) {
          if (state.quick && state.game) enter(state)
          else onClose()
          return
        }
        if (state.search === 'cancelled') {
          onClose()
          return
        }
        if (state.search === 'connecting') delay = 500
        setStatus(state.search === 'connecting' ? 'connecting' : 'searching')
      } catch (error) {
        if (stopped || ending.current) return
        if (error instanceof RoomError || ++errors >= 4) {
          invalid.current = error instanceof RoomError
          clearInterval(elapsed)
          setStatus('failed')
          return
        }
        setStatus('retrying')
        delay = 1500 * errors
      }
      timer = window.setTimeout(poll, delay)
    }
    setSeconds(0)
    setStatus('searching')
    void poll()
    return () => {
      window.removeEventListener('pagehide', saveSearch)
      stopped = true
      active.current = false
      clearTimeout(timer)
      clearInterval(elapsed)
    }
  }, [ticket, attempt])

  return (
    <Modal label="Quick Play" close={cancel}>
      <QuickPanel
        mode={mode}
        seconds={seconds}
        status={status}
        onCancel={cancel}
        onRetry={() => {
          if (invalid.current) replace({ ...ticket, token: newToken() })
          invalid.current = false
          retry((n) => n + 1)
        }}
      />
    </Modal>
  )
}
