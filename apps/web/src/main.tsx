import { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  ArrowLeftRight,
  ChevronRight,
  CircleHelp,
  Clock3,
  DoorOpen,
  Gamepad2,
  Trophy,
  UserRound,
  Gavel,
  History,
  Layers3,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Zap,
  Bot,
  Check,
} from 'lucide-react'
import '@fontsource/anton/latin-400.css'
import '@fontsource-variable/inter'
import './style.css'
import { Library, Deck, Face, original, type Portrait } from './Deck'
import { Modal, historyRows, storeKey, title, sound } from './shared'
import type { Mode } from './game'
import Rooms from './Rooms'
import { ProfilePage, LeaderboardPage } from './Competition'
import type { Standings } from './profiles'
import { remember, resume, standings, type Session } from './live'
import Match from './Match'
import QuickPlay, { pendingSearch } from './QuickPlay'
import FighterGuide from './FighterGuide'
import Training from './arena/Training'
import './navigation.css'

type Panel = 'quick' | 'help' | 'mode' | 'join' | 'create' | 'preview' | 'resume' | 'training'
type Page = 'Play' | 'Deck' | 'History' | 'Leaderboard' | 'Profile'
const invite = () => location.hash.startsWith('#invite=')
const pages = { Play: Gamepad2, Deck: Layers3, Leaderboard: Trophy, History }

function App() {
  const [page, visit] = useState<Page>('Play')
  const [mode, choose] = useState<Mode>(() => pendingSearch()?.mode ?? 'squad')
  const [room, bind] = useState<Session | undefined>()
  const [game, play] = useState<Mode | null>(null)
  const [training, train] = useState<[number, number]>()
  const [panel, show] = useState<Panel | null>(
    invite() ? 'join' : pendingSearch() ? 'quick' : resume() ? 'resume' : null,
  )
  const [data, updateProfiles] = useState<Standings | null>(null)
  const [error, showError] = useState('')
  const serial = useRef(0)
  async function refresh() {
    const version = ++serial.current
    showError('')
    try {
      const result = await standings()
      if (serial.current === version) updateProfiles(result)
    } catch {
      if (serial.current === version) showError('Couldn’t load the standings. Tap Refresh to try again.')
    }
  }
  async function save(name: string, avatar: number) {
    ++serial.current
    const result = await standings({ name, avatar })
    ++serial.current
    updateProfiles(result)
    showError('')
  }
  useEffect(() => {
    window.scrollTo(0, 0)
    if (game || (page !== 'Play' && page !== 'Leaderboard' && page !== 'Profile')) return
    void refresh()
    if (page !== 'Leaderboard') return
    const id = window.setInterval(() => {
      if (!document.hidden) void refresh()
    }, 30000)
    return () => window.clearInterval(id)
  }, [page, game])
  const me = data?.me
  const competition = { data, error, refresh, save, visit }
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
  const start = (m: Mode, seat?: Session) => {
    train(undefined)
    close()
    choose(m)
    bind(seat)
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
    <Deck.Provider value={game && (room || training) ? original : deck}>
      <div
        onClickCapture={(e) => {
          if (
            enabled &&
            (e.target as Element).closest('button') &&
            !(e.target as Element).closest('.fight-screen')
          )
            sound()
        }}
      >
        {game ? (
          <Match
            training={training}
            room={room}
            newRoom={() => {
              remember(null)
              play(null)
              visit('Play')
              show(room?.initial.quick ? 'quick' : 'create')
            }}
            mode={game}
            audio={enabled}
            exit={() => {
              if (room) remember(null)
              play(null)
              visit('Play')
            }}
            next={() => {
              if (training) {
                play(null)
                show('training')
                return
              }
              if (room) remember(null)
              play(null)
              visit('Play')
              show(room?.initial.quick ? 'quick' : 'create')
            }}
          />
        ) : (
          <>
            <header>
              <div className="shell top">
                <button className="brand" aria-label="ZZ home" onClick={() => visit('Play')}>
                  <img width="69" src="/zz.svg" alt="ZZ" />
                </button>
                <nav aria-label="Main">
                  {(Object.keys(pages) as (keyof typeof pages)[]).map((key) => {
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
                <button
                  className="my-player"
                  aria-current={page === 'Profile' ? 'page' : undefined}
                  aria-label="Player profile"
                  onClick={() => visit('Profile')}
                >
                  {me ? <img src={original[me.avatar].src} alt="" /> : <UserRound />}
                  <span>
                    <strong>{me?.name ?? 'Profile'}</strong>
                    <small>
                      {me
                        ? (me.rank ? '#' + me.rank : 'Unranked') + ' · ' + me.rating + ' Elo'
                        : 'My stats'}
                    </small>
                  </span>
                </button>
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
              {page === 'Profile' ? (
                <ProfilePage {...competition} />
              ) : page === 'Leaderboard' ? (
                <LeaderboardPage {...competition} />
              ) : page === 'Deck' ? (
                <Library change={setDeck} inspect={preview} />
              ) : page === 'History' ? (
                <Recent back={() => visit('Play')} />
              ) : (
                <>
                  <section className="hero">
                    <img className="cover" alt="" src="/art/arena.webp" fetchPriority="high" />
                    <div className="pitch">
                      <div className="kicker">
                        <i /> Anime Arena · Ranked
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
                        {squad ? '3 auctions' : '1 auction'}
                        <b />
                        <Swords />
                        3D fight
                        <b />
                        <Clock3 />
                        60s
                      </div>
                      <div className="actions">
                        <button className="primary" onClick={() => show('quick')}>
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
                    <button onClick={() => show('training')}>
                      <Gamepad2 />
                      <span>
                        Training<small>Pick fighters · Fight now</small>
                      </span>
                      <ChevronRight />
                    </button>
                    <button
                      aria-label={resume() ? 'Resume' : 'Play a friend'}
                      onClick={() => show(resume() ? 'resume' : 'create')}
                    >
                      <Users />
                      <span>
                        {resume() ? 'Resume' : 'Play a friend'}
                        <small>{resume() ? 'Return to your room' : 'Create a private room'}</small>
                      </span>
                      <ChevronRight />
                    </button>
                    <button onClick={() => start(mode)}>
                      <Bot />
                      <span>
                        Practice<small>Play against the computer</small>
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
            {panel === 'quick' ? (
              <QuickPlay mode={mode} onPlay={start} onClose={close} />
            ) : (
              panel && (
                <Modal key={panel} close={close} label={panel}>
                  {panel === 'training' ? (
                    <Training
                      play={(a, b) => {
                        start('duel')
                        train([a, b])
                      }}
                    />
                  ) : panel === 'help' ? (
                    <Rules />
                  ) : panel === 'preview' ? (
                    <FighterGuide key={selected} id={selected} select={select} />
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
                              {m === 'squad' ? '3 auctions · 60s tag fight' : '1 auction · 60s fight'}
                            </small>
                          </span>
                          {m === mode ? <Check /> : <ChevronRight />}
                        </button>
                      ))}
                    </>
                  ) : (
                    <Rooms mode={mode} kind={panel} onPlay={start} onClose={close} />
                  )}
                </Modal>
              )
            )}
          </>
        )}
      </div>
    </Deck.Provider>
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
              {r.live ? <Users /> : <Bot />}
              <span>
                {title(r.mode)}
                {r.rivalName ? ' vs ' + r.rivalName : ''}
                <small>
                  {new Date(r.when).toLocaleString()} ·{' '}
                  {r.quick ? 'Quick Play' : r.live ? 'Friend' : 'Computer'}
                </small>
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
      <h3>Pick your fighter</h3>
      <p>
        Tap either fighter, type a whole number of coins and place your bid. You both start with 100. Squad
        War saves one coin for each later round.
      </p>
      <h3>Watch your rival</h3>
      <p>
        Both bids appear under the fighters. A crown marks the leader. If you’re outbid, raise or switch.
        Switching releases your old bid.
      </p>
      <h3>Beat the clock</h3>
      <p>
        When time runs out, only the highest bidder on each fighter pays. If you’re outbid or skip bidding,
        you miss that pick. Late bids can extend the auction up to 24 seconds.
      </p>
      <h3>Fight for 60 seconds</h3>
      <p>
        Only you see your stats until battle. Tag between won fighters in Squad War. If you bid but won no
        one, the unclaimed fighter steps in with each stat reduced by 10. No bids means a walkover.
      </p>
      <p>
        Both players fight simultaneously. Move in, guard, punch, kick and use your three techniques. Most
        damage wins. More hits break a tie, then it’s a draw. Use Training to try any fighter.
      </p>
      <small>
        Quick Play is ranked. Both modes count toward your Elo and leaderboard position. Private matches,
        walkovers and practice do not affect your record. Tap your avatar to edit your profile.
      </small>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
