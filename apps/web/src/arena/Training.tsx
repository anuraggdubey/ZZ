import { useEffect, useState } from 'react'
import { Check, Swords } from 'lucide-react'
import { original } from '../Deck'
import { skills } from '../moves'
import './training.css'

export default function Training({ play }: { play: (a: number, b: number) => void }) {
  const [pair, set] = useState<[number, number]>([0, 1])
  const [side, choose] = useState<0 | 1>(0)
  useEffect(() => {
    void import('./scene').catch(() => {})
  }, [])
  const id = pair[side]
  return (
    <div className="spar">
      <div className="kicker">3D arena · Unranked</div>
      <h2>Training</h2>
      <div className="spar-pair">
        {([0, 1] as const).map((s) => (
          <button key={s} aria-pressed={side === s} onClick={() => choose(s)}>
            <small>{s ? 'Computer' : 'You'}</small>
            <strong>{original[pair[s]].name}</strong>
            <img src={original[pair[s]].src} alt="" />
          </button>
        ))}
        <i>VS</i>
      </div>
      <p>Choose {side ? 'your opponent' : 'your fighter'}</p>
      <div className="spar-grid">
        {original.map((f, i) => (
          <button
            aria-label={f.name}
            title={f.name}
            aria-pressed={id === i}
            key={i}
            disabled={i === pair[1 - side]}
            onClick={() => set(side ? [pair[0], i] : [i, pair[1]])}
          >
            <img src={f.src} alt="" />
            {id === i && <Check />}
          </button>
        ))}
      </div>
      <div className="spar-moves">
        {skills(id).map((m) => (
          <div key={m.name}>
            <strong style={{ color: m.color }}>{m.name}</strong> {m.description}
          </div>
        ))}
      </div>
      <button className="primary wide" onClick={() => play(...pair)}>
        <Swords />
        Fight now · 60s
      </button>
    </div>
  )
}
