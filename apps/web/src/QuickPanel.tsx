import { Bot, Clock3, RefreshCcw, ScanSearch, UserRound, WifiOff } from 'lucide-react'
import { type Mode } from './game'
import { title } from './shared'
import './quick.css'

type QuickPanelProps = {
  mode: Mode
  seconds: number
  status: 'searching' | 'connecting' | 'retrying' | 'ending' | 'failed' | 'cancelFailed'
  offerPractice: boolean
  onPractice: () => void
  onKeepSearching: () => void
  onCancel: () => void
  onRetry: () => void
}

const labels = {
  searching: 'Finding a rival',
  connecting: 'Connecting',
  retrying: 'Reconnecting',
  ending: 'Ending search',
  failed: 'Search stopped',
  cancelFailed: 'Connection lost',
}

export default function QuickPanel({
  mode,
  seconds,
  status,
  offerPractice,
  onPractice,
  onKeepSearching,
  onCancel,
  onRetry,
}: QuickPanelProps) {
  const elapsed = Math.max(0, Math.floor(seconds))
  const time = [Math.floor(elapsed / 60), elapsed % 60].map((n) => String(n).padStart(2, '0')).join(':')
  const failed = status === 'failed' || status === 'cancelFailed'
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
      <h3 role="status">{offerPractice ? 'No active rival yet' : labels[status]}</h3>
      <div className="quick-summary">
        <span>
          {title(mode)}
          {!offerPractice && ' · Ranked'}
        </span>
        <span role="timer" aria-label={'Search time ' + elapsed + ' seconds'}>
          <Clock3 size={15} />
          {time}
        </span>
      </div>
      <p>
        {offerPractice
          ? 'Play against the computer instead? This practice match won’t affect your rank.'
          : status === 'cancelFailed'
            ? 'We couldn’t confirm you left the queue. Retry to switch to practice.'
            : failed
              ? 'Couldn’t connect to a rival. Please retry.'
              : status === 'connecting'
                ? 'Rival found. Checking both connections…'
                : status === 'searching' && elapsed >= 15
                  ? 'Waiting for another player to join ' + title(mode) + '. You can cancel at any time.'
                  : 'You’ll play another person in a live auction.'}
      </p>
      {offerPractice && (
        <button className="primary quick-practice" onClick={onPractice}>
          <Bot />
          Play computer
        </button>
      )}
      <div className="quick-actions">
        {offerPractice && (
          <button className="secondary" onClick={onKeepSearching}>
            Keep searching
          </button>
        )}
        {failed && (
          <button className="primary" onClick={onRetry}>
            <RefreshCcw />
            Retry
          </button>
        )}
        <button className="secondary" disabled={ending} onClick={onCancel}>
          {offerPractice ? 'Quit' : 'Cancel search'}
        </button>
      </div>
    </section>
  )
}
