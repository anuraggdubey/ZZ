import { useState, useEffect, useContext, useRef } from 'react'
import { Bot, Coins, LockKeyhole, X, UserRound } from 'lucide-react'
import { createGame, sparring, advance, act, type Action, type Game, type Card, type Mode } from './game'
import { Deck } from './Deck'
import { Modal, storeKey, historyRows, title, sound } from './shared'
import { RoomError, request, type Session } from './live'
import './match.css'
import Auction from './Auction'
import { Flip, Review, Stats, Finish, PlayerPair, outcome } from './Showdown'
import FightArena from './arena/FightArena'
import './rivalry.css'

type Props = {
  training?: [number, number]
  room?: Session
  mode: Mode
  audio: boolean
  exit: () => void
  next: () => void
  newRoom: () => void
}
const clock = () => performance.now()

export default function Match({ mode, exit, next, newRoom, audio, room, training }: Props) {
  const deck = useContext(Deck)
  function fresh() {
    if (training) return sparring(...training, clock())
    return createGame(
      mode,
      clock(),
      crypto.getRandomValues(new Uint32Array(1))[0],
      deck.length,
      deck.filter((card) => card.src.startsWith('blob:')).length,
    )
  }
  const [g, set] = useState(() => room?.initial.game ?? fresh())
  const [now, tick] = useState(() => clock() + (room?.initial.offset ?? 0))
  const [leave, confirm] = useState(false)
  const [inspect, show] = useState<Card | null>(null)
  const [lost, disconnect] = useState('')
  const [warning, warn] = useState('')
  const [busy, pending] = useState(false)
  const latest = useRef(room?.initial)
  const sending = useRef(false)
  const logged = useRef<Game | null>(null)
  const { phase, round, deadline, awards } = g
  const terminal = phase === 'finished' || phase === 'walkover'
  const left = Math.max(0, Math.ceil((deadline - now) / 1000))
  const opponent = room ? 'Rival' : 'Computer'
  const quick = !!room?.initial.quick
  const players = latest.current?.players ?? room?.initial.players
  const rivalName = players?.[1].name
  const fighting = phase === 'fight'
  // A delayed initial fetch (in particular while compiling shaders) can
  // skew a midpoint clock estimate. Open controls on the server's first
  // post-countdown snapshot so an opening strike cannot arrive too early.
  const fightNow =
    room && g.fight && latest.current && latest.current.now < g.fight.start
      ? Math.min(now, g.fight.start - 1)
      : now
  useEffect(() => {
    void import('./arena/scene').catch(() => {})
  }, [])
  useEffect(() => {
    if (audio && phase === 'open' && left > 0 && left <= 3) sound(780 - 120 * left)
  }, [phase, left, audio])
  async function sync(action?: Action) {
    if (!room || !latest.current) return
    if (action) {
      if (sending.current) return
      sending.current = true
      // Predict only our own motion while waiting for the authoritative
      // reply. Other seats remain free to submit attacks on the same tick.
      if (action.type === 'fight') {
        const at = clock() + latest.current.offset
        set((prev) => (prev.phase === 'fight' ? act(prev, action, at) : prev))
      }
      pending(true)
      warn('')
    }
    try {
      const state = await request(room, action ? 'move' : 'sync', {
        action,
        phase,
        round,
        turn: latest.current.turn,
      })
      const last = latest.current
      if (state.version < last.version || state.now < last.now || !state.game) return
      latest.current = state
      if (
        state.version !== last.version ||
        action?.type === 'fight' ||
        (state.game.phase === 'fight' && !sending.current)
      )
        set(state.game)
      tick(clock() + state.offset)
      if (action && state.message) warn(state.message)
      else if (!sending.current || action) warn('')
    } catch (e) {
      if (e instanceof RoomError) disconnect(e.message)
      else warn(action?.type === 'bid' ? 'Bid unconfirmed. Checking the arena…' : 'Reconnecting…')
    } finally {
      if (action) {
        sending.current = false
        pending(false)
      }
    }
  }
  function send(action: Action) {
    if (room) {
      void sync(action)
      return
    }
    const at = clock()
    set((prev) => (prev.phase === phase && prev.round === round ? act(prev, action, at) : prev))
    tick(at)
  }
  useEffect(() => {
    if (terminal || lost) return
    let stopped = false
    let timer: number
    function update() {
      const t = clock()
      if (!room) set((prev) => advance(prev, t))
      tick(t + (latest.current?.offset ?? 0))
    }
    async function poll() {
      if (stopped) return
      if (!sending.current) await sync()
      if (!stopped) timer = window.setTimeout(poll, document.hidden ? 1600 : fighting ? 105 : 450)
    }
    if (room) void poll()
    const id = setInterval(update, fighting ? 50 : 100)
    document.addEventListener('visibilitychange', update)
    return () => {
      stopped = true
      clearTimeout(timer)
      clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
  }, [terminal, lost, room, fighting])
  useEffect(() => {
    show(null)
    if (fighting || terminal) confirm(false)
    if (audio) sound(phase === 'flip' ? 860 : phase === 'finished' ? 650 : 350)
    window.scrollTo(0, 0)
  }, [phase])
  useEffect(() => {
    if (phase !== 'finished' || logged.current === g) return
    logged.current = g
    const item = {
      mode,
      live: !!room,
      quick: room?.initial.quick,
      rivalName,
      matchId: room ? room.code + '-' + g.started : undefined,
      when: Date.now(),
      outcome: outcome(g),
      score: g.result!.totals.join('–') + ' DMG',
    }
    try {
      localStorage.setItem(
        storeKey,
        JSON.stringify(
          [item, ...historyRows().filter((row) => !item.matchId || row.matchId !== item.matchId)].slice(
            0,
            20,
          ),
        ),
      )
    } catch {
      /* Storage is optional. */
    }
  }, [phase, g, mode, room, rivalName])
  const again = () => {
    if (room) newRoom()
    else {
      set(fresh())
      tick(clock())
    }
  }
  const stop = () => {
    if (terminal || lost) exit()
    else confirm(true)
  }
  const progress = (deadline - now) / Math.max(1, deadline - g.started)
  if (lost)
    return (
      <main className="arena">
        <section>
          <h1>Match closed</h1>
          <p>{lost}</p>
          {room?.initial.quick && (
            <button className="primary" onClick={again}>
              Quick Play
            </button>
          )}
          <button className="primary" onClick={exit}>
            Home
          </button>
        </section>
      </main>
    )
  return (
    <main className={fighting ? 'fight-screen' : 'arena'}>
      {fighting && g.fight ? (
        <FightArena
          fight={g.fight}
          now={fightNow}
          names={[players?.[0].name ?? 'You', rivalName ?? opponent]}
          audio={audio}
          send={send}
          leave={stop}
          warning={warning}
          suspended={leave}
          standIn={!g.awards[0].some(Boolean)}
        />
      ) : (
        <>
          <div className="arena-top">
            <img src="/zz.svg" width="46" alt="ZZ" />
            <span>
              {room && <small className="rivalry-mode">{quick ? 'Ranked' : 'Friendly'}</small>}
              {title(mode)}
            </span>
            <button className="icon" aria-label="Leave match" onClick={stop}>
              <X />
            </button>
          </div>
          {!terminal && (
            <div className={players ? 'wallets rivalry-live' : 'wallets'}>
              {players ? (
                <PlayerPair players={players} quick={quick} wallets={g.wallets} />
              ) : (
                ([0, 1] as const).map((s) => (
                  <div key={s}>
                    <span>
                      {s && !room ? <Bot /> : <UserRound />}
                      {s ? opponent : 'You'}
                    </span>
                    <b>
                      <Coins />
                      {g.wallets[s]}
                    </b>
                  </div>
                ))
              )}
              <div className={'timer ' + (left <= 3 ? 'hot' : '')} aria-label="Seconds remaining">
                {left}
              </div>
            </div>
          )}
          {!terminal && (
            <div className="track">
              <div style={{ transform: 'scaleX(' + Math.max(0, Math.min(1, progress)) + ')' }} />
            </div>
          )}
          {warning && <p role="alert">{warning}</p>}
          {phase === 'open' || phase === 'cue' ? (
            <Auction key={round} g={g} now={now} send={send} pending={busy} audio={audio} />
          ) : phase === 'flip' ? (
            <Flip g={g} />
          ) : phase === 'review' ? (
            <Review g={g} send={send} show={show} />
          ) : phase === 'finished' ? (
            <Finish
              quick={quick}
              players={players}
              changes={latest.current?.changes}
              g={g}
              again={again}
              next={next}
              exit={exit}
            />
          ) : (
            <section>
              <h1>Walkover</h1>
              <p>
                {g.played[0] ? 'Your opponent never bid.' : 'You didn’t place a bid.'} This match won’t
                count.
              </p>
              <button className="primary" onClick={again}>
                {room?.initial.quick ? 'Quick Play' : room ? 'New room' : 'Try again'}
              </button>
            </section>
          )}
          {phase === 'open' && awards[0].length > 0 && (
            <div className="bench">
              {([0, 1] as const).map((s) => (
                <div key={s}>
                  <small>{s ? opponent : 'Your picks'}</small>
                  {awards[s].map((c, i) =>
                    !c ? (
                      <small key={i}>Round {i + 1} · Missed</small>
                    ) : s ? (
                      <span className="locked" key={i}>
                        <LockKeyhole size={15} />
                        {deck[c.id].name} · {g.paid[1][i]}
                      </span>
                    ) : (
                      <button key={i} aria-label={'Inspect ' + deck[c.id].name} onClick={() => show(c)}>
                        <img src={deck[c.id].src} alt="" />
                        {c.rating}
                      </button>
                    ),
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {leave && (
        <Modal label="Leave match" close={() => confirm(false)}>
          <h2>Leave match?</h2>
          <p>
            {quick && g.played.every(Boolean)
              ? 'The match continues without your inputs. The result will count toward your rating.'
              : 'The clock keeps running. Leaving ends this match without a score.'}
          </p>
          <div className="row">
            <button
              className="secondary"
              onClick={() => {
                if (room) void request(room, 'leave').catch(() => {})
                exit()
              }}
            >
              Leave
            </button>
            <button className="primary" onClick={() => confirm(false)}>
              Keep playing
            </button>
          </div>
        </Modal>
      )}
      {inspect && (
        <Modal label="Your pick" close={() => show(null)}>
          <h2>{deck[inspect.id].name}</h2>
          <Stats card={inspect} />
        </Modal>
      )}
    </main>
  )
}
