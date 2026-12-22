import { Clock3, RefreshCcw, ScanSearch, UserRound, WifiOff } from 'lucide-react'
import { type Mode } from './game'
import { title } from './shared'
import './quick.css'

type QuickPanelProps = {
  mode: Mode
  seconds: number
  status: 'searching' | 'connecting' | 'retrying' | 'ending' | 'failed'
  onCancel: () => void
  onRetry: () => void
}

const labels = {
  searching: 'Finding a rival',
  connecting: 'Connecting',
  retrying: 'Reconnecting',
  ending: 'Ending search',
  failed: 'Search stopped',
}

export default function QuickPanel({ mode, seconds, status, onCancel, onRetry }: QuickPanelProps) {
  const elapsed = Math.max(0, Math.floor(seconds))
  const time = [Math.floor(elapsed / 60), elapsed % 60].map((n) => String(n).padStart(2, '0')).join(':')
  const failed = status === 'failed'
  const ending = status === 'ending'
  const Rival = failed ? WifiOff : ScanSearch

  return (
    <section className="quick-panel" data-status={status}>
      <h2>Quick Play</h2>
      <div className="quick-ring" aria-hidden="true">
        <div className="quick-player">
          <UserRound strokeWidth={2.5} />
          You
        </div>
        <span>VS</span>
        <div className="quick-player">
          <Rival strokeWidth={2.5} />
          Rival
        </div>
      </div>
      <h3 role="status">{labels[status]}</h3>
      <div className="quick-summary">
        <span>{title(mode)} · Ranked</span>
        <span role="timer" aria-label={'Search time ' + elapsed + ' seconds'}>
          <Clock3 size={15} />
          {time}
        </span>
      </div>
      <p>
        {failed
          ? 'Couldn’t connect to a rival. Please retry.'
          : status === 'connecting'
            ? 'Rival found. Checking both connections…'
            : status === 'searching' && elapsed >= 15
              ? 'Waiting for another player to join ' + title(mode) + '. You can cancel at any time.'
              : 'You’ll play another person in a live auction.'}
      </p>
      <div className="quick-actions">
        {failed && (
          <button className="primary" onClick={onRetry}>
            <RefreshCcw />
            Retry
          </button>
        )}
        <button className="secondary" disabled={ending} onClick={onCancel}>
          Cancel search
        </button>
      </div>
    </section>
  )
}
