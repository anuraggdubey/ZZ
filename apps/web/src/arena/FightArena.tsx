import { useContext, useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Shield,
  HandFist,
  Footprints,
  X,
  CircleHelp,
  Volume2,
  VolumeX,
  Flame,
  Zap,
  Orbit,
  Swords,
  Sparkles,
  Wind,
  Crosshair,
  Users,
  Snowflake,
  Timer,
  Mountain,
} from 'lucide-react'
import { Deck } from '../Deck'
import { Modal } from '../shared'
import type { Action } from '../game'
import type { Fight, FightInput, FighterState } from '../combat'
import { skills } from '../moves'
import { arenaSound } from './audio'
import './fight.css'

type Props = {
  fight: Fight
  now: number
  names: string[]
  audio: boolean
  send: (a: Action) => void
  leave: () => void
  warning: string
  suspended: boolean
  standIn: boolean
}
const keys: Record<FightInput, string> = {
  advance: 'D',
  retreat: 'A',
  guard: 'S',
  punch: 'J',
  kick: 'K',
  skill0: '1',
  skill1: '2',
  skill2: '3',
  tag: 'Q',
}
const colors = ['#50e7ff', '#ff694e']
const actionNames: Record<FightInput, string> = {
  advance: 'Dash',
  retreat: 'Back',
  guard: 'Guard',
  punch: 'Punch',
  kick: 'Kick',
  tag: 'Tag',
  skill0: '',
  skill1: '',
  skill2: '',
}
function icon(effect: string) {
  if (/twister|wave|shock/.test(effect)) return Wind
  if (/fire|fox|demon/.test(effect)) return Flame
  if (/infinity|purple|absorb|counter|instinct/.test(effect)) return Orbit
  if (/slash|crescent|asura|knives/.test(effect)) return Swords
  if (/clone|illusion/.test(effect)) return Users
  if (/beam|light|red/.test(effect)) return Crosshair
  if (/quake|titan/.test(effect)) return Mountain
  if (/barrage|giant|rubber|double|smash/.test(effect)) return HandFist
  if (/sage|bankai|ascend/.test(effect)) return Sparkles
  if (effect === 'armor') return Snowflake
  if (effect === 'time') return Timer
  return Zap
}
const kit = (p: FighterState) => skills(p.team[p.active].custom ? 16 : p.team[p.active].id)
const vars = (obj: Record<string, string>) => obj as CSSProperties

export default function FightArena({
  fight,
  now,
  names,
  audio,
  send,
  leave,
  warning,
  suspended,
  standIn,
}: Props) {
  const deck = useContext(Deck)
  const [you, them] = fight.players
  const moves = kit(you)
  const host = useRef<HTMLDivElement>(null)
  const [graphics, view] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [help, show] = useState(false)
  const [sound, toggle] = useState(audio)
  const [retry, reload] = useState(0)
  const current = useRef({ fight, now, stamp: performance.now() })
  current.current = { fight, now, stamp: performance.now() }
  const latest = useRef(send)
  latest.current = send
  const queued = useRef<{ input: FightInput; until: number } | null>(null)
  const held = useRef<{ input: FightInput; start: number; key: string } | null>(null)
  const seconds = Math.min(60, Math.ceil(Math.max(0, fight.end - now) / 1000))
  const cue = Math.ceil((fight.start - now) / 1000)
  const frozen = you.frozenUntil > now
  const locked = help || suspended
  const sounds = useRef(0)
  useEffect(() => {
    let stale = false,
      dispose: (() => void) | undefined
    view('loading')
    import('./scene')
      .then(({ mountScene }) => {
        if (stale || !host.current) return
        dispose = mountScene(
          host.current,
          () => current.current,
          () => view('unavailable'),
        )
        view('ready')
      })
      .catch((e) => {
        console.warn('Unable to initialize the arena', e)
        if (!stale) view('unavailable')
      })
    return () => {
      stale = true
      dispose?.()
    }
  }, [retry])
  useEffect(() => {
    for (const e of fight.events) {
      if (e.id <= sounds.current) continue
      sounds.current = e.id
      if (now - e.at < 420 && sound)
        arenaSound(e.kind === 'cast' ? (e.input.startsWith('skill') ? 'skill' : 'swing') : e.kind)
    }
  }, [fight.events, now, sound])
  useEffect(() => {
    if (!sound) return
    if (cue >= 0) arenaSound(cue ? 'tick' : 'go')
    else if (seconds > 0 && seconds <= 5) arenaSound('tick')
  }, [cue > 0 ? cue : 0, seconds, sound])

  // One short input buffer lets a tap during recovery chain into the next
  // move without generating a backlog of attacks when the network is slow.
  function press(input: FightInput, hold?: string) {
    const { now, fight } = current.current
    const p = fight.players[0]
    if (
      locked ||
      now < fight.start ||
      now >= fight.end ||
      p.frozenUntil > now ||
      (input === 'tag' && p.team.length === 1)
    )
      return
    if (hold)
      held.current = ['punch', 'kick', 'advance', 'retreat'].includes(input)
        ? { input, start: now, key: hold }
        : null
    const wait = Math.max(p.until, p.ready[input]) - now
    if (wait > 0) {
      if (wait < 385) queued.current = { input, until: now + 495 }
      return
    }
    queued.current = null
    latest.current({ type: 'fight', input })
  }
  useEffect(() => {
    const q = queued.current
    if (locked || frozen || now >= fight.end) {
      queued.current = null
      held.current = null
      return
    }
    if (q) {
      if (now > q.until) queued.current = null
      else if (now >= Math.max(you.until, you.ready[q.input])) press(q.input)
      return
    }
    const h = held.current
    if (h && now - h.start >= 300 && now >= Math.max(you.until, you.ready[h.input])) press(h.input)
  }, [locked, now])
  useEffect(() => {
    if (locked) return
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toUpperCase()
      if (k === 'ESCAPE') {
        leave()
        return
      }
      const input =
        k === 'ARROWLEFT'
          ? 'retreat'
          : k === 'ARROWRIGHT'
            ? 'advance'
            : k === ' '
              ? 'guard'
              : (Object.keys(keys) as FightInput[]).find((i) => keys[i] === k)
      if (input) {
        e.preventDefault()
        if (!e.repeat) press(input, e.code)
      }
    }
    window.addEventListener('keydown', key)
    const release = (e: KeyboardEvent) => {
      if (e.code === held.current?.key) held.current = null
    }
    const reset = () => {
      held.current = null
      queued.current = null
    }
    window.addEventListener('blur', reset)
    window.addEventListener('keyup', release)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', reset)
    }
  }, [locked])
  function control(input: FightInput, Symbol: typeof Zap, color: string, slot = -1) {
    const skill = moves[slot]
    const name = skill?.name ?? actionNames[input]
    const left = you.ready[input] - now
    const cool = left > 0 && !!(skill || input === 'guard' || input === 'tag')
    const next = queued.current?.input === input
    const active = you.action === input && now < you.until
    return (
      <button
        type="button"
        key={input}
        data-action={input}
        className={'fight-key ' + (active ? 'used ' : '') + (cool ? 'cooling ' : '') + (next ? 'next' : '')}
        style={vars({
          '--ink': color,
          '--lag':
            Math.max(0, Math.min(1, (you.until - now) / Math.max(1, you.until - you.since))) * 100 + '%',
          '--cool':
            Math.min(100, (100 * left) / (skill?.cooldown ?? (input === 'tag' ? 4400 : 1680))) + '%',
        })}
        aria-label={name}
        title={(skill?.description ?? name) + ' (' + keys[input] + ')'}
        aria-disabled={cue > 0 || frozen || cool}
        onPointerDown={(event) => {
          if (event.button === 0) {
            event.currentTarget.setPointerCapture(event.pointerId)
            press(input, 'touch' + event.pointerId)
          }
        }}
        onLostPointerCapture={(event) => {
          if (held.current?.key === 'touch' + event.pointerId) held.current = null
        }}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          if (e.detail === 0) press(input)
        }}
      >
        <kbd>{keys[input]}</kbd>
        {next ? (
          <b>Next</b>
        ) : cool ? (
          <b>{left < 1000 ? (left / 1000).toFixed(1) : Math.ceil(left / 1000)}s</b>
        ) : (
          <Symbol />
        )}
        <span>{name}</span>
        {active && <i />}
      </button>
    )
  }
  const total = you.damage + them.damage
  const card = you.team[you.active]
  return (
    <>
      <div className="fight-world" ref={host} role="img" aria-label="3D fighting arena" />
      <div className="fight-hud">
        <div className="fight-head">
          <button aria-label="Leave match" onClick={leave}>
            <X />
          </button>
          <strong>
            ZZ <i /> {standIn ? 'Stand-in · −10 stats' : 'Damage race'}
          </strong>
          <div>
            <button
              aria-label={sound ? 'Mute audio' : 'Enable audio'}
              onClick={() => {
                if (!sound) arenaSound('tick')
                toggle(!sound)
              }}
            >
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button aria-label="Move list" onClick={() => show(true)}>
              <CircleHelp />
            </button>
          </div>
        </div>
        <div className="fight-board">
          {fight.players.map((p, s) => {
            const c = deck[p.team[p.active].id]
            const plan = s === 1 ? fight.botPlan : undefined
            const latest = fight.events
              .slice()
              .reverse()
              .find(
                (e) =>
                  e.seat === s &&
                  e.kind === 'cast' &&
                  now - e.at < 1050 &&
                  e.input.startsWith('skill') &&
                  e.card === p.team[p.active].id,
              )
            const label = plan?.input ?? latest?.input
            const technique = label?.startsWith('skill') ? kit(p)[Number(label[5])] : undefined
            const form = kit(p).find((m) => m.form === p.form)
            return (
              <div key={s} className="fight-player" style={vars({ '--ink': colors[s] })}>
                <img src={c.src} alt="" />
                <div>
                  <strong>{c.name}</strong>
                  <small>{names[s]}</small>
                </div>
                <div className="fight-score">
                  <b>{p.damage}</b>
                  <small>DMG</small>
                </div>
                <div className="fight-buffs">
                  <span>
                    {p.hits} {p.hits === 1 ? 'hit' : 'hits'}
                  </span>
                  {plan ? (
                    <em className="cpu-windup">⚠ {technique?.name ?? actionNames[plan.input]}</em>
                  ) : p.frozenUntil > now ? (
                    <em>Time stop</em>
                  ) : form && p.formUntil > now ? (
                    <em style={{ color: form.color }}>
                      {form.name} · {Math.ceil((p.formUntil - now) / 1000)}s
                    </em>
                  ) : technique ? (
                    <em style={{ color: technique.color }}>{technique.name}</em>
                  ) : (
                    p.combo > 1 && <em>{p.combo}× chain</em>
                  )}
                </div>
              </div>
            )
          })}
          <div
            className={'fight-clock' + (seconds <= 10 ? ' urgent' : '')}
            aria-label="Fight seconds remaining"
          >
            {seconds}
          </div>
        </div>
        <div className="damage-meter">
          <i style={{ width: (total ? (100 * you.damage) / total : 50) + '%' }} />
        </div>
        {warning && (
          <div role="alert" className="fight-alert">
            {warning}
          </div>
        )}
      </div>
      {graphics !== 'ready' && (
        <div className="fight-loading">
          {graphics === 'loading' ? (
            'Entering arena…'
          ) : (
            <>
              <p>3D view unavailable. Check WebGL 2 or retry.</p>
              <button className="secondary" onClick={() => reload((n) => n + 1)}>
                Retry 3D
              </button>
            </>
          )}
        </div>
      )}
      {graphics === 'ready' && now < fight.start + 670 && (
        <div key={cue} className={cue > 0 ? 'fight-intro' : 'fight-intro fight-go'}>
          <b>{cue > 0 ? cue : 'Fight'}</b>
          {cue > 1 ? (
            <span>
              {names[cue === 3 ? 0 : 1]} · {deck[fight.players[cue === 3 ? 0 : 1].team[0].id].name}
            </span>
          ) : (
            cue === 1 && <span>Most damage in 60s wins</span>
          )}
        </div>
      )}
      <div className={'fight-controls' + (cue > 0 || frozen ? ' locked' : '')}>
        <div className="fight-steps">
          {control('retreat', ArrowLeft, '#bcceec')}
          {control('advance', ArrowRight, '#bcceec')}
          {control('guard', Shield, '#52eaff')}
        </div>
        <div className="fight-skills">
          {moves.map((m, i) => control(('skill' + i) as FightInput, icon(m.effect), m.color, i))}
        </div>
        <div className="fight-hands">
          {you.team.length > 1 && control('tag', ArrowLeftRight, '#85faa7')}
          {control('kick', Footprints, '#ff8750')}
          {control('punch', HandFist, '#ffdb39')}
        </div>
      </div>
      {help && (
        <Modal label="Move list" close={() => show(false)}>
          <h2>{deck[card.id].name} · Moves</h2>
          <p>The clock keeps running. Deal the most damage in 60 seconds. Land more hits to break a tie.</p>
          {moves.map((m, i) => (
            <p key={m.name}>
              <strong style={{ color: m.color }}>
                {i + 1} · {m.name}
              </strong>{' '}
              · {m.cooldown / 1000}s base cooldown
              <br />
              {m.description}
            </p>
          ))}
          <p>
            A / D to step back or dash in. S to guard. J to punch. K to kick. Hold movement, punch or kick
            to repeat. Tap during recovery to queue your next move.{' '}
            {you.team.length > 1 && 'Q to tag the next fighter.'}
          </p>
          <button className="primary wide" onClick={() => show(false)}>
            Back to fight
          </button>
        </Modal>
      )}
    </>
  )
}
