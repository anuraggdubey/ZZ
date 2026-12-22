import { useContext, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  ArrowLeftRight,
  ChevronRight,
  CircleHelp,
  Clock3,
  DoorOpen,
  Gamepad2,
  Gavel,
  History,
  Layers3,
  Swords,
  UserPlus,
  Volume2,
  VolumeX,
  Zap,
  Bot,
  X,
  Check,
} from 'lucide-react'
import '@fontsource/anton/latin-400.css'
import '@fontsource-variable/inter'
import './style.css'
import { Library, Deck, Face, original, type Portrait } from './Deck'
import { Modal, historyRows, storeKey, title, sound } from './shared'
import type { Mode } from './game'
import Rooms from './Rooms'
import Match from './Match'

type Panel = 'help' | 'mode' | 'join' | 'create' | 'preview' | 'search'
type Page = 'Play' | 'Deck' | 'History'
const invite = () => location.hash.startsWith('#invite=')
const pages = { Play: Gamepad2, Deck: Layers3, History }

function App() {
  const [page, visit] = useState<Page>('Play')
  const [mode, choose] = useState<Mode>('squad')
  const [squadStarts, count] = useState(0)
  const [game, play] = useState<Mode | null>(null)
  const [panel, show] = useState<Panel | null>(invite() ? 'join' : null)
  const [enabled, mute] = useState(false)
  const [deck, update] = useState(original)
  const [selected, select] = useState(0)
  const squad = mode === 'squad'
  const preview = (i: number) => {
    select(i)
    show('preview')
  }
  const close = () => show(null)
  const setDeck = (cards: Portrait[]) => {
    deck.filter((c) => c.src.startsWith('blob:')).forEach((c) => URL.revokeObjectURL(c.src))
    update(cards)
  }
  const start = (m: Mode) => {
    close()
    choose(m)
    if (m === 'squad') count((n) => n + 1)
    play(m)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    const read = () => {
      if (!game && invite()) show('join')
    }
    window.addEventListener('hashchange', read)
    read()
    return () => window.removeEventListener('hashchange', read)
  }, [game])
  return (
    <Deck.Provider value={deck}>
      <div
        onClickCapture={(e) => {
          if (enabled && (e.target as Element).closest('button')) sound()
        }}
      >
        {game ? (
          <Match
            firstPlay={squadStarts === 1}
            mode={game}
            audio={enabled}
            exit={() => {
              play(null)
              visit('Play')
            }}
            next={() => {
              play(null)
              visit('Play')
              show('search')
            }}
          />
        ) : (
          <>
            <header>
              <div className="shell top">
                <button className="brand" aria-label="ZZ home" onClick={() => visit('Play')}>
                  <img width="69" src="/zz.svg" alt="ZZ" />
                </button>
                <nav>
                  {(Object.keys(pages) as Page[]).map((key) => {
                    const Icon = pages[key]
                    return (
                      <button
                        key={key}
                        aria-current={page === key ? 'page' : undefined}
                        onClick={() => visit(key)}
                      >
                        <Icon />
                        {key}
                      </button>
                    )
                  })}
                </nav>
                <button className="bare help" aria-label="How to play" onClick={() => show('help')}>
                  <CircleHelp />
                  <span>How to play</span>
                </button>
                <button
                  className="icon"
                  aria-label={enabled ? 'Mute audio' : 'Enable audio'}
                  onClick={() => {
                    if (!enabled) sound()
                    mute(!enabled)
                  }}
                >
                  {enabled ? <Volume2 /> : <VolumeX />}
                </button>
              </div>
            </header>
            <main className="shell home">
              {page === 'Deck' ? (
                <Library change={setDeck} inspect={preview} />
              ) : page === 'History' ? (
                <Recent back={() => visit('Play')} />
              ) : (
                <>
                  <section className="hero">
                    <img className="cover" alt="" src="/art/arena.webp" fetchPriority="high" />
                    <div className="pitch">
                      <div className="kicker">
                        <i /> Anime Arena
                      </div>
                      <h1>
                        {squad ? (
                          <>
                            Squad <em>War</em>
                          </>
                        ) : (
                          <>Duel</>
                        )}
                      </h1>
                      <div className="numbers">
                        <Gavel />
                        {squad ? '3 auctions' : '1 sealed bid'}
                        <b />
                        <Swords />
                        {squad ? '3 clashes' : '1 clash'}
                        <b />
                        <Clock3 />
                        {squad ? '~60s' : '~25s'}
                      </div>
                      <div className="actions">
                        <button className="primary" onClick={() => show('search')}>
                          <Zap fill="currentColor" /> Quick Play
                        </button>
                        <button className="secondary" onClick={() => show('mode')}>
                          <ArrowLeftRight />
                          Switch mode
                        </button>
                      </div>
                    </div>
                  </section>
                  <div className="room-links">
                    <button onClick={() => show('create')}>
                      <UserPlus />
                      <span>
                        Create room<small>Start a private match</small>
                      </span>
                      <ChevronRight />
                    </button>
                    <button onClick={() => show('join')}>
                      <DoorOpen />
                      <span>
                        Join room<small>Enter a room code</small>
                      </span>
                      <ChevronRight />
                    </button>
                  </div>
                  <section>
                    <div className="section-title">
                      <h2>Battle deck</h2>
                      <button className="bare" onClick={() => visit('Deck')}>
                        View all {deck.length}
                        <ArrowRight />
                      </button>
                    </div>
                    <div className="strip">
                      {deck.slice(0, 8).map((card, i) => (
                        <button key={card.src} onClick={() => preview(i)} className="tile">
                          <Face id={i} />
                        </button>
                      ))}
                    </div>
                  </section>
                </>
              )}
            </main>
            {panel && (
              <Modal key={panel} close={close} label={panel}>
                {panel === 'help' ? (
                  <Rules />
                ) : panel === 'preview' ? (
                  <>
                    <h2>
                      Card {selected + 1} / {deck.length}
                    </h2>
                    <div className="preview">
                      <Face id={selected} />
                    </div>
                    <p>Stats and ability unlock when you win this card or take it free.</p>
                    <div className="row">
                      {[-1, 1].map((n) => (
                        <button
                          className="secondary"
                          key={n}
                          onClick={() => select((selected + n + deck.length) % deck.length)}
                        >
                          {n < 0 ? 'Previous' : 'Next'}
                        </button>
                      ))}
                    </div>
                  </>
                ) : panel === 'mode' ? (
                  <>
                    <h2>Choose mode</h2>
                    {(['squad', 'duel'] as const).map((m) => (
                      <button
                        className="option"
                        aria-pressed={mode === m}
                        key={m}
                        onClick={() => {
                          choose(m)
                          close()
                        }}
                      >
                        {m === 'squad' ? <Layers3 /> : <Swords />}
                        <span>
                          {title(m)}
                          <small>
                            {m === 'squad' ? '3 live auctions · ~60 seconds' : '1 sealed bid · ~25 seconds'}
                          </small>
                        </span>
                        {m === mode ? <Check /> : <ChevronRight />}
                      </button>
                    ))}
                  </>
                ) : panel === 'search' ? (
                  <Search mode={mode} start={start} close={close} />
                ) : (
                  <Rooms mode={mode} kind={panel} onPlay={start} onClose={close} />
                )}
              </Modal>
            )}
          </>
        )}
      </div>
    </Deck.Provider>
  )
}

function Search({ mode, start, close }: { mode: Mode; start: (m: Mode) => void; close: () => void }) {
  const deck = useContext(Deck)
  const [at, restart] = useState(Date.now)
  const [sec, set] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => set(Math.floor((Date.now() - at) / 1000)), 200)
    return () => clearInterval(timer)
  }, [at])
  return (
    <div className="search">
      <h2>{title(mode)}</h2>
      <div className="versus">
        <img src={deck[0].src} alt="" />
        <span>VS</span>
        <Bot size={54} />
      </div>
      <h3 aria-live="polite">{sec < 5 ? 'Searching…' : sec < 60 ? 'Computer ready' : 'Search expired'}</h3>
      <p>
        Anime Arena · {sec}s<br />
        Local demo. Human pairing is offline.
      </p>
      {sec < 60 ? (
        <button className="primary" disabled={sec < 5} onClick={() => start(mode)}>
          {sec < 5 ? 'Computer offer in ' + (5 - sec) + 's' : 'Play computer now'}
        </button>
      ) : (
        <button
          className="primary"
          onClick={() => {
            restart(Date.now())
            set(0)
          }}
        >
          Retry
        </button>
      )}
      <button className="bare" onClick={close}>
        <X /> Cancel
      </button>
    </div>
  )
}
function Recent({ back }: { back: () => void }) {
  const [rows, set] = useState(historyRows)
  return (
    <section>
      <div className="section-title">
        <h1>History</h1>
        {!!rows.length && (
          <button
            className="bare"
            onClick={() => {
              try {
                localStorage.removeItem(storeKey)
              } catch {}
              set([])
            }}
          >
            Clear history
          </button>
        )}
      </div>
      {rows.length ? (
        <>
          <p>Last 20 completed matches on this browser, up to 30 days.</p>
          {rows.map((r) => (
            <div key={r.when} className="option">
              <Bot />
              <span>
                {title(r.mode)}
                <small>{new Date(r.when).toLocaleString()} · Computer</small>
              </span>
              {r.outcome} {r.score}
            </div>
          ))}
        </>
      ) : (
        <>
          <p>Your completed matches will appear here.</p>
          <button className="primary" onClick={back}>
            Back to play
          </button>
        </>
      )}
    </section>
  )
}
function Rules() {
  return (
    <>
      <h2>How to play</h2>
      <h3>Start with 100 coins</h3>
      <p>
        In Squad War, bid to take the left card or take the right one free. Only the last leader pays. If
        you lead, wait for the computer to raise or pass.
      </p>
      <h3>Choose in secret</h3>
      <p>
        In Duel, pick a card and lock one bid. Different picks are free. If both want the same card, the
        higher bid pays. Equal bids go to the marked owner.
      </p>
      <h3>Flip and fight</h3>
      <p>
        Only you see your stats until battle. Every 10 coins left adds 1 point to each clash, up to 3. An
        active ability adds 3.
      </p>
      <p>
        Win more clashes to win the match. Ties go to total points, then remaining coins. If both are equal,
        it’s a draw.
      </p>
      <small>Local prototype · Matches use a computer opponent and fictional game values.</small>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
