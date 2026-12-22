import { useContext, useState } from 'react'
import {
  Ban,
  Check,
  Coins,
  Eye,
  LockKeyhole,
  RotateCcw,
  Share2,
  SkipForward,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react'
import type { Action, Card, Game } from './game'
import type { Profile } from './profiles'
import { Deck, Face } from './Deck'
import { Modal, title } from './shared'
import { abilityText, statNames } from './fighters'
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
        {card.ability} +3
      </strong>
      <small>{abilityText(card.ability)}</small>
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
              <p>No charge. Your slot stays empty for clash {g.round + 1}.</p>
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
              <small>{card.ability}</small>
            </button>
          ) : (
            <div className="vacant" key={i}>
              <EmptySlot />
              <small>Clash {i + 1}</small>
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

export function Battle({ g, send, now }: { g: Game; send: Command; now: number }) {
  const { clashes } = g.result!
  const duration = Math.max(1, g.deadline - g.started)
  const i = Math.min(
    clashes.length - 1,
    Math.floor((Math.max(0, now - g.started) * clashes.length) / duration),
  )
  const [a, b] = clashes[i]
  const winner = a.total === b.total ? null : a.total > b.total ? 0 : 1
  const contested = g.awards[0][i] && g.awards[1][i]
  const headline =
    winner === null
      ? contested
        ? 'Even clash'
        : 'No contest'
      : winner === 0
        ? 'You win'
        : opponent(g) + ' wins'
  return (
    <section className="showdown battle">
      <div className="kicker">
        Clash {i + 1} / {clashes.length}
      </div>
      <div className="clash-splash" key={i}>
        <h1 aria-live="polite">{headline}</h1>
        <div className="pair clash">
          {sides.map((s) => {
            const card = g.awards[s][i]
            const score = clashes[i][s]
            return (
              <div key={s} className={winner === s ? 'won' : winner === null ? '' : 'lost'}>
                {card ? <Face id={card.id} tag={s ? opponent(g) : 'You'} /> : <EmptySlot />}
                <b>{score.total}</b>
                {card ? (
                  <small>
                    {score.base} base + {score.reserve} reserve
                    <br />
                    {contested ? (
                      <span className={score.ability ? 'triggered' : ''}>
                        {card.ability} {score.ability ? '+3' : '· inactive'}
                      </span>
                    ) : (
                      'Uncontested'
                    )}
                  </small>
                ) : (
                  <small>Empty slot</small>
                )}
              </div>
            )
          })}
          <span>VS</span>
        </div>
      </div>
      <button className="bare" disabled={g.skipped[0]} onClick={() => send({ type: 'skip' })}>
        {g.skipped[0] ? 'Waiting for rival' : 'Skip battle'} <SkipForward />
      </button>
    </section>
  )
}

function highlightRound(g: Game) {
  const result = g.result!
  const seat = result.winner
  if (seat === null) return null
  const decisive = result.clashes.findIndex(
    (pair) => pair[seat].decisive && pair[seat].total > pair[1 - seat].total,
  )
  return decisive >= 0 ? decisive : result.mvp
}

function resultReason(g: Game, round: number | null, name: (id: number) => string) {
  const r = g.result!
  const seat = r.winner
  if (seat === null) return 'Clashes, points and coins were all equal.'
  const who = seat === 0 ? 'You' : opponent(g)
  if (r.decidedBy === 'points')
    return 'Tied clashes. ' + who + ' won on points, ' + r.totals.join('–') + '.'
  if (r.decidedBy === 'coins')
    return 'Tied on points. ' + who + ' saved more coins, ' + g.wallets.join('–') + '.'
  if (round === null) return who + ' won more clashes.'
  const card = g.awards[seat][round]
  if (!card) return who + ' won more clashes.'
  const fighter = name(card.id)
  if (!g.awards[1 - seat][round]) return fighter + ' won clash ' + (round + 1) + ' uncontested.'
  const pair = r.clashes[round]
  const margin = pair[seat].total - pair[1 - seat].total
  return (
    fighter +
    (pair[seat].decisive ? ' used ' + card.ability + ' and won' : ' won') +
    ' clash ' +
    (round + 1) +
    ' by ' +
    margin +
    (margin === 1 ? ' point.' : ' points.')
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
  const bargain = result.bargain[0]
  const round = highlightRound(g)
  const star = result.winner !== null && round !== null ? g.awards[result.winner][round] : null
  const deal = bargain === null ? null : g.awards[0][bargain]
  const message =
    'ZZ · ' +
    title(g.mode) +
    ' vs ' +
    (players?.[1].name ?? opponent(g).toLowerCase()) +
    ' · ' +
    outcome(g) +
    ' ' +
    result.wins.join('–')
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
        {star && <img alt="" src={deck[star.id].src} />}
        <div className="kicker">
          <Trophy size={18} /> Final result
        </div>
        <h1>
          {outcome(g)} <em>{result.wins.join('–')}</em>
        </h1>
      </div>
      <p aria-live="polite">{resultReason(g, round, (id) => deck[id].name)}</p>
      {players && (
        <div className="rivalry-result">
          <PlayerPair players={players} quick={quick} changes={changes} />
        </div>
      )}
      <div className="score-label">
        <span>You · {coins(g.wallets[0])}</span>
        <span>
          {opponent(g)} · {coins(g.wallets[1])}
        </span>
      </div>
      {result.clashes.map((pair, i) => (
        <div key={i} className="versus-row">
          {sides.map((s) => {
            const card = g.awards[s][i]
            const sc = pair[s]
            const won = sc.total > pair[1 - s].total
            return (
              <div key={s} className={won ? 'round-won' : ''}>
                {card ? (
                  <>
                    <img src={deck[card.id].src} alt="" />
                    <span>
                      {deck[card.id].name}
                      <small>
                        Paid {g.paid[s][i]}
                        {sc.ability ? ' · ' + card.ability + ' +3' : ''}
                      </small>
                    </span>
                  </>
                ) : (
                  <>
                    <Ban aria-hidden="true" size={18} />
                    <span>No fighter</span>
                  </>
                )}
                <b className={won ? 'gold' : ''}>{sc.total}</b>
              </div>
            )
          })}
        </div>
      ))}
      {deal && bargain !== null && (
        <p>
          Your best bargain · {deck[deal.id].name} for {coins(g.paid[0][bargain])}
        </p>
      )}
      <details>
        <summary>Score breakdown</summary>
        <p>
          Power 30%, Defence 20%, Speed 20%, Battle IQ 15%, Durability 15%. Add 1 per 10 remaining coins, up
          to 3. Active abilities add 3 against a fighter. An empty slot scores zero.
        </p>
        {result.clashes.map((pair, i) => (
          <div className="details-row" key={i}>
            {pair.map((sc, s) => {
              const card = g.awards[s][i]
              return (
                <div key={s}>
                  <strong>
                    {s ? opponent(g) : 'You'} · {card ? deck[card.id].name : 'No fighter'}
                  </strong>
                  {card ? (
                    <>
                      <Stats card={card} />
                      <small>
                        Paid {g.paid[s][i]} · Saved {g.wallets[s]}
                      </small>
                      <p>
                        {sc.base} base + {sc.reserve} reserve + {sc.ability} ability = {sc.total}
                      </p>
                      {sc.decisive && <small>{card.ability} changed this clash.</small>}
                    </>
                  ) : (
                    <p>0 points</p>
                  )}
                </div>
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
