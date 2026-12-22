import { useState, useEffect, useContext, useRef } from 'react'
import {
  Bot,
  Coins,
  Eye,
  LockKeyhole,
  Share2,
  Swords,
  X,
  SkipForward,
  RotateCcw,
  ChevronRight,
  Trophy,
  Check,
  UserRound,
  Zap,
} from 'lucide-react'
import { createGame, advance, act, type Action, type Game, type Card, type Mode, type Seat } from './game'
import { Deck, Face } from './Deck'
import { Modal, storeKey, historyRows, title, sound } from './shared'
import { abilityText, statNames } from './fighters'
import './match.css'

const outcome = (g: Game) =>
  g.result?.winner === null ? 'Draw' : g.result?.winner === 0 ? 'Victory' : 'Defeat'
const sides = [0, 1] as const
type Props = { firstPlay: boolean; mode: Mode; audio: boolean; exit: () => void; next: () => void }
type Command = (a: Action) => void
const clock = () => performance.now()

export default function Match({ mode, exit, next, audio, firstPlay }: Props) {
  const deck = useContext(Deck)
  function fresh(first?: Seat) {
    return createGame(
      mode,
      clock(),
      crypto.getRandomValues(new Uint32Array(1))[0],
      deck.length,
      first,
      deck.filter((card) => card.src.startsWith('blob:')).length,
    )
  }
  const [g, set] = useState(() => fresh(firstPlay && mode === 'squad' ? 1 : undefined))
  const [now, tick] = useState(clock)
  const [leave, confirm] = useState(false)
  const [inspect, show] = useState<Card | null>(null)
  const [hidden, hide] = useState(document.hidden)
  const logged = useRef<Game | null>(null)
  const { phase, round, deadline, awards, result } = g
  const terminal = phase === 'finished' || phase === 'walkover'
  const left = Math.max(0, Math.ceil((deadline - now) / 1000))
  const send: Command = (action) => {
    const at = clock()
    set((prev) =>
      prev.phase === phase && prev.round === round && prev.price === g.price ? act(prev, action, at) : prev,
    )
    tick(at)
  }
  useEffect(() => {
    if (terminal) return
    function update() {
      const t = clock(),
        visible = !document.hidden
      hide(!visible)
      set((prev) => advance(prev, t, visible))
      tick(t)
    }
    const id = setInterval(update, 100)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
  }, [terminal])
  useEffect(() => {
    show(null)
    if (phase === 'reveal' || terminal) confirm(false)
    if (audio) sound(phase === 'flip' ? 860 : phase === 'finished' ? 650 : 350)
    window.scrollTo(0, 0)
  }, [phase])
  useEffect(() => {
    if (phase !== 'finished' || logged.current === g) return
    logged.current = g
    const item = { mode, when: Date.now(), outcome: outcome(g), score: g.result!.wins.join('–') }
    try {
      localStorage.setItem(storeKey, JSON.stringify([item, ...historyRows()].slice(0, 20)))
    } catch {
      /* Private browsing may disable storage. */
    }
  }, [phase, g, mode])
  const again = () => {
    set(fresh(g.first === 0 ? 1 : 0))
    tick(clock())
  }
  const stop = () => {
    if (terminal) exit()
    else if (phase === 'reveal') send({ type: 'skip' })
    else confirm(true)
  }
  const progress = (deadline - now) / Math.max(1, deadline - g.started)
  return (
    <main className="arena">
      <div className="arena-top">
        <img src="/zz.svg" width="46" alt="ZZ" />
        <span>{title(mode)}</span>
        <button
          className="icon"
          aria-label={phase === 'reveal' ? 'Show result' : 'Leave match'}
          onClick={stop}
        >
          <X />
        </button>
      </div>
      {!terminal && (
        <div className="wallets">
          {sides.map((s) => (
            <div key={s}>
              <span>
                {s ? <Bot /> : <UserRound />}
                {s ? 'Computer' : 'You'}
              </span>
              <b>
                <Coins />
                {g.wallets[s]}
              </b>
            </div>
          ))}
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
      {hidden && !terminal ? (
        <p>Syncing the local clock…</p>
      ) : phase === 'open' || phase === 'cue' || phase === 'sealed' ? (
        <Auction key={g.seed + '-' + round} g={g} now={now} send={send} />
      ) : phase === 'flip' ? (
        <Flip g={g} />
      ) : phase === 'review' ? (
        <section className="review">
          <div className="kicker">Private review</div>
          <h1>Your {mode === 'squad' ? 'squad' : 'pick'}</h1>
          <div className="review-cards">
            {awards[0].map((c) => (
              <button key={c.id} className="tile" onClick={() => show(c)}>
                <Face id={c.id} tag={String(c.rating) + ' OVR'} />
                <small>{c.ability}</small>
              </button>
            ))}
          </div>
          <p>
            <LockKeyhole size={16} /> Rival stats stay locked until battle.
          </p>
          <button className="primary" onClick={() => send({ type: 'ready' })}>
            <Swords />
            Start battle
          </button>
        </section>
      ) : phase === 'reveal' && result ? (
        <Battle g={g} send={send} now={now} />
      ) : phase === 'finished' ? (
        <Finish g={g} again={again} next={next} exit={exit} />
      ) : (
        <section>
          <h1>Walkover</h1>
          <p>No auction action was recorded. This match won’t count.</p>
          <button className="primary" onClick={again}>
            Try again
          </button>
        </section>
      )}
      {['open', 'sealed', 'review'].includes(phase) && awards[0].length > 0 && (
        <div className="bench">
          {sides.map((s) => (
            <div key={s}>
              <small>{s ? 'Computer' : 'Your picks'}</small>
              {awards[s].map((c, i) =>
                s ? (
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
      {leave && (
        <Modal label="Leave match" close={() => confirm(false)}>
          <h2>Leave match?</h2>
          <p>The clock keeps running. Leaving ends this match without a score.</p>
          <div className="row">
            <button className="secondary" onClick={exit}>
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

function Auction({ g, now, send }: { g: Game; now: number; send: Command }) {
  const duel = g.mode === 'duel',
    waiting = g.phase === 'cue',
    pair = g.pairs[g.round]
  const [side, choose] = useState(g.first)
  const [amount, bid] = useState(25)
  const [exact, custom] = useState(false)
  const min = g.price + 5,
    max = g.wallets[0]
  const leader = g.holder === 0
  const lock = g.locks[0]
  const price = Math.max(min, Math.min(max, amount))
  const raise = (n: number) => {
    custom(false)
    send({ type: 'raise', amount: n })
  }
  return (
    <section>
      <div className="round">
        <span className="kicker">{duel ? 'Sealed bid' : 'Auction ' + (g.round + 1) + ' / 3'}</span>
        <span aria-live="polite">
          {waiting
            ? 'Get ready'
            : duel
              ? lock
                ? 'Bid locked'
                : 'Choose a card'
              : leader
                ? 'You lead · ' + g.price
                : 'Price · ' + g.price}
        </span>
      </div>
      <div className="pair">
        {sides.map((s) =>
          duel ? (
            <button
              key={s}
              className="tile"
              aria-pressed={s === side}
              disabled={!!lock || waiting}
              onClick={() => choose(s)}
            >
              <Face id={pair[s].id} tag={s === g.first ? 'Your default' : 'Rival default'} />
              {s === side && <Check />}
            </button>
          ) : (
            <div key={s} className="tile">
              <Face id={pair[s].id} tag={s ? 'Free pick' : 'Featured'} />
            </div>
          ),
        )}
      </div>
      {duel ? (
        <>
          <p>Ties go to the marked owner. No lock means your default for 0. Different picks are free.</p>
          {lock ? (
            <h3>
              <LockKeyhole /> Locked at {lock.amount}
            </h3>
          ) : (
            <>
              <Amount value={amount} set={bid} min={0} max={100} />
              <button
                className="primary wide"
                disabled={waiting}
                onClick={() => send({ type: 'lock', amount, side })}
              >
                <LockKeyhole />
                Lock bid · {amount}
              </button>
            </>
          )}
        </>
      ) : (
        <>
          <p>
            {waiting
              ? 'Bid for the left card. Take the right card free.'
              : leader
                ? 'You hold the left card. Waiting for the computer.'
                : 'Only the final leader pays for the left card.'}
          </p>
          <div className="controls">
            {leader ? (
              <div className="leading">
                <Check />
                Leading at {g.price}
              </div>
            ) : exact ? (
              <>
                <Amount value={price} set={bid} min={min} max={max} />
                <div className="row">
                  <button className="secondary" onClick={() => custom(false)}>
                    Back
                  </button>
                  <button className="primary" onClick={() => raise(price)}>
                    Bid {price}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="row">
                  <button className="primary" disabled={waiting} onClick={() => raise(min)}>
                    Bid {min}
                  </button>
                  {max >= min + 5 && (
                    <button className="secondary" disabled={waiting} onClick={() => raise(min + 5)}>
                      Bid {min + 5}
                    </button>
                  )}
                  {max > min + 5 && (
                    <button
                      className="secondary"
                      disabled={waiting}
                      onClick={() => {
                        bid(min)
                        custom(true)
                      }}
                    >
                      Exact bid
                    </button>
                  )}
                </div>
                <button className="free" disabled={waiting} onClick={() => send({ type: 'pass' })}>
                  Take right free <ChevronRight />
                </button>
              </>
            )}
          </div>
          <small>
            {max === 0
              ? 'No coins left. You still get a free card.'
              : waiting
                ? '100 coins each · 10 seconds per auction'
                : 'Hard close in ' +
                  Math.max(0, Math.ceil((g.hardEnd - now) / 1000)) +
                  's · Late raises can add time'}
          </small>
        </>
      )}
    </section>
  )
}
function Amount({
  value,
  set,
  min,
  max,
}: {
  value: number
  set: (n: number) => void
  min: number
  max: number
}) {
  return (
    <label className="amount">
      <span>{min}</span>
      <input
        type="range"
        aria-label="Bid amount"
        min={min}
        max={max}
        step={5}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
      <span>{max}</span>
    </label>
  )
}
function Stats({ card }: { card: Card }) {
  return (
    <div className="stats">
      <div className="overall">
        <b>{card.rating}</b> Overall
      </div>
      {card.stats.map((n, i) => (
        <div className="stat" key={i}>
          {statNames[i]}
          <span>
            <i style={{ width: n + '%' }} />
          </span>
          <b>{n}</b>
        </div>
      ))}
      <strong>
        <Zap size={15} fill="currentColor" />
        {card.ability} +3
      </strong>
      <small>{abilityText(card.ability)}</small>
    </div>
  )
}
function duelText(g: Game) {
  const [a, b] = g.locks
  if (!a || !b) return ''
  return (
    'You ' +
    (a.side ? 'R' : 'L') +
    ' ' +
    a.amount +
    ' · Computer ' +
    (b.side ? 'R' : 'L') +
    ' ' +
    b.amount +
    ' · ' +
    (a.side !== b.side ? 'Free split' : a.amount === b.amount ? 'Default wins tie' : 'Higher bid wins')
  )
}
function Flip({ g }: { g: Game }) {
  const c = g.awards[0][g.round],
    paid = g.paid[0][g.round]
  return (
    <section className="flip">
      <div className="kicker">
        <Eye size={17} /> Only you can see this
      </div>
      <h1>{paid ? 'You paid ' + paid : 'Yours free'}</h1>
      <div className="private">
        <Face id={c.id} />
        <Stats card={c} />
      </div>
      <p>
        {g.mode === 'duel' ? duelText(g) : 'Computer paid ' + g.paid[1][g.round] + ' · Rival stats locked'}
      </p>
    </section>
  )
}
function Battle({ g, send, now }: { g: Game; send: Command; now: number }) {
  const result = g.result!
  const i = Math.min(
    result.clashes.length - 1,
    Math.floor((Math.max(0, now - g.started) * result.clashes.length) / 7000),
  )
  const [a, b] = result.clashes[i]
  return (
    <section>
      <div className="kicker">
        Clash {i + 1} / {result.clashes.length}
      </div>
      <h1 aria-live="polite">
        {a.total === b.total ? 'Even clash' : a.total > b.total ? 'You strike' : 'Rival strikes'}
      </h1>
      <div className="pair clash" key={i}>
        {result.clashes[i].map((sc, s) => (
          <div key={s} className={sc.total > result.clashes[i][1 - s].total ? 'won' : ''}>
            <Face id={g.awards[s][i].id} tag={s ? 'Computer' : 'You'} />
            <b>{sc.total}</b>
            <small>
              {sc.base} base + {sc.reserve} reserve
              <br />
              <span className={sc.ability ? 'triggered' : ''}>
                {g.awards[s][i].ability} {sc.ability ? '+3' : '· inactive'}
              </span>
            </small>
          </div>
        ))}
        <span>VS</span>
      </div>
      <button className="bare" onClick={() => send({ type: 'skip' })}>
        Skip battle <SkipForward />
      </button>
    </section>
  )
}
function Finish({
  g,
  again,
  next,
  exit,
}: {
  g: Game
  again: () => void
  next: () => void
  exit: () => void
}) {
  const [share, open] = useState(false)
  const [copied, set] = useState(false)
  const deck = useContext(Deck),
    r = g.result!,
    b = r.bargain[0]
  const who = r.winner === 0 ? 'You' : 'Computer'
  const winningSeat = r.winner ?? 0
  const turningPoint = r.clashes.findIndex(
    (pair) => pair[winningSeat].decisive && pair[winningSeat].total > pair[1 - winningSeat].total,
  )
  const highlight = turningPoint >= 0 ? turningPoint : r.mvp
  let highlightText = ''
  if (highlight !== null && r.winner !== null) {
    const card = g.awards[winningSeat][highlight]
    const pair = r.clashes[highlight]
    const margin = pair[winningSeat].total - pair[1 - winningSeat].total
    highlightText =
      deck[card.id].name +
      (turningPoint >= 0 ? ' used ' + card.ability + ' and won' : ' won') +
      ' clash ' +
      (highlight + 1) +
      ' by ' +
      margin +
      (margin === 1 ? ' point.' : ' points.')
  }
  const reason = {
    wins: highlightText,
    points: 'Tied clashes. ' + who + ' won on points, ' + r.totals.join('–') + '.',
    coins: 'Tied on points. ' + who + ' saved more coins, ' + g.wallets.join('–') + '.',
    draw: 'Clashes, points and coins were all equal.',
  }[r.decidedBy]
  const message = 'ZZ · ' + title(g.mode) + ' vs computer · ' + outcome(g) + ' ' + r.wins.join('–')
  async function copy() {
    try {
      await navigator.clipboard.writeText(message)
      set(true)
    } catch {
      document.querySelector<HTMLInputElement>('#score')?.select()
    }
  }
  return (
    <section className="finish">
      <div className="kicker">
        <Trophy size={18} /> Final result
      </div>
      <h1>
        {outcome(g)} <em>{r.wins.join('–')}</em>
      </h1>
      <p aria-live="polite">{reason}</p>
      <div className="score-label">
        <span>You · {g.wallets[0]} coins</span>
        <span>Computer · {g.wallets[1]} coins</span>
      </div>
      {g.mode === 'duel' && <p>{duelText(g)}</p>}
      {r.clashes.map(([a, b], i) => (
        <div key={i} className="versus-row">
          {sides.map((s) => {
            const c = g.awards[s][i]
            return (
              <div key={s}>
                <img src={deck[c.id].src} alt="" />
                <span>
                  {deck[c.id].name}
                  <small>
                    {c.ability} +{r.clashes[i][s].ability}
                  </small>
                </span>
                <b className={r.clashes[i][s].total > r.clashes[i][1 - s].total ? 'gold' : ''}>
                  {s ? b.total : a.total}
                </b>
              </div>
            )
          })}
        </div>
      ))}
      <p>
        Your best bargain · {deck[g.awards[0][b].id].name} for {g.paid[0][b]} coins
      </p>
      <details>
        <summary>Score breakdown</summary>
        <p>
          Power 30%, Defence 20%, Speed 20%, Battle IQ 15%, Durability 15%. Add 1 per 10 remaining coins, up
          to 3. Active abilities add 3.
        </p>
        {r.clashes.map((pair, i) => (
          <div className="details-row" key={i}>
            {pair.map((sc, s) => {
              const c = g.awards[s][i]
              return (
                <div key={s}>
                  <strong>
                    {s ? 'Computer' : 'You'} · {deck[c.id].name}
                  </strong>
                  <Stats card={c} />
                  <small>
                    Paid {g.paid[s][i]} · Saved {g.wallets[s]}
                  </small>
                  <p>
                    {sc.base} base + {sc.reserve} reserve + {sc.ability} ability = {sc.total}
                  </p>
                  {sc.decisive && <small>{c.ability} changed this clash.</small>}
                </div>
              )
            })}
          </div>
        ))}
      </details>
      <div className="row">
        <button className="primary" onClick={again}>
          <RotateCcw /> Rematch
        </button>
        <button className="secondary" onClick={next}>
          Next match
        </button>
      </div>
      <div className="row">
        <button className="bare" onClick={exit}>
          Home
        </button>
        <button className="bare" onClick={() => open(true)}>
          <Share2 />
          Share result
        </button>
      </div>
      {share && (
        <Modal label="Share result" close={() => open(false)}>
          <h2>Share result</h2>
          <p>Share a text score from this computer match.</p>
          <input id="score" readOnly value={message} onFocus={(e) => e.target.select()} />
          <button className="primary" onClick={copy}>
            {copied ? 'Copied' : 'Copy score'}
          </button>
        </Modal>
      )}
    </section>
  )
}
