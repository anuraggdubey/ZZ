import { useState, useContext } from 'react'
import { ArrowLeft, ArrowRight, ExternalLink, Swords, Zap } from 'lucide-react'
import { fighters, abilityText, statNames } from './fighters'
import { score, type Card } from './game'
import { Deck, Face } from './Deck'
import './guide.css'

function baseline(id: number): Card {
  const { stats, move } = fighters[id]
  return { id, stats: [...stats], rating: Math.round(stats.reduce((a, b) => a + b, 0) / 5), ability: move }
}

function Skill({ fighter }: { fighter: (typeof fighters)[number] }) {
  return (
    <div className="skill">
      <strong>
        <Zap fill="currentColor" size={17} />
        {fighter.move}
      </strong>
      <small>+3 when {abilityText(fighter.move)}</small>
    </div>
  )
}

function Compare({ id, available }: { id: number; available: number[] }) {
  const [rival, select] = useState(available[0])
  const left = baseline(id),
    right = baseline(rival)
  const a = score(left, right, 0),
    b = score(right, left, 0)
  const lead = a.total - b.total
  return (
    <>
      <label className="choose-rival">
        Against
        <select value={rival} onChange={(e) => select(+e.target.value)}>
          {available.map((i) => (
            <option key={i} value={i}>
              {fighters[i].name}
            </option>
          ))}
        </select>
      </label>
      <div className="duo">
        <Face id={id} />
        <Face id={rival} />
      </div>
      <div className="stat-table">
        {statNames.map((name, i) => (
          <div key={name}>
            <b className={left.stats[i] > right.stats[i] ? 'gold' : ''}>{left.stats[i]}</b>
            <span>{name}</span>
            <b className={left.stats[i] < right.stats[i] ? 'gold' : ''}>{right.stats[i]}</b>
          </div>
        ))}
        <div>
          <b>{a.base}</b>
          <span>Weighted base</span>
          <b>{b.base}</b>
        </div>
        <div>
          <b>+{a.ability}</b>
          <span>Signature</span>
          <b>+{b.ability}</b>
        </div>
      </div>
      <div className="guide-score" aria-live="polite">
        <b>{a.total}</b>
        {lead ? fighters[lead > 0 ? id : rival].name + ' wins' : 'Draw'}
        <b>{b.total}</b>
      </div>
      <div className="duo">
        <Skill fighter={fighters[id]} />
        <Skill fighter={fighters[rival]} />
      </div>
      <p>Base stat comparison only. Live fights are decided by the damage you deal in 60 seconds.</p>
    </>
  )
}
export default function FighterGuide({ id, select }: { id: number; select: (n: number) => void }) {
  const deck = useContext(Deck)
  const [compare, toggle] = useState(false)
  const fighter = deck[id].src.startsWith('blob:') ? undefined : fighters[id]
  const available = deck.flatMap((card, i) => (card.src.startsWith('blob:') || i === id ? [] : [i]))
  const go = (next: number) => select((id + next + deck.length) % deck.length)
  return (
    <div className="guide">
      <h2>{compare ? 'Head to head' : (fighter?.fullName ?? deck[id].name)}</h2>
      {fighter && compare ? (
        <Compare id={id} available={available} />
      ) : (
        <>
          {fighter ? (
            <>
              <div className="series">
                {fighter.series} · {fighter.form}
              </div>
              <div className="dossier">
                <Face id={id} />
                <div>
                  {statNames.map((stat, i) => (
                    <div className="guide-stat" key={stat}>
                      <span>{stat}</span>
                      <b>{fighter.stats[i]}</b>
                      <progress aria-label={stat} value={fighter.stats[i]} max={100} />
                    </div>
                  ))}
                </div>
              </div>
              <Skill fighter={fighter} />
              <p>{fighter.bio}</p>
              <div className="guide-note">
                <small>ZZ base stats · Editions vary by ±2</small>
                <a href={fighter.source} target="_blank" rel="noreferrer">
                  Source <ExternalLink size={13} />
                </a>
              </div>
            </>
          ) : (
            <>
              <div className="preview">
                <Face id={id} />
              </div>
              <p>Custom portrait. The match assigns a stat profile and a generic ability.</p>
            </>
          )}
        </>
      )}
      <div className="guide-actions">
        {!compare && (
          <button className="icon" aria-label="Previous" onClick={() => go(-1)}>
            <ArrowLeft />
          </button>
        )}
        {fighter && available.length > 0 ? (
          <button className="primary" onClick={() => toggle(!compare)}>
            {compare ? (
              <>
                <ArrowLeft />
                Profile
              </>
            ) : (
              <>
                <Swords />
                Compare
              </>
            )}
          </button>
        ) : (
          <small>
            Card {id + 1} of {deck.length}
          </small>
        )}
        {!compare && (
          <button className="icon" aria-label="Next" onClick={() => go(1)}>
            <ArrowRight />
          </button>
        )}
      </div>
    </div>
  )
}
