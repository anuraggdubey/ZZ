import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { browserId, find, newToken, remember, RoomError, type Session, type Ticket } from './live'
import { Modal } from './shared'
import type { Mode } from './game'
import QuickPanel from './QuickPanel'

type Props = { mode: Mode; onPlay: (mode: Mode, room?: Session) => void; onClose: () => void }
// Keep a pending search across a refresh in this tab only. Expired searches
// and links opened in another tab should never start matchmaking on their own.
const searchKey = 'zz.search.v1'
type Search = { ticket: Ticket; startedAt: number }
function savedSearch(): Search | null {
  try {
    const navigation = performance.getEntriesByType('navigation')[0] as
      | PerformanceNavigationTiming
      | undefined
    if (navigation?.type !== 'reload') return null
    const saved = JSON.parse(sessionStorage.getItem(searchKey) ?? 'null')
    if (saved && saved.at > Date.now() - 8000 && ['squad', 'duel'].includes(saved.ticket.mode))
      return { ticket: saved.ticket, startedAt: saved.startedAt ?? saved.at }
  } catch {
    /* Session storage is optional. */
  }
  return null
}

export function pendingSearch() {
  return savedSearch()?.ticket
}

type Status = ComponentProps<typeof QuickPanel>['status']

export default function QuickPlay({ mode, onPlay, onClose }: Props) {
  const [search, replace] = useState<Search>(
    () =>
      savedSearch() ?? {
        ticket: { mode, token: newToken(), player: browserId() },
        startedAt: Date.now(),
      },
  )
  const { ticket, startedAt } = search
  const invalid = useRef(false)
  const [status, setStatus] = useState<Status>('searching')
  const [seconds, setSeconds] = useState(0)
  const [keepSearching, keep] = useState(false)
  const ending = useRef<false | 'pending' | 'retryPractice'>(false)
  const active = useRef(false)

  async function cancel(practice = false) {
    if (ending.current === 'pending') return
    ending.current = 'pending'
    setStatus('ending')
    try {
      const state = await find(ticket, true)
      // Cancellation and matching are serialized in the queue. The server
      // may have already assigned both seats when the player chose practice.
      if (!('search' in state) && state.game) {
        enter(state)
        return
      }
      if (!('search' in state) || state.search !== 'cancelled') throw new Error('Queue exit unconfirmed')
    } catch {
      // Without a response we cannot be sure a human hasn't already joined.
      // The ticket expires without heartbeats. A retry checks the same ticket.
      if (practice && active.current) {
        ending.current = 'retryPractice'
        setStatus('cancelFailed')
        return
      }
    }
    if (!active.current) return
    if (practice) onPlay(mode)
    else onClose()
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
        sessionStorage.setItem(searchKey, JSON.stringify({ ...search, at: Date.now() }))
      } catch {}
    }
    try {
      sessionStorage.removeItem(searchKey)
    } catch {}
    window.addEventListener('pagehide', saveSearch)
    active.current = true
    const elapsedBeforeLoad = Math.max(0, Date.now() - startedAt)
    const start = performance.now() - elapsedBeforeLoad
    let timer: number,
      errors = 0
    let elapsed: number
    function updateClock() {
      if (ending.current || stopped) return
      const ms = performance.now() - start
      setSeconds(Math.floor(ms / 1000))
      elapsed = window.setTimeout(updateClock, Math.ceil(1000 - (ms % 1000)))
    }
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
          clearTimeout(elapsed)
          setStatus('failed')
          return
        }
        setStatus('retrying')
        delay = 1500 * errors
      }
      timer = window.setTimeout(poll, delay)
    }
    updateClock()
    setStatus('searching')
    void poll()
    return () => {
      window.removeEventListener('pagehide', saveSearch)
      stopped = true
      active.current = false
      clearTimeout(timer)
      clearTimeout(elapsed)
    }
  }, [search])

  return (
    <Modal label="Quick Play" close={() => void cancel()}>
      <QuickPanel
        mode={mode}
        seconds={seconds}
        status={status}
        offerPractice={status === 'searching' && seconds >= 10 && !keepSearching}
        onPractice={() => void cancel(true)}
        onKeepSearching={() => keep(true)}
        onCancel={() => void cancel()}
        onRetry={() => {
          if (ending.current === 'retryPractice') {
            void cancel(true)
            return
          }
          replace({
            ticket: invalid.current ? { ...ticket, token: newToken() } : ticket,
            startedAt: Date.now(),
          })
          invalid.current = false
          keep(false)
        }}
      />
    </Modal>
  )
}
