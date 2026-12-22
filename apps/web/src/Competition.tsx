import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowRight, Check, ChevronRight, Crown, Monitor, RefreshCw, Trophy } from 'lucide-react'
import type { Standings, Profile } from './profiles'
import { original } from './Deck'
import { Modal } from './shared'
import './competition.css'

type Props = {
  data: Standings | null
  error: string
  refresh: () => void
  visit: (page: 'Profile' | 'Leaderboard') => void
  save: (name: string, avatar: number) => Promise<void>
}

const games = (p: Profile) => p.wins + p.losses + p.draws
const winRate = (p: Profile) => (games(p) ? Math.round((100 * p.wins) / games(p)) + '%' : '—')
const avatarUrl = (id: number) => (original[id] ?? original[0]).src

function CompetitionFrame({
  title,
  data,
  error,
  refresh,
  children,
}: Pick<Props, 'data' | 'error' | 'refresh'> & { title: string; children: ReactNode }) {
  return (
    <section className="competition">
      <div className="section-title">
        <h1>{title}</h1>
        <button className="bare" onClick={refresh} aria-label={'Refresh ' + title.toLowerCase()}>
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>
      {error && (
        <p className="competition-error" role="alert">
          {error}
        </p>
      )}
      {data ? (
        <div className="competition-grid">{children}</div>
      ) : (
        !error && (
          <div className="competition-loading" role="status">
            Loading {title.toLowerCase()}…
          </div>
        )
      )}
    </section>
  )
}

function PlayerStats({ player, children }: { player: Profile; children?: ReactNode }) {
  return (
    <div className="stat-card">
      <div className="player-banner">
        <img src={avatarUrl(player.avatar)} alt="" />
        <div>
          <span className="player-rank">
            <Trophy size={15} />
            {player.rank === null ? 'Unranked' : 'Rank #' + player.rank}
          </span>
          <strong>{player.name}</strong>
          <div className="player-rating">
            {player.rating} <span>Elo</span>
          </div>
        </div>
      </div>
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
        <div>
          <dt>Win rate</dt>
          <dd>{winRate(player)}</dd>
        </div>
      </dl>
      {children}
    </div>
  )
}

function ProfileEditor({ player, save }: { player: Profile; save: Props['save'] }) {
  const [name, setName] = useState(player.name)
  const [avatar, setAvatar] = useState(player.avatar)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [problem, setProblem] = useState('')
  const valid = /^[A-Za-z0-9_]{3,14}$/.test(name)
  const changed = name !== player.name || avatar !== player.avatar

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid || !changed || saving) return
    setSaving(true)
    setProblem('')
    try {
      await save(name, avatar)
      setSaved(true)
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Could not save your profile. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="competition-editor" onSubmit={submit}>
      <label htmlFor="player-name">Player name</label>
      <input
        id="player-name"
        value={name}
        onChange={(e) => {
          setSaved(false)
          setProblem('')
          setName(e.target.value)
        }}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={!valid}
        aria-describedby="name-guide"
        disabled={saving}
      />
      <small id="name-guide">3–14 letters, numbers or underscores. Pick a unique public name.</small>
      <fieldset disabled={saving}>
        <legend>Choose your avatar</legend>
        <div className="avatar-options">
          {original.map((fighter, i) => (
            <button
              type="button"
              key={fighter.name}
              aria-label={'Choose ' + fighter.name}
              aria-pressed={avatar === i}
              title={fighter.name}
              onClick={() => {
                setSaved(false)
                setProblem('')
                setAvatar(i)
              }}
            >
              <img src={fighter.src} alt="" />
              {avatar === i && <Check strokeWidth={4} />}
            </button>
          ))}
        </div>
      </fieldset>
      {problem && (
        <p className="competition-error" role="alert">
          {problem}
        </p>
      )}
      <button className="primary" disabled={saving || !changed || !valid}>
        {saving ? 'Saving…' : 'Save profile'}
      </button>
      {saved && (
        <div className="profile-confirm" role="status">
          <Check size={16} />
          Profile saved.
        </div>
      )}
    </form>
  )
}

export function ProfilePage({ data, error, refresh, save, visit }: Props) {
  return (
    <CompetitionFrame title="Profile" data={data} error={error} refresh={refresh}>
      {data && (
        <>
          <div>
            <PlayerStats player={data.me}>
              <button className="player-link" onClick={() => visit('Leaderboard')}>
                View leaderboard <ArrowRight />
              </button>
            </PlayerStats>
            <p className="player-note">
              <Monitor size={17} />
              This browser holds your access key. Clearing site data will disconnect you from this profile.
            </p>
          </div>
          <ProfileEditor key={data.me.id} player={data.me} save={save} />
        </>
      )}
    </CompetitionFrame>
  )
}

function RankRow({ player, mine, onClick }: { player: Profile; mine: boolean; onClick: () => void }) {
  return (
    <button className="rank-row" data-mine={mine} onClick={onClick} aria-label={'View ' + player.name}>
      <span className="place" data-place={player.rank}>
        {player.rank === 1 && <Crown fill="currentColor" />}#{player.rank}
      </span>
      <img src={avatarUrl(player.avatar)} alt="" />
      <span className="rank-name">
        {player.name}
        {mine && <small>You</small>}
        <span className="rank-record">
          {player.wins}W · {player.losses}L · {player.draws}D
        </span>
      </span>
      <span className="rank-wins">{winRate(player)}</span>
      <b>{player.rating}</b>
      <ChevronRight />
    </button>
  )
}

export function LeaderboardPage({ data, error, refresh, visit }: Props) {
  const [selected, setSelected] = useState<string | null>(null)
  const player = data?.leaders.find((p) => p.id === selected)
  return (
    <CompetitionFrame title="Leaderboard" data={data} error={error} refresh={refresh}>
      {data && (
        <>
          <div>
            <PlayerStats player={data.me}>
              <button className="player-link" onClick={() => visit('Profile')}>
                Your profile <ArrowRight />
              </button>
            </PlayerStats>
            <p className="player-note">
              {data.me.rank === null
                ? 'Finish a scored Quick Play match to get ranked.'
                : 'Only scored Quick Play matches count.'}{' '}
              Squad War and Duel share one rating.
            </p>
            <details className="rank-rules">
              <summary>How ratings work</summary>
              <p>
                Everyone starts at 1,000 Elo. Beating a higher-rated rival earns more points. A draw can
                also change your rating. Equal ratings share a rank. The Elo calculation uses a K-factor of
                32.
              </p>
            </details>
          </div>
          <div className="competition-table">
            <h2>
              <Trophy size={19} /> Quick Play · Top 50
            </h2>
            {data.leaders.length ? (
              <>
                <div className="rank-head">
                  <span>Rank</span>
                  <span>Player</span>
                  <span className="rank-wins">Win %</span>
                  <span>Elo</span>
                </div>
                {data.leaders.map((p) => (
                  <RankRow
                    key={p.id}
                    player={p}
                    mine={p.id === data.me.id}
                    onClick={() => setSelected(p.id)}
                  />
                ))}
              </>
            ) : (
              <div className="rank-empty">
                <Trophy size={40} />
                <h3>No ranked players yet</h3>
                <p>The first scored Quick Play match will open the leaderboard.</p>
              </div>
            )}
          </div>
          {player && (
            <Modal label={'Player details for ' + player.name} close={() => setSelected(null)}>
              <h2>Player stats</h2>
              <PlayerStats player={player} />
              <p>
                {games(player)} scored Quick Play {games(player) === 1 ? 'match' : 'matches'}
              </p>
            </Modal>
          )}
        </>
      )}
    </CompetitionFrame>
  )
}
