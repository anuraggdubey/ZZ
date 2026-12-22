import { useContext, useState } from 'react'
import {
  Ban,
  Check,
  Coins,
  Eye,
  LockKeyhole,
  RotateCcw,
  Share2,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react'
import type { Action, Card, Game } from './game'
import type { Profile } from './profiles'
import { Deck, Face } from './Deck'
import { Modal, title } from './shared'
import { statNames } from './fighters'
import { skills } from './moves'
import './showdown.css'

type Command = (action: Action) => void
const sides = [0, 1] as const
const opponent = (g: Game) => (g.humanMatch ? 'Rival' : 'Computer')
const coins = (n: number) => n + (n === 1 ? ' coin' : ' coins')

export const outcome = (g: Game) =>
  g.result?.winner === null ? 'Draw' : g.result?.winner === 0 ? 'Victory' : 'Defeat'

type PlayerPairProps = {
  players: [Profile, Profile]
  quick: boolean
  wallets?: [number, number]
  changes?: [number, number]
}

const rankLabel = (p: Profile) => (p.rank === null ? 'Unranked' : '#' + p.rank)

export function PlayerPair({ players, quick, wallets, changes }: PlayerPairProps) {
  const [selected, inspect] = useState<0 | 1 | null>(null)
  const player = selected === null ? null : players[selected]
  return (
    <>
      {sides.map((s) => {
        const p = players[s]
        const delta = quick ? changes?.[s] : undefined
        const balance = wallets ? coins(wallets[s]) : p.rating + ' Elo'
        return (
          <button
            key={s}
            className="rivalry-card"
            aria-label={(s ? 'Rival profile · ' : 'Your profile · ') + p.name}
            aria-description={
              rankLabel(p) + ', ' + balance + ', ' + p.wins + ' wins, ' + p.losses + ' losses'
            }
            aria-haspopup="dialog"
            onClick={() => inspect(s)}
          >
            <img src={'/art/' + p.avatar + '.webp'} alt="" />
            <strong className="rivalry-name" dir="auto">
              {p.name}
            </strong>
            <small className="rivalry-rank">{rankLabel(p)}</small>
            <span className="rivalry-line">
              {wallets && (
                <b>
                  <Coins aria-hidden="true" />
                  {wallets[s]}
                </b>
              )}
              <small className="rivalry-record">
                {p.wins}W · {p.losses}L
              </small>
            </span>
            {!wallets && (
              <span className="rivalry-rating">
                {p.rating} Elo
                {delta !== undefined && (
                  <strong className="rating-change" data-sign={Math.sign(delta)}>
                    {delta > 0 ? '+' : ''}
                    {delta}
                  </strong>
                )}
              </span>
            )}
          </button>
        )
      })}
      {player && (
        <Modal label="Player profile" close={() => inspect(null)}>
          <div className="rivalry-profile">
            <small>
              {selected ? 'Rival' : 'You'} · {quick ? 'Ranked' : 'Friendly'}
            </small>
            <img src={'/art/' + player.avatar + '.webp'} alt="" />
            <h2 dir="auto">{player.name}</h2>
            <strong>
              {rankLabel(player)} · {player.rating} Elo
            </strong>
            <dl>
              <div>
                <dt>Wins</dt>
                <dd>{player.wins}</dd>
              </div>
              <div>
                <dt>Losses</dt>
                <dd>{player.losses}</dd>
              </div>
              <div>
                <dt>Draws</dt>
                <dd>{player.draws}</dd>
              </div>
            </dl>
            <p>
              {quick ? 'Quick Play counts toward your rank.' : 'Friendly matches don’t affect your rank.'}
            </p>
            {wallets && <small>The match clock is still running.</small>}
          </div>
        </Modal>
      )}
    </>
  )
}

export function Stats({ card }: { card: Card }) {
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
        {skills(card.custom ? 16 : card.id)[2].name}
      </strong>
      <small>
        {skills(card.custom ? 16 : card.id)
          .slice(0, 2)
          .map((s) => s.name)
          .join(' · ')}
      </small>
    </div>
  )
}

function EmptySlot() {
  return (
    <span className="empty-slot">
      <Ban aria-hidden="true" />
      No fighter
    </span>
  )
}

export function Flip({ g }: { g: Game }) {
  const deck = useContext(Deck)
  const pick = g.awards[0][g.round]
  const rival = g.awards[1][g.round]
  const bid = g.bids[0]
  return (
    <section className="showdown flip" aria-live="polite">
      <div className="kicker">
        {pick ? (
          <>
            <Eye size={17} /> Private reveal
          </>
        ) : (
          <>Auction {g.round + 1} closed</>
        )}
      </div>
      {pick ? (
        <>
          <h1>
            You paid <em>{g.paid[0][g.round]}</em>
          </h1>
          <div className="private">
            <Face id={pick.id} />
            <Stats card={pick} />
          </div>
        </>
      ) : (
        <>
          <h1>{bid ? 'Outbid' : 'No bid'}</h1>
          <div className="missed">
            {rival ? <Face id={rival.id} /> : <EmptySlot />}
            <div>
              <strong>{bid ? 'Your bid · ' + bid.amount : 'Time ran out'}</strong>
              <p>No charge. Win another auction to add a fighter.</p>
            </div>
          </div>
        </>
      )}
      <p className="sale">
        {rival
          ? opponent(g) + ' won ' + deck[rival.id].name + ' for ' + g.paid[1][g.round]
          : opponent(g) + ' has no fighter this round'}
      </p>
    </section>
  )
}

export function Review({ g, send, show }: { g: Game; send: Command; show: (card: Card) => void }) {
  const deck = useContext(Deck)
  return (
    <section className="showdown review">
      <div className="kicker">Private review</div>
      <h1>
        Your <em>{g.mode === 'squad' ? 'squad' : 'pick'}</em>
      </h1>
      <div className="review-cards">
        {g.awards[0].map((card, i) =>
          card ? (
            <button key={i} className="tile" onClick={() => show(card)}>
              <Face id={card.id} tag={String(card.rating) + ' OVR'} />
              <small>{skills(card.custom ? 16 : card.id)[2].name}</small>
            </button>
          ) : (
            <div className="vacant" key={i}>
              <EmptySlot />
              <small>Round {i + 1}</small>
            </div>
          ),
        )}
      </div>
      <div className="rival-line">
        <b>{opponent(g)}</b>
        {g.awards[1].map((card, i) =>
          card ? (
            <span className="locked" key={i}>
              <LockKeyhole size={12} /> {deck[card.id].name}
            </span>
          ) : (
            <span key={i}>No fighter</span>
          ),
        )}
      </div>
      <p>
        {g.awards[0].some(Boolean)
          ? 'Deal the most damage in 60 seconds.'
          : g.played[0]
            ? 'No picks. Fight with a weaker stand-in.'
            : 'No bids. This match won’t count.'}
      </p>
      <button className="primary" disabled={g.ready[0]} onClick={() => send({ type: 'ready' })}>
        {g.ready[0] ? (
          <>
            <Check /> Ready
          </>
        ) : (
          <>
            <Swords />
            Start battle
          </>
        )}
      </button>
    </section>
  )
}

export function Finish({
  g,
  quick,
  players,
  changes,
  again,
  next,
  exit,
}: {
  g: Game
  quick: boolean
  players?: [Profile, Profile]
  changes?: [number, number]
  again: () => void
  next: () => void
  exit: () => void
}) {
  const [share, open] = useState(false)
  const [copied, set] = useState(false)
  const deck = useContext(Deck)
  const result = g.result!
  const playersInFight = g.fight!.players
  const star = result.winner === null ? null : playersInFight[result.winner]
  const reason =
    result.decidedBy === 'hits'
      ? 'Damage tied. More hits won the fight.'
      : result.winner === null
        ? 'Damage and hits were equal.'
        : 'Most damage in 60 seconds.'
  const message =
    'ZZ · ' +
    title(g.mode) +
    ' vs ' +
    (players?.[1].name ?? opponent(g).toLowerCase()) +
    ' · ' +
    outcome(g) +
    ' ' +
    result.totals.join('–') +
    ' damage'
  async function copy() {
    try {
      await navigator.clipboard.writeText(message)
      set(true)
    } catch {
      document.querySelector<HTMLInputElement>('#score')?.select()
    }
  }
  return (
    <section className="showdown finish">
      <div className="finish-banner">
        {star && <img alt="" src={deck[star.team[star.active].id].src} />}
        <div className="kicker">
          <Trophy size={18} /> Final result
        </div>
        <h1>
          {outcome(g)} <em>{result.totals.join('–')}</em>
        </h1>
      </div>
      <p aria-live="polite">{reason}</p>
      {players && (
        <div className="rivalry-result">
          <PlayerPair players={players} quick={quick} changes={changes} />
        </div>
      )}
      <div className="score-label">
        <span>You · {result.wins[0]} hits</span>
        <span>
          {opponent(g)} · {result.wins[1]} hits
        </span>
      </div>
      <div className="versus-row">
        {sides.map((s) => {
          const p = playersInFight[s]
          const card = p.team[p.active]
          const price = g.paid[s][g.awards[s].findIndex((c) => c?.id === card.id)]
          return (
            <div key={s}>
              <img src={deck[card.id].src} alt="" />
              <span>
                {deck[card.id].name}
                <small>{price === undefined ? 'Stand-in' : price ? 'Paid ' + price : 'Training'}</small>
              </span>
              <b className={result.winner === s ? 'gold' : ''}>{p.damage}</b>
            </div>
          )
        })}
      </div>
      <details>
        <summary>Score breakdown</summary>
        <p>Total damage across all fighters decides the match. Landed hits break a tie.</p>
        {Array.from({ length: Math.max(...playersInFight.map((p) => p.team.length)) }, (_, i) => (
          <div key={i} className="details-row">
            {sides.map((s) => {
              const card = playersInFight[s].team[i]
              return card ? (
                <div key={s}>
                  <strong>{deck[card.id].name}</strong>
                  <Stats card={card} />
                </div>
              ) : (
                <div key={s} />
              )
            })}
          </div>
        ))}
      </details>
      <div className="row">
        <button className="primary" onClick={again}>
          {g.humanMatch ? (
            <>
              <Users /> {quick ? 'Quick Play' : 'New room'}
            </>
          ) : (
            <>
              <RotateCcw /> Rematch
            </>
          )}
        </button>
        {!quick && (
          <button className="secondary" onClick={next}>
            Next match
          </button>
        )}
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
          <p>Share a text score from this {g.humanMatch ? 'live' : 'computer'} match.</p>
          <input id="score" readOnly value={message} onFocus={(e) => e.target.select()} />
          <button className="primary" onClick={copy}>
            {copied ? 'Copied' : 'Copy score'}
          </button>
        </Modal>
      )}
    </section>
  )
}
