import { useContext, useEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { Check, Coins, Crown, Gavel, Radio, Zap } from 'lucide-react'
import { Deck, Face } from './Deck'
import { leading, maxBid, type Action, type Game, type Seat } from './game'
import { skills } from './moves'
import { sound } from './shared'
import { suggestedTotals } from './bidSuggestions'
import './auction.css'

type AuctionProps = {
  g: Game
  now: number
  send: (action: Action) => void
  pending: boolean
  audio: boolean
}

const sides = [0, 1] as const

export default function Auction({ g, now, send, pending, audio }: AuctionProps) {
  const deck = useContext(Deck)
  const pair = g.pairs[g.round]
  const name = (side: Seat) => deck[pair[side].id].name
  const [selected, select] = useState<Seat | null>(g.bids[0]?.side ?? null)
  const [amount, change] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const [mine, theirs] = g.bids
  const rival = g.humanMatch ? 'Rival' : 'Computer'
  const waiting = g.phase === 'cue'
  const closing = !waiting && g.deadline - now <= 4000
  const outbid = mine && leading(g, mine.side) === 1
  const switching = mine && selected !== null && mine.side !== selected
  const highest = selected === null ? null : leading(g, selected)
  const minimum = highest === null ? 1 : g.bids[highest]!.amount + 1
  const maximum = maxBid(g)
  const overBudget = minimum > maximum
  // Offer counters even before the first tap. Never switch an existing
  // selection or change a draft amount just because a new bid arrived.
  const counter =
    theirs &&
    (selected === null || selected === theirs.side) &&
    leading(g, theirs.side) === 1 &&
    g.phase === 'open' &&
    now < g.deadline
      ? theirs
      : null
  const suggestions = counter ? suggestedTotals(counter.amount, maximum) : []
  const reserve = g.wallets[0] - maximum
  const value = Number(amount)
  const error = !amount
    ? ''
    : !/^[0-9]+$/.test(amount)
      ? 'Enter whole coins.'
      : value > maximum
        ? 'Your limit is ' + maximum + ' coins.'
        : value < minimum
          ? 'Bid at least ' + minimum + ' coins.'
          : ''
  const canSend =
    !pending && g.phase === 'open' && g.deadline > now && selected !== null && !!amount && !error

  // Polling may replace the game snapshot while the player is typing.
  // Clear only after this seat's submitted bid actually changes.
  useEffect(() => {
    if (!mine) return
    change('')
    field.current?.blur()
    if (audio) sound(780)
  }, [mine?.side, mine?.amount])
  useEffect(() => {
    if (audio && theirs) sound(outbid ? 140 : 300)
  }, [theirs?.side, theirs?.amount])

  function pick(side: Seat) {
    if (pending) return
    // Enable the field within this tap so mobile browsers can open their keypad.
    flushSync(() => {
      select(side)
      if (side !== selected) change('')
    })
    if (
      typeof navigator.vibrate === 'function' &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      navigator.vibrate(12)
    }
    if (theirs?.side === side && leading(g, side) === 1 && theirs.amount < maximum) field.current?.blur()
    else field.current?.focus()
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (canSend && selected !== null) send({ type: 'bid', side: selected, amount: value })
  }

  function notice() {
    if (selected === null && counter && suggestions.length)
      return 'Beat ' + counter.amount + ' on ' + name(counter.side)
    if (selected === null) return 'Tap a fighter to bid'
    if (switching) return 'Switch to ' + name(selected) + '?'
    if (outbid) return 'Outbid on ' + name(selected)
    return (mine ? 'You lead on ' : 'Bid on ') + name(selected)
  }

  function hint() {
    if (pending) return 'Sending your bid…'
    if (waiting) return 'Bidding opens in ' + Math.max(1, Math.ceil((g.deadline - now) / 1000)) + 's'
    if (selected === null && suggestions.length) return 'Pick a total or tap a fighter to enter your own.'
    if (selected === null) return 'The highest bid wins each fighter.'
    if (overBudget) {
      return highest === 0 ? 'You already lead. Watch the clock.' : 'Over budget. Try the other fighter.'
    }
    if (error) return error
    if (switching && mine) return 'A new bid replaces your bid on ' + name(mine.side) + '.'
    if (outbid) return 'Raise or switch before time runs out.'
    if (mine) return 'You can raise your bid or switch fighters.'
    return reserve ? '1 coin held for each remaining round.' : 'Only winning bids cost coins.'
  }
  const status = notice()

  return (
    <section className={'auction' + (closing ? ' closing' : '')} aria-label="Fighter auction">
      <div className="auction-head">
        <div className="auction-round">
          Round {g.round + 1} / {g.pairs.length}
          <span aria-hidden>
            {g.pairs.map((_, i) => (
              <i key={i} className={i <= g.round ? 'lit' : ''} />
            ))}
          </span>
        </div>
        <span className="auction-live">
          <Radio size={16} />
          {waiting ? 'Get ready' : closing ? 'Final seconds' : 'Live bids'}
        </span>
      </div>
      <div className="auction-fighters">
        {sides.map((side) => {
          const leader = leading(g, side)
          const active = selected === side
          const card = pair[side]
          const moves = skills(card.custom ? 16 : card.id)
          return (
            <button
              key={side}
              type="button"
              aria-pressed={active}
              aria-label={name(side)}
              aria-describedby={'move-' + side + ' bids-' + side}
              onClick={() => pick(side)}
              aria-disabled={pending}
            >
              <Face id={pair[side].id} />
              <span className="auction-move" id={'move-' + side}>
                <strong>
                  <Zap size={12} fill="currentColor" />
                  {moves[2].name}
                </strong>
                <span>
                  {moves[0].name} · {moves[1].name}
                </span>
              </span>
              {active && (
                <span className="auction-check">
                  <Check strokeWidth={4} />
                </span>
              )}
              <span className="auction-bids" id={'bids-' + side} aria-live="polite" aria-atomic="true">
                {sides.map((seat) => {
                  const bid = g.bids[seat]
                  const price = bid?.side === side ? bid.amount : null
                  return (
                    <span key={seat} className={leader === seat ? 'ahead' : ''}>
                      {seat === 0 ? 'You' : rival}
                      {leader === seat && <Crown size={14} fill="currentColor" aria-label="Leading" />}
                      <b key={price}>{price ?? '—'}</b>
                    </span>
                  )
                })}
              </span>
            </button>
          )
        })}
        <span className="auction-vs" aria-hidden>
          VS
        </span>
      </div>
      <form className="auction-form" onSubmit={submit}>
        <div
          className="auction-notice"
          role="status"
          data-state={switching ? 'switch' : outbid ? 'outbid' : mine ? 'leading' : 'choose'}
        >
          <strong key={status}>{status}</strong>
          {selected !== null && !overBudget && (
            <span>
              {minimum}–{maximum} coins
            </span>
          )}
        </div>
        <div className="auction-entry">
          <label>
            <Coins aria-hidden size={21} />
            <input
              ref={field}
              value={amount}
              inputMode="numeric"
              enterKeyHint="go"
              autoComplete="off"
              placeholder="Amount"
              aria-label="Bid amount"
              aria-describedby="bid-hint"
              aria-invalid={!!error}
              disabled={selected === null}
              readOnly={pending}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <button type="submit" className="primary" disabled={!canSend} aria-label="Place bid">
            <Gavel />
            {pending ? 'Sending…' : 'Place bid'}
          </button>
        </div>
        {counter && suggestions.length > 0 && (
          <div
            className="bid-suggestions"
            role="group"
            aria-label={'Suggested bids for ' + name(counter.side)}
          >
            {suggestions.map((total) => (
              <button
                key={total}
                type="button"
                disabled={pending}
                aria-pressed={selected === counter.side && value === total}
                onClick={() => {
                  select(counter.side)
                  change(String(total))
                  field.current?.blur()
                }}
              >
                <Coins aria-hidden="true" />
                {total}
              </button>
            ))}
          </div>
        )}
        <small id="bid-hint" role="status" className={error ? 'invalid' : ''}>
          {hint()}
        </small>
      </form>
    </section>
  )
}
